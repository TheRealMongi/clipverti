import { z } from "zod";

const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isOrigin(value: string, allowLocalHttp: boolean): boolean {
  const url = new URL(value);
  const local = loopbackHosts.has(url.hostname);
  return (
    !url.username &&
    !url.password &&
    url.pathname === "/" &&
    !url.search &&
    !url.hash &&
    ((url.protocol === "https:" && !local) ||
      (allowLocalHttp && local && url.protocol === "http:"))
  );
}

const origin = z.url().refine((value) => {
  try {
    return isOrigin(value, true);
  } catch {
    return false;
  }
}, "Use an HTTPS origin, or HTTP loopback for local development.");

// Read only these fields from a larger Workers environment; never return secrets.
const environmentSchema = z
  .object({
    APP_ENV: z.enum(["development", "preview", "production"]),
    APP_URL: origin,
    PRODUCTION_APP_URL: origin,
    EMAIL_FROM: z.email(),
    SUPPORT_EMAIL: z.email(),
    LEGAL_EMAIL: z.email(),
    TAKEDOWN_EMAIL: z.email(),
  })
  .superRefine((value, context) => {
    if (
      !origin.safeParse(value.APP_URL).success ||
      !origin.safeParse(value.PRODUCTION_APP_URL).success
    ) {
      return;
    }
    if (!isOrigin(value.PRODUCTION_APP_URL, false)) {
      context.addIssue({
        code: "custom",
        path: ["PRODUCTION_APP_URL"],
        message: "Production requires a public HTTPS origin.",
      });
    }
    if (value.APP_ENV !== "development" && !isOrigin(value.APP_URL, false)) {
      context.addIssue({
        code: "custom",
        path: ["APP_URL"],
        message: "Hosted environments require a public HTTPS origin.",
      });
    }
    const sameOrigin =
      new URL(value.APP_URL).origin ===
      new URL(value.PRODUCTION_APP_URL).origin;
    if (
      (value.APP_ENV === "production" && !sameOrigin) ||
      (value.APP_ENV === "preview" && sameOrigin)
    ) {
      context.addIssue({
        code: "custom",
        path: ["APP_URL"],
        message: "Preview and production addresses must remain separate.",
      });
    }
  });

export interface AppConfig {
  readonly environment: "development" | "preview" | "production";
  readonly appUrl: string;
  readonly productionAppUrl: string;
  readonly emailFrom: string;
  readonly supportEmail: string;
  readonly legalEmail: string;
  readonly takedownEmail: string;
}

/** Validate deployment bindings explicitly, without reading Node-only globals. */
export function loadAppConfig(environment: unknown): Readonly<AppConfig> {
  const parsed = environmentSchema.safeParse(environment);
  if (!parsed.success) {
    const fields = [
      ...new Set(parsed.error.issues.map((issue) => issue.path.join("."))),
    ];
    throw new Error(
      `Clipverti configuration is invalid. Check these deployment settings: ${fields.join(", ") || "environment"}.`,
    );
  }
  const value = parsed.data;
  return Object.freeze({
    environment: value.APP_ENV,
    appUrl: new URL(value.APP_URL).origin,
    productionAppUrl: new URL(value.PRODUCTION_APP_URL).origin,
    emailFrom: value.EMAIL_FROM,
    supportEmail: value.SUPPORT_EMAIL,
    legalEmail: value.LEGAL_EMAIL,
    takedownEmail: value.TAKEDOWN_EMAIL,
  });
}
