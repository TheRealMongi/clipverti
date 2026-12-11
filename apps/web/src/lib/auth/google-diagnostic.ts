import { z } from "zod";
import type { AuthDatabase } from "./database";

const claimNameSchema = z.enum([
  "iat",
  "nbf",
  "exp",
  "iss",
  "aud",
  "sub",
  "nonce",
  "email",
  "email_verified",
  "other",
]);
const diagnosticSchema = z.object({
  stage: z.enum([
    "state",
    "verifier",
    "token_exchange",
    "token_schema",
    "identity_verification",
    "identity_persistence",
    "session_confirmation",
    "callback",
  ]),
  category: z.enum([
    "ok",
    "failed",
    "http_error",
    "expired",
    "signature",
    "claims",
    "jwks",
    "schema",
  ]),
  claimName: claimNameSchema.optional(),
  httpStatus: z.number().int().min(100).max(599).optional(),
});
export type GoogleDiagnosticEvent = z.infer<typeof diagnosticSchema>;
export type GoogleDiagnostic = (event: GoogleDiagnosticEvent) => void;
/** Reconstruct an allowlisted record; never pass errors or request metadata to the sink. */
export function googleDiagnostic(
  env: unknown,
  sink: (line: string) => void = console.info,
): GoogleDiagnostic {
  const enabled = z
    .object({
      APP_ENV: z.literal("preview"),
      GOOGLE_AUTH_DIAGNOSTICS: z.literal("true"),
    })
    .safeParse(env).success;
  return (event) => {
    if (!enabled) return;
    const parsed = diagnosticSchema.safeParse(event);
    if (parsed.success)
      sink(
        JSON.stringify({
          event: "clipverti_google_diagnostic",
          ...parsed.data,
        }),
      );
  };
}
function category(error: unknown): GoogleDiagnosticEvent["category"] {
  const parsed = z.object({ code: z.string() }).safeParse(error);
  switch (parsed.success ? parsed.data.code : "") {
    case "ERR_JWT_EXPIRED":
      return "expired";
    case "ERR_JWS_SIGNATURE_VERIFICATION_FAILED":
      return "signature";
    case "ERR_JWT_CLAIM_VALIDATION_FAILED":
      return "claims";
    case "ERR_JWKS_TIMEOUT":
    case "ERR_JWKS_NO_MATCHING_KEY":
    case "ERR_JWKS_INVALID":
      return "jwks";
    default:
      return error instanceof z.ZodError ? "schema" : "failed";
  }
}
export async function googleStep<T>(
  diagnostic: GoogleDiagnostic | undefined,
  stage: GoogleDiagnosticEvent["stage"],
  operation: () => Promise<T>,
): Promise<T> {
  try {
    const result = await operation();
    diagnostic?.({ stage, category: "ok" });
    return result;
  } catch (error) {
    const detail = z
      .object({
        code: z.enum(["ERR_JWT_CLAIM_VALIDATION_FAILED", "ERR_JWT_EXPIRED"]),
        claim: z.string(),
      })
      .safeParse(error);
    const claimName = detail.success
      ? claimNameSchema.safeParse(detail.data.claim).success
        ? claimNameSchema.parse(detail.data.claim)
        : "other"
      : undefined;
    diagnostic?.({
      stage,
      category: category(error),
      ...(claimName ? { claimName } : {}),
    });
    throw error;
  }
}

/** Temporary preview store; auth results must never depend on diagnostic storage. */
export function googleDiagnosticStore(
  env: unknown,
  db: AuthDatabase,
  clock: () => number = Date.now,
) {
  const events: GoogleDiagnosticEvent[] = [];
  const diagnostic = googleDiagnostic(env, (line) => {
    if (events.length < 32)
      events.push(diagnosticSchema.parse(JSON.parse(line)));
  });
  return {
    diagnostic,
    async flush() {
      const pending = events.splice(0, 32);
      if (!pending.length) return;
      try {
        const now = clock();
        await db.batch([
          db
            .prepare("DELETE FROM Task26PreviewDiagnostic WHERE created_at<?1")
            .bind(now - 86_400_000),
          ...pending.map((event) =>
            db
              .prepare(
                "INSERT INTO Task26PreviewDiagnostic(id,created_at,stage,category,http_status,claim_name) VALUES(?1,?2,?3,?4,?5,?6)",
              )
              .bind(
                crypto.randomUUID(),
                now,
                event.stage,
                event.category,
                event.httpStatus ?? null,
                event.claimName ?? null,
              ),
          ),
        ]);
      } catch {
        // Diagnostic storage is optional; preserve the original authentication result.
      }
    },
  };
}
