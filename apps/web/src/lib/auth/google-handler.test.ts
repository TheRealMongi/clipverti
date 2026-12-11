import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keyedHash } from "./crypto";
import { handleGoogle } from "./google-handler";
import { sessionCookie } from "./session";
import { Database } from "./test-database";

const secret = "test-google-http-secret-at-least-thirty-two-bytes";
let db: Database;
const config = {
  APP_ENV: "production",
  APP_URL: "https://app.example.com",
  PRODUCTION_APP_URL: "https://app.example.com",
  EMAIL_FROM: "support@example.com",
  SUPPORT_EMAIL: "support@example.com",
  LEGAL_EMAIL: "legal@example.com",
  TAKEDOWN_EMAIL: "legal@example.com",
  AUTH_SECRET: secret,
  GOOGLE_SIGN_IN_ENABLED: "true",
  GOOGLE_CLIENT_ID: "123-test.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "test-only-not-a-real-client-secret",
};
const env = () => ({ ...config, DB: db });
function request(
  body: unknown = { intent: "signin" },
  origin = config.APP_URL,
) {
  return new Request(`${config.APP_URL}/api/auth/google/start`, {
    method: "POST",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      "CF-Connecting-IP": "192.0.2.1",
    },
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  db = new Database();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      throw Error("Unexpected external call");
    }),
  );
});
afterEach(() => {
  db.sqlite.close();
  vi.unstubAllGlobals();
});
describe("Google HTTP boundary", () => {
  it("rejects disabled configuration without exposing credentials", async () => {
    const disabledEnvironment = {
      ...env(),
      GOOGLE_SIGN_IN_ENABLED: "false",
    };
    const response = await handleGoogle(
      "start",
      request(),
      disabledEnvironment,
    );
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain(config.GOOGLE_CLIENT_SECRET);
  });
  it("rejects missing or untrusted origins and wrong methods", async () => {
    expect(
      (await handleGoogle("start", request({}, "https://other.example"), env()))
        .status,
    ).toBe(403);
    const missing = request();
    missing.headers.delete("origin");
    expect((await handleGoogle("start", missing, env())).status).toBe(403);
    const response = await handleGoogle(
      "start",
      new Request(`${config.APP_URL}/api/auth/google/start`),
      env(),
    );
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("POST");
  });
  it("validates intent, size and trusted network identity", async () => {
    expect(
      (await handleGoogle("start", request({ intent: "other" }), env())).status,
    ).toBe(400);
    expect(
      (
        await handleGoogle(
          "start",
          request({ intent: "signin", extra: "a".repeat(2049) }),
          env(),
        )
      ).status,
    ).toBe(400);
    const missing = request();
    missing.headers.delete("CF-Connecting-IP");
    expect((await handleGoogle("start", missing, env())).status).toBe(503);
  });
  it("starts with a secure short-lived cookie, no-store and environment-specific redirect", async () => {
    const response = await handleGoogle("start", request(), env());
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const cookie = response.headers.get("Set-Cookie");
    for (const flag of [
      "__Host-",
      "Secure",
      "HttpOnly",
      "SameSite=Lax",
      "Path=/",
      "Max-Age=300",
    ])
      expect(cookie).toContain(flag);
    const result = (await response.json()) as { authorizationUrl: string };
    const url = new URL(result.authorizationUrl);
    expect(url.searchParams.get("redirect_uri")).toBe(
      `${config.APP_URL}/api/auth/google/callback`,
    );
    expect(url.searchParams.get("scope")).toBe("openid email");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("requires an actual session for linking", async () => {
    const response = await handleGoogle(
      "start",
      request({ intent: "link" }),
      env(),
    );
    expect(response.status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("redirects callback failures only to a fixed local path and clears state", async () => {
    const response = await handleGoogle(
      "callback",
      new Request(
        `${config.APP_URL}/api/auth/google/callback?error=https://evil.example&error_description=secret`,
      ),
      env(),
    );
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe(
      `${config.APP_URL}/login?google=failed`,
    );
    expect(response.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect(await response.text()).toBe("");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("scopes connected status to the current session owner", async () => {
    const token = "a".repeat(64);
    db.sqlite.exec(
      "INSERT INTO User VALUES('one','one@example.com',1); INSERT INTO User VALUES('two','two@example.com',1); INSERT INTO GoogleIdentity VALUES('subject-two','two',1)",
    );
    await db
      .prepare("INSERT INTO AuthSession VALUES(?1,'one',?2)")
      .bind(await keyedHash(secret, "session", token), Date.now() + 600000)
      .run();
    const req = new Request(`${config.APP_URL}/api/auth/google/status`, {
      headers: { Cookie: sessionCookie(token) },
    });
    const response = await handleGoogle("status", req, env());
    expect(await response.json()).toEqual({ linked: false });
    expect(
      (await handleGoogle("status", new Request(req.url), env())).status,
    ).toBe(401);
  });
});
