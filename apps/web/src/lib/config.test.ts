import { describe, expect, it } from "vitest";
import { loadAppConfig } from "./config";

const production = {
  APP_ENV: "production",
  APP_URL: "https://app.example.com",
  PRODUCTION_APP_URL: "https://app.example.com/",
  EMAIL_FROM: "hello@example.com",
  SUPPORT_EMAIL: "support@example.com",
  LEGAL_EMAIL: "legal@example.com",
  TAKEDOWN_EMAIL: "takedown@example.com",
};

describe("deployment configuration", () => {
  it("normalises configured origins and excludes unrelated secret bindings", () => {
    const config = loadAppConfig({
      ...production,
      API_SECRET: "private-value",
    });
    expect(config.appUrl).toBe("https://app.example.com");
    expect(config.productionAppUrl).toBe(config.appUrl);
    expect(Object.isFrozen(config)).toBe(true);
    expect(JSON.stringify(config)).not.toContain("private-value");
  });

  it("accepts a distinct HTTPS preview origin", () => {
    const config = loadAppConfig({
      ...production,
      APP_ENV: "preview",
      APP_URL: "https://preview.example.com",
    });
    expect(config.environment).toBe("preview");
  });

  it("rejects a preview sharing the production origin", () => {
    expect(() => loadAppConfig({ ...production, APP_ENV: "preview" })).toThrow(
      /APP_URL/,
    );
  });

  it("rejects a production deployment using the wrong origin", () => {
    expect(() =>
      loadAppConfig({ ...production, APP_URL: "https://preview.example.com" }),
    ).toThrow(/APP_URL/);
  });

  it.each(["localhost", "127.0.0.1", "[::1]"])(
    "permits local HTTP development on %s only",
    (host) => {
      const APP_URL = `http://${host}:3000`;
      expect(
        loadAppConfig({ ...production, APP_ENV: "development", APP_URL })
          .appUrl,
      ).toBe(APP_URL);
      expect(() =>
        loadAppConfig({ ...production, APP_ENV: "preview", APP_URL }),
      ).toThrow(/APP_URL/);
    },
  );

  it.each([
    "http://app.example.com",
    "https://user:password@app.example.com",
    "https://app.example.com/project",
    "https://app.example.com?secret=value",
    "https://app.example.com#fragment",
    "javascript:alert(1)",
    "not a URL",
  ])("rejects unsafe or non-origin addresses: %s", (APP_URL) => {
    expect(() => loadAppConfig({ ...production, APP_URL })).toThrow(
      /configuration is invalid/,
    );
  });

  it("requires a public HTTPS production origin even for development", () => {
    expect(() =>
      loadAppConfig({
        ...production,
        APP_ENV: "development",
        APP_URL: "http://localhost:3000",
        PRODUCTION_APP_URL: "http://localhost:3000",
      }),
    ).toThrow(/PRODUCTION_APP_URL/);
  });

  it("reports field names without exposing rejected input", () => {
    expect(() =>
      loadAppConfig({ ...production, EMAIL_FROM: "private-invalid-input" }),
    ).toThrow(/EMAIL_FROM/);
    expect(() =>
      loadAppConfig({ ...production, EMAIL_FROM: "private-invalid-input" }),
    ).not.toThrow(/private-invalid-input/);
  });

  it.each([undefined, null, {}, { ...production, APP_ENV: "unknown" }])(
    "fails closed on absent or invalid deployment bindings",
    (input) => {
      expect(() => loadAppConfig(input)).toThrow(/configuration is invalid/);
    },
  );
});
