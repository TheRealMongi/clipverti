import { afterEach, expect, it, vi } from "vitest";
import { googleService } from "./google";
import * as tokenVerification from "./google-token";
import { findSession, sessionCookie } from "./session";
import { Database } from "./test-database";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("verifies against a fresh clock after a delayed provider response", async () => {
  const db = new Database();
  try {
    let now = 1_800_000_000_000;
    const secret = "offline-delayed-exchange-secret-at-least-thirty-two-bytes";
    const verified = vi
      .spyOn(tokenVerification, "verifyGoogleToken")
      .mockResolvedValue({
        subject: "offline-subject",
        email: "offline@example.com",
      });
    const fetcher = vi.fn(async () => {
      now += 2000;
      return Response.json({ id_token: "offline-token-only" });
    });
    vi.stubGlobal("fetch", fetcher);
    const service = googleService({
      db,
      secret,
      clientId: "123-offline.apps.googleusercontent.com",
      clientSecret: "offline-not-a-real-client-secret",
      appUrl: "https://example.com",
      now: () => now,
    });
    const start = await service.start("signin", "offline-network", null);
    const state = new URL(start.authorizationUrl).searchParams.get("state");
    if (!state) throw Error("Missing offline state");
    const result = await service.callback(
      new URLSearchParams({ state, code: "offline-code" }),
      start.cookie,
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(verified).toHaveBeenCalledExactlyOnceWith(
      "offline-token-only",
      "123-offline.apps.googleusercontent.com",
      expect.any(String),
      secret,
      now,
    );
    expect(
      await findSession(db, secret, sessionCookie(result.token), now),
    ).toHaveProperty("email", "offline@example.com");
  } finally {
    db.sqlite.close();
  }
});
