import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  googleDiagnostic,
  googleDiagnosticStore,
  googleStep,
} from "./google-diagnostic";
import { Database } from "./test-database";

describe("Google preview diagnostic boundary", () => {
  it.each([
    { APP_ENV: "production", GOOGLE_AUTH_DIAGNOSTICS: "true" },
    { APP_ENV: "development", GOOGLE_AUTH_DIAGNOSTICS: "true" },
    { APP_ENV: "preview", GOOGLE_AUTH_DIAGNOSTICS: "false" },
    {},
  ])("does not log outside explicitly enabled preview %j", (env) => {
    const sink = vi.fn();
    googleDiagnostic(env, sink)({ stage: "state", category: "ok" });
    expect(sink).not.toHaveBeenCalled();
  });
  it("reconstructs only allowed fields even with sensitive runtime extras", () => {
    const sink = vi.fn();
    const diagnostic = googleDiagnostic(
      { APP_ENV: "preview", GOOGLE_AUTH_DIAGNOSTICS: "true" },
      sink,
    );
    const event = {
      stage: "token_exchange" as const,
      category: "http_error" as const,
      httpStatus: 400,
      code: "secret-code",
      url: "https://example.test/?code=secret",
      email: "person@example.com",
      token: "secret-token",
      message: "raw-error",
      cookie: "secret-cookie",
    };
    diagnostic(event);
    expect(sink).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({
        event: "clipverti_google_diagnostic",
        stage: "token_exchange",
        category: "http_error",
        httpStatus: 400,
      }),
    );
  });
  it("reports fixed error categories and rethrows the same error without its message", async () => {
    const sink = vi.fn();
    const diagnostic = googleDiagnostic(
      { APP_ENV: "preview", GOOGLE_AUTH_DIAGNOSTICS: "true" },
      sink,
    );
    const error = Object.assign(Error("secret-provider-message"), {
      code: "ERR_JWT_CLAIM_VALIDATION_FAILED",
    });
    await expect(
      googleStep(diagnostic, "identity_verification", async () => {
        throw error;
      }),
    ).rejects.toBe(error);
    expect(sink).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({
        event: "clipverti_google_diagnostic",
        stage: "identity_verification",
        category: "claims",
      }),
    );
  });
  it("preserves successful results and records no returned identity", async () => {
    const sink = vi.fn();
    const diagnostic = googleDiagnostic(
      { APP_ENV: "preview", GOOGLE_AUTH_DIAGNOSTICS: "true" },
      sink,
    );
    const result = { email: "private@example.com", subject: "private-subject" };
    await expect(
      googleStep(diagnostic, "identity_verification", async () => result),
    ).resolves.toBe(result);
    expect(sink).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({
        event: "clipverti_google_diagnostic",
        stage: "identity_verification",
        category: "ok",
      }),
    );
  });
});

describe("temporary preview diagnostic persistence", () => {
  const enabled = { APP_ENV: "preview", GOOGLE_AUTH_DIAGNOSTICS: "true" };
  it("caps events at32, expires old rows, strips extras and flushes only once", async () => {
    const db = new Database();
    try {
      db.sqlite.exec(
        readFileSync(
          new URL(
            "../../../../../docs/task-2.6/hosted/preview-diagnostic-table.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
      db.sqlite.exec(
        "INSERT INTO Task26PreviewDiagnostic VALUES('old',0,'state','ok',NULL,NULL)",
      );
      const store = googleDiagnosticStore(enabled, db, () => 100_000_000);
      const event = {
        stage: "state" as const,
        category: "ok" as const,
        token: "must-not-store",
        email: "private@example.com",
      };
      for (let i = 0; i < 40; i++) store.diagnostic(event);
      await store.flush();
      await store.flush();
      const rows = db.sqlite
        .prepare("SELECT * FROM Task26PreviewDiagnostic")
        .all();
      expect(rows).toHaveLength(32);
      expect(JSON.stringify(rows)).not.toContain("must-not-store");
      expect(JSON.stringify(rows)).not.toContain("private@example.com");
      expect(rows.every((row) => row.created_at === 100_000_000)).toBe(true);
    } finally {
      db.sqlite.close();
    }
  });
  it.each([
    { APP_ENV: "production", GOOGLE_AUTH_DIAGNOSTICS: "true" },
    { APP_ENV: "preview" },
  ])("never accesses DB when disabled %j", async (env) => {
    const batch = vi.fn();
    const prepare = vi.fn();
    const store = googleDiagnosticStore(env, { batch, prepare });
    store.diagnostic({ stage: "callback", category: "failed" });
    await store.flush();
    expect(batch).not.toHaveBeenCalled();
    expect(prepare).not.toHaveBeenCalled();
  });
  it("isolates diagnostic storage failure from authentication", async () => {
    const db = new Database();
    try {
      const store = googleDiagnosticStore(enabled, db);
      store.diagnostic({ stage: "callback", category: "failed" });
      await expect(store.flush()).resolves.toBeUndefined();
    } finally {
      db.sqlite.close();
    }
  });
});

describe("fixed diagnostic claim names", () => {
  it.each([
    ["iat", "iat"],
    ["sensitive-unknown-name", "other"],
  ])("reports only an allowlisted name for %s", async (claim, expected) => {
    const sink = vi.fn();
    const diagnostic = googleDiagnostic(
      { APP_ENV: "preview", GOOGLE_AUTH_DIAGNOSTICS: "true" },
      sink,
    );
    const error = Object.assign(Error("raw-private-error"), {
      code: "ERR_JWT_CLAIM_VALIDATION_FAILED",
      claim,
      value: "private-claim-value",
    });
    await expect(
      googleStep(diagnostic, "identity_verification", async () => {
        throw error;
      }),
    ).rejects.toBe(error);
    expect(sink).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({
        event: "clipverti_google_diagnostic",
        stage: "identity_verification",
        category: "claims",
        claimName: expected,
      }),
    );
  });
});
