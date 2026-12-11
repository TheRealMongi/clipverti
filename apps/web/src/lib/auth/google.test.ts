import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keyedHash } from "./crypto";
import { GOOGLE_COOKIE, googleService } from "./google";
import { pkceChallenge } from "./google-token";
import { findSession, sessionCookie } from "./session";
import { Database } from "./test-database";

const secret = "google-test-secret-at-least-thirty-two-bytes";
let db: Database;
let now: number;
let identity: { subject: string; email: string };
type Exchange = NonNullable<Parameters<typeof googleService>[0]["exchange"]>;
let exchange: ReturnType<typeof vi.fn<Exchange>>;
let service: ReturnType<typeof googleService>;
beforeEach(() => {
  db = new Database();
  now = 1_800_000_000_000;
  identity = { subject: "google-one", email: "one@example.com" };
  exchange = vi.fn<Exchange>(async () => identity);
  service = googleService({
    db,
    secret,
    clientId: "123-test.apps.googleusercontent.com",
    clientSecret: "test-client-secret-never-real",
    appUrl: "https://app.example.com",
    now: () => now,
    exchange,
  });
});
afterEach(() => db.sqlite.close());
async function start(intent: "signin" | "link" = "signin", session = "") {
  const result = await service.start(intent, "network", session);
  const url = new URL(result.authorizationUrl);
  return {
    url,
    cookie: `${result.cookie.split(";")[0]}; ${session}`,
    params: new URLSearchParams({
      state: url.searchParams.get("state") ?? "",
      code: "provider-code",
    }),
  };
}
async function existing(email = identity.email) {
  const id = crypto.randomUUID(),
    token = "b".repeat(64);
  await db
    .prepare("INSERT INTO User(id,email,created_at) VALUES(?1,?2,?3)")
    .bind(id, email, now)
    .run();
  await db
    .prepare(
      "INSERT INTO AuthSession(token_hash,user_id,expires_at) VALUES(?1,?2,?3)",
    )
    .bind(await keyedHash(secret, "session", token), id, now + 600_000)
    .run();
  return { id, cookie: sessionCookie(token).split(";")[0] ?? "" };
}
function count(table: "User" | "GoogleIdentity" | "AuthSession") {
  return (
    db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as {
      n: number;
    }
  ).n;
}
describe("Google account and session isolation", () => {
  it("sends minimum scopes and PKCE, stores no raw state or nonce, creates a real session", async () => {
    const flow = await start();
    expect(flow.url.searchParams.get("scope")).toBe("openid email");
    expect(flow.url.searchParams.get("code_challenge_method")).toBe("S256");
    const row = db.sqlite.prepare("SELECT * FROM GoogleOAuthState").get();
    expect(JSON.stringify(row)).not.toContain(flow.params.get("state"));
    expect(JSON.stringify(row)).not.toContain(
      flow.url.searchParams.get("nonce"),
    );
    const result = await service.callback(flow.params, flow.cookie);
    expect(await pkceChallenge(exchange.mock.calls[0]?.[1] as string)).toBe(
      flow.url.searchParams.get("code_challenge"),
    );
    expect(
      await findSession(db, secret, sessionCookie(result.token), now),
    ).toMatchObject({ email: identity.email });
    expect(count("User")).toBe(1);
    expect(count("GoogleIdentity")).toBe(1);
  });
  it("never silently merges an existing email account", async () => {
    const user = await existing();
    const flow = await start();
    await expect(
      service.callback(flow.params, flow.cookie),
    ).rejects.toHaveProperty("reason", "link-required");
    expect(count("GoogleIdentity")).toBe(0);
    expect(count("User")).toBe(1);
    expect(await findSession(db, secret, user.cookie, now)).toHaveProperty(
      "id",
      user.id,
    );
  });
  it("explicitly links only the matching signed-in account and rotates its session", async () => {
    const user = await existing();
    const flow = await start("link", user.cookie);
    const result = await service.callback(flow.params, flow.cookie);
    expect(result.linked).toBe(true);
    expect(await findSession(db, secret, user.cookie, now)).toBeNull();
    expect(
      await findSession(db, secret, sessionCookie(result.token), now),
    ).toHaveProperty("id", user.id);
    expect(count("User")).toBe(1);
  });
  it("rejects a different verified email without damaging the old session", async () => {
    const user = await existing("other@example.com");
    const flow = await start("link", user.cookie);
    await expect(service.callback(flow.params, flow.cookie)).rejects.toThrow();
    expect(count("GoogleIdentity")).toBe(0);
    expect(await findSession(db, secret, user.cookie, now)).toHaveProperty(
      "id",
      user.id,
    );
  });
  it("rejects linking after logout or a session switch", async () => {
    const user = await existing();
    const flow = await start("link", user.cookie);
    await expect(
      service.callback(flow.params, flow.cookie.replace(user.cookie, "")),
    ).rejects.toThrow();
    expect(exchange).not.toHaveBeenCalled();
  });
  it("keeps stable subject ownership even if the provider email changes", async () => {
    const first = await start();
    const a = await service.callback(first.params, first.cookie);
    const original = await findSession(db, secret, sessionCookie(a.token), now);
    identity.email = "new@example.com";
    const second = await start();
    const b = await service.callback(second.params, second.cookie);
    expect(await findSession(db, secret, sessionCookie(b.token), now)).toEqual(
      original,
    );
    expect(count("User")).toBe(1);
  });
  it("does not move a Google subject to another signed-in user", async () => {
    const first = await start();
    await service.callback(first.params, first.cookie);
    identity.email = "another@example.com";
    const other = await existing();
    const flow = await start("link", other.cookie);
    await expect(service.callback(flow.params, flow.cookie)).rejects.toThrow();
    expect(count("GoogleIdentity")).toBe(1);
    expect(await findSession(db, secret, other.cookie, now)).toHaveProperty(
      "id",
      other.id,
    );
  });
});
describe("single-use and bounded Google authorization", () => {
  it("rejects mismatched or duplicate state cookies before token exchange", async () => {
    const flow = await start();
    await expect(
      service.callback(flow.params, `${GOOGLE_COOKIE}=${"c".repeat(64)}`),
    ).rejects.toThrow();
    await expect(
      service.callback(flow.params, `${flow.cookie}; ${flow.cookie}`),
    ).rejects.toThrow();
    expect(exchange).not.toHaveBeenCalled();
  });
  it("expires at five minutes", async () => {
    const flow = await start();
    now += 300_000;
    await expect(service.callback(flow.params, flow.cookie)).rejects.toThrow();
    expect(exchange).not.toHaveBeenCalled();
  });
  it("allows only one concurrent callback to exchange its code", async () => {
    const flow = await start();
    const results = await Promise.allSettled([
      service.callback(flow.params, flow.cookie),
      service.callback(flow.params, flow.cookie),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(exchange).toHaveBeenCalledTimes(1);
  });
  it("creates one identity under concurrent independent sign-ins", async () => {
    const a = await start(),
      b = await start();
    await Promise.all([
      service.callback(a.params, a.cookie),
      service.callback(b.params, b.cookie),
    ]);
    expect(count("User")).toBe(1);
    expect(count("GoogleIdentity")).toBe(1);
    expect(count("AuthSession")).toBe(2);
  });
  it("consumes denied authorization and never exchanges or replays it", async () => {
    const flow = await start();
    flow.params.set("error", "access_denied");
    await expect(
      service.callback(flow.params, flow.cookie),
    ).rejects.toHaveProperty("reason", "cancelled");
    flow.params.delete("error");
    await expect(service.callback(flow.params, flow.cookie)).rejects.toThrow();
    expect(exchange).not.toHaveBeenCalled();
  });
  it("consumes state on external failure without creating an account", async () => {
    const flow = await start();
    exchange.mockRejectedValueOnce(Error("upstream"));
    await expect(service.callback(flow.params, flow.cookie)).rejects.toThrow();
    await expect(service.callback(flow.params, flow.cookie)).rejects.toThrow();
    expect(count("User")).toBe(0);
    expect(exchange).toHaveBeenCalledTimes(1);
  });
  it("rate limits repeated starts", async () => {
    for (let i = 0; i < 20; i++) await start();
    await expect(start()).rejects.toHaveProperty("retryAfter");
  });
});
