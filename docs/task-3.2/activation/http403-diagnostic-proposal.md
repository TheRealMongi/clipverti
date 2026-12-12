# Preview fixture setup HTTP403 — read-only diagnostic proposal

Status: prepared; no diagnostic or retry executed. Temporary preview deployment2e9188e4-6a9b-4f05-83d6-3cb628e56015 succeeded after the approved seven helper checks passed. The single disposable-fixture setup POST received403. Its response headers/body were not retained by the conservative request wrapper, so we cannot yet tell whether Cloudflare's edge or the helper rejected it. No upload-start or R2 part PUT was attempted; zero of the32 synthetic bytes have been sent.

No fixture-setup replay is proposed. Do not change the helper nonce/auth checks, R2 credential scope, Origin checks, production or trial limits.

Proposed bounded read-only diagnostic:

1. Verify locally that the private fixture nonce and the private installed-secret source match, reporting only a boolean/length and file modes, never values.
2. Use Wrangler read-only SQL to count User/AuthSession/UploadSession rows for the one exact fixture ID in proof-scope.json. Do not return tokens/hashes, email addresses or customer rows. Record whether the setup reached the database.
3. GET the existing preview health endpoint and GET the exact helper endpoint with the same private helper header. GET cannot create or delete the fixture; the expected authorized helper status is405. Capture only status, Content-Type, cf-mitigated, CF-Ray and a sanitized content classification (JSON/HTML/title), not secret headers or signed URLs. No POST, no R2 operation, no challenge bypass. If a security challenge requires a person, stop for that step.
4. Read deployed preview metadata/secret names, selecting only the helper enable flag, relevant secret names and version ID. Confirm the intended helper version/flags/bindings without retrieving secret values.
5. Report the cause supported by these observations and prepare one concrete recovery if required. No application change, deployment, repeated setup or upload may follow a failed diagnostic automatically.

Existing ceiling$0.01 remains; no plan changes or user media. Production is untouched. If fixture rows exist, preserve the exact scope and arrange cleanup through the already-authorized helper after the access issue is resolved; do not falsely claim cleanup completed.
