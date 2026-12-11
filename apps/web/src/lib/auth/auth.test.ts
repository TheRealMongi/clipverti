import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleAuth } from "./handler";
import { createOtpService, RateLimitError } from "./otp";
import {
  clearSessionCookie,
  findSession,
  revokeSession,
  sessionCookie,
} from "./session";
import { Database } from "./test-database";

const secret = "test-secret-with-at-least-thirty-two-bytes";
let db: Database;
let now: number;
let sent: { email: string; code: string; challenge: string }[];
let service: ReturnType<typeof createOtpService>;
beforeEach(() => {
  db = new Database();
  now = 1_000_000;
  sent = [];
  service = createOtpService({
    db,
    secret,
    now: () => now,
    sendCode: async (email, code, challenge) => {
      sent.push({ email, code, challenge });
    },
  });
});
afterEach(() => {
  db.sqlite.close();
  vi.unstubAllGlobals();
});
async function issue(email = "a@example.com", ip = "network") {
  const challenge = await service.request(email, ip);
  const code = sent.at(-1)?.code;
  if (!code) throw new Error("Test mail missing");
  return { challenge, code };
}
function count(table: string) {
  return db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n;
}
describe("email code sign-in with actual SQLite transactions", () => {
  it("stores hashes, creates one account/session, rejects replay", async () => {
    const { challenge, code } = await issue("A@example.com");
    const row = db.sqlite.prepare("SELECT * FROM AuthChallenge").get();
    expect(row?.code_hash).not.toBe(code);
    const result = await service.verify(challenge, code, "network");
    expect(result).not.toBeNull();
    expect(await service.verify(challenge, code, "network")).toBeNull();
    expect(count("User")).toBe(1);
    expect(count("AuthSession")).toBe(1);
    expect(
      db.sqlite.prepare("SELECT token_hash FROM AuthSession").get()?.token_hash,
    ).not.toBe(result?.token);
    if (!result) throw new Error("Expected sign-in");
    const cookie = sessionCookie(result.token);
    expect(cookie).toContain("Secure; SameSite=Lax");
    expect(cookie).toContain("HttpOnly");
    expect((await findSession(db, secret, cookie, now))?.email).toBe(
      "a@example.com",
    );
  });
  it("permits only one concurrent successful verification", async () => {
    const { challenge, code } = await issue();
    const results = await Promise.all([
      service.verify(challenge, code, "network"),
      service.verify(challenge, code, "network"),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(count("AuthSession")).toBe(1);
  });
  it("locks after five failures even when the next code is correct", async () => {
    const { challenge, code } = await issue();
    const wrong = code === "000000" ? "000001" : "000000";
    for (let i = 0; i < 5; i++)
      expect(await service.verify(challenge, wrong, "network")).toBeNull();
    expect(await service.verify(challenge, code, "network")).toBeNull();
    expect(count("User")).toBe(0);
  });
  it("allows the correct code on attempt five", async () => {
    const { challenge, code } = await issue();
    const wrong = code === "000000" ? "000001" : "000000";
    for (let i = 0; i < 4; i++)
      await service.verify(challenge, wrong, "network");
    expect(await service.verify(challenge, code, "network")).not.toBeNull();
  });
  it("rejects exact expiry and invalidates prior code on resend", async () => {
    const first = await issue();
    now += 60_000;
    const second = await issue();
    expect(
      await service.verify(first.challenge, first.code, "network"),
    ).toBeNull();
    now += 600_000;
    expect(
      await service.verify(second.challenge, second.code, "network"),
    ).toBeNull();
  });
  it("enforces cooldown and email budgets across network changes", async () => {
    await issue();
    await expect(issue("a@example.com", "other")).rejects.toBeInstanceOf(
      RateLimitError,
    );
    now += 60_000;
    await issue();
    now += 60_000;
    await expect(issue()).rejects.toBeInstanceOf(RateLimitError);
    now += 600_000;
    await expect(issue()).resolves.toBeDefined();
  });
  it("limits requests across many email addresses on one network", async () => {
    for (let i = 0; i < 20; i++) await issue(`person${i}@example.com`);
    await expect(issue("extra@example.com")).rejects.toBeInstanceOf(
      RateLimitError,
    );
  });
  it("limits verification even for nonexistent challenges", async () => {
    for (let i = 0; i < 30; i++)
      expect(
        await service.verify("a".repeat(64), "123456", "network"),
      ).toBeNull();
    await expect(
      service.verify("b".repeat(64), "123456", "network"),
    ).rejects.toBeInstanceOf(RateLimitError);
  });
  it("does not leave usable code after provider failure", async () => {
    const failed = createOtpService({
      db,
      secret,
      now: () => now,
      sendCode: async () => {
        throw Error("private provider payload");
      },
    });
    await expect(failed.request("a@example.com", "network")).rejects.toThrow(
      "Email service unavailable",
    );
    expect(count("AuthChallenge")).toBe(0);
  });
  it("isolates sessions, revokes logout, expires and cascades on deletion", async () => {
    const a = await issue();
    const b = await issue("b@example.com");
    const sa = await service.verify(a.challenge, a.code, "network");
    const sb = await service.verify(b.challenge, b.code, "network");
    if (!sa || !sb) throw Error("Expected sign-ins");
    expect(sa.userId).not.toBe(sb.userId);
    await revokeSession(db, secret, sessionCookie(sa.token));
    expect(
      await findSession(db, secret, sessionCookie(sa.token), now),
    ).toBeNull();
    expect(
      (await findSession(db, secret, sessionCookie(sb.token), now))?.id,
    ).toBe(sb.userId);
    expect(
      await findSession(
        db,
        secret,
        sessionCookie(sb.token),
        now + 7 * 86400000,
      ),
    ).toBeNull();
    db.sqlite.prepare("DELETE FROM User WHERE id=?").run(sb.userId);
    expect(count("AuthSession")).toBe(0);
    expect(clearSessionCookie()).toContain("Max-Age=0");
  });
  it("rejects malformed and duplicated session cookies", async () => {
    expect(
      await findSession(db, secret, "__Host-clipverti_session=bad", now),
    ).toBeNull();
    expect(
      await findSession(
        db,
        secret,
        `${sessionCookie("a".repeat(64))}; __Host-clipverti_session=${"b".repeat(64)}`,
        now,
      ),
    ).toBeNull();
  });
});
const baseEnv = {
  APP_ENV: "production",
  APP_URL: "https://app.example.com",
  PRODUCTION_APP_URL: "https://app.example.com",
  EMAIL_FROM: "support@example.com",
  SUPPORT_EMAIL: "support@example.com",
  LEGAL_EMAIL: "legal@example.com",
  TAKEDOWN_EMAIL: "legal@example.com",
  AUTH_SECRET: secret,
  RESEND_API_KEY: "test-not-real",
};
function request(body: unknown, origin = "https://app.example.com") {
  return new Request("https://app.example.com/api/auth/request", {
    method: "POST",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      "CF-Connecting-IP": "192.0.2.1",
    },
    body: JSON.stringify(body),
  });
}
describe("auth HTTP boundary", () => {
  it("rejects cross-origin, missing origin and wrong methods without sending", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const env = { ...baseEnv, DB: db };
    expect(
      (
        await handleAuth(
          "request",
          request({ email: "a@example.com" }, "https://evil.example"),
          env,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await handleAuth(
          "request",
          new Request("https://app.example.com/api/auth/request", {
            method: "POST",
          }),
          env,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await handleAuth(
          "request",
          new Request("https://app.example.com/api/auth/request"),
          env,
        )
      ).status,
    ).toBe(405);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("rejects invalid/oversized input and fails closed without config/network", async () => {
    const env = { ...baseEnv, DB: db };
    expect(
      (await handleAuth("request", request({ email: "bad" }), env)).status,
    ).toBe(400);
    expect(
      (await handleAuth("request", request({ email: "a".repeat(3000) }), env))
        .status,
    ).toBe(400);
    expect(
      (
        await handleAuth("request", request({ email: "a@example.com" }), {
          ...env,
          AUTH_SECRET: "",
        })
      ).status,
    ).toBe(503);
    const noIp = request({ email: "a@example.com" });
    noIp.headers.delete("CF-Connecting-IP");
    expect((await handleAuth("request", noIp, env)).status).toBe(503);
  });
  it("returns generic no-store responses, throttles resends, hides provider errors", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const env = { ...baseEnv, DB: db };
    const response = await handleAuth(
      "request",
      request({ email: "a@example.com" }),
      env,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(JSON.stringify(await response.json())).not.toContain("code_hash");
    const limited = await handleAuth(
      "request",
      request({ email: "a@example.com" }),
      env,
    );
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    fetcher.mockResolvedValue(
      new Response("secret-provider-details", { status: 500 }),
    );
    const failed = await handleAuth(
      "request",
      request({ email: "b@example.com" }),
      env,
    );
    expect(failed.status).toBe(503);
    expect(await failed.text()).not.toContain("secret-provider");
  });
});
