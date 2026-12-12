# Task 3.2 — multipart upload initiation

Status: local implementation, strict checks,83-file copy audit and native Worker build passed. Owner approved local completion on 2026-12-12, with live activation tracked separately. Preview activation is now verified by one32-byte synthetic non-video multipart-part trial; no real media or production rollout.

PRD Req3/6/8 and critical upload/rate-limit/idempotency/account-deletion rules. Designs were approved in Task3.1. This is backend work only; the browser uploader and finished-file validation remain in Tasks3.3–3.6. Task1 remains ITERATE, Tasks4–6 gated, real iPhone testing owner-deferred under2.17.

## Delivered behavior

`POST /api/uploads` accepts JSON metadata only:

```json
{
  "requestId": "55555555-5555-4555-8555-555555555555",
  "fileName": "Interview.mp4",
  "sizeBytes": 33554432,
  "contentType": "video/mp4"
}
```

A valid signed-in cookie and exact configured Origin are required. Hosted requests require Cloudflare's network identity header. There is no client-supplied owner, storage key or provider upload ID. Strict schema rejects extra fields, path/control characters, invalid or mismatched MP4/MOV metadata, zero/fractional/oversized byte counts. The configured limit is decimal5GB (5,000,000,000 bytes), matching the new migration constraint.

The response supplies an opaque application upload ID, echoed idempotency request ID, total bytes,16MiB part size, staging expiry, allowed maximum, required `Content-Type: application/octet-stream`, a URL expiry timestamp and ordered part records containing part number/offset/expected size/short-lived PUT URL. These are direct R2 S3 URLs; video bytes never pass through this endpoint. Responses are no-store and no-referrer. Signed URLs are bearer capabilities: the browser must keep them out of logs/analytics and use them only for the intended part.

The multipart upload is created through the existing MEDIA binding. URLs are signed locally with AWS SigV4 through pinned aws4fetch1.0.20 (already present in the repository lockfile/store, promoted to an exact direct dependency without scripts). Signing requires no network request. URLs expire in15minutes or earlier if the24-hour staging session expires. The client replays the same exact request ID and metadata to renew URLs; it does not create a second provider upload. Conflicting metadata returns409, expired staging returns410. All parts except the last have the uniform16MiB expected size; a5GB claim yields299 parts.

Upload-session creation is atomic and user-scoped, including active session/deletion guards. Limits:30 URL/start requests per user/minute,120 per network/minute;10 new starts/user/hour,60/network/hour; at most3 unexpired initializing/ready/uncertain staging records per user. Request IDs are unique per actual user. A concurrent replay of an initializing record returns409/Retry-After2 rather than duplicating creation. No project, consent, job, credit hold or debit is created here; the staging ID reserves the future project namespace. The completed upload creates a Project in3.6.

The provider identity is persisted before URLs are returned. If creation fails with unknown outcome, no URLs are issued and the same request is never automatically recreated. A new deliberate upload needs a new request ID. Such an unknown create contains no browser-uploaded media because no upload capability was released; R2's incomplete-upload lifecycle handles empty orphan initialization. Final ownership/session/deletion/status checks run after signing, before the response.

Account deletion waits for a live initialization lease, aborts known unfinished multipart uploads, then clears stored media and user rows. This prevents previously issued part URLs from continuing to accept data after deletion. Cleanup is bounded to20 staging rows per sweep and preserves existing continuation/retry behavior. If abort fails, deletion remains unfinished rather than falsely reporting success. Unknown creates have never issued URLs, so no video parts can have been sent by this app; a late provider result is aborted and not exposed. Completed media remains covered by the existing owned-prefix cleanup. Rights confirmation records retain the owner-approved separate archive policy.

## Files

- `apps/web/migrations/0005_uploads.sql`: constrained staging records, unique owner/request, expiry and owner index.
- `apps/web/src/lib/uploads/config.ts`: schema, size/part/time limits and validated signing configuration.
- `apps/web/src/lib/uploads/storage.ts`: narrow documented R2 capability facade and local SigV4 part signing.
- `apps/web/src/lib/uploads/handler.ts`: authorization, rate limits, durable idempotency, initialization, cleanup, final fresh guards and plain error responses.
- `apps/web/src/app/api/uploads/route.ts`: dynamic Next/OpenNext POST adapter.
- `apps/web/src/lib/uploads/handler.test.ts`:31 new offline security/reliability/signature cases.
- `apps/web/src/lib/account/deletion.ts`: multipart cleanup and initialization-lease handling.
- `apps/web/src/lib/auth/test-database.ts`: includes migration0005 in real SQLite test databases.
- `apps/web/src/lib/i18n/en.ts`: upload error copy via the typed translation helper.
- `apps/web/package.json`, `pnpm-lock.yaml`: exact aws4fetch direct dependency.
- `apps/web/wrangler.jsonc`: uploads explicitly disabled in development, preview and production.
- Generated `apps/web/public/sw.js` changes when building; unrelated earlier Task2.17 changes remain untouched.

## Evidence and limits

Approved optional-chain recovery applied with exact before/after hash verification. `pnpm check` passes lint, formatting, all strict workspace types and221 tests (190 prior plus31 upload cases). Tests use real SQLite and fake storage; an independent Node crypto calculation verifies the produced AWS signature, and the primary success case forbids outbound fetch. Coverage includes5GB boundary, malformed data, credential/origin/session failures, cross-user IDs, exact part plans, replay, conflict, simultaneous requests, uncertain create, expiry/renewal, active caps, rate limiting, revocation during initialization and account deletion races. Original lint failure is preserved separately. No new production UI requires a new screen review.

A presigned PUT is not proof of actual byte count, valid video or duration. The16MiB response sizes guide the browser and are not a server-enforced size bound on R2 part bodies. Finished-object byte validation and media probing are mandatory in3.5 before processing; the start endpoint only rejects oversized claims. Multipart completion, abort/reconciliation during normal upload cancellation, browser resumability, restore-on-reload, configured CORS and live browser-to-R2 behavior are not claimed by these unit tests. The31 tests do not claim hosted provider behavior or real-device upload success.

The Cloudflare MCP identity differs from the intended owner, so activation used the independently verified local Wrangler OAuth and signed-in Chrome dashboard for sandiledlmn@gmail.com. No personal OAuth token was read/exported. R2 signing credentials are restricted to the existing preview bucket and expire2027-03-12.

## Activation order — preview executed with owner approval; production still pending

1. Confirm the owning account and snapshot the existing bucket CORS/lifecycle configuration.
2. Apply migration0005 before deploying the changed account-deletion code: that code now queries UploadSession even while uploads are disabled. Applying it after deployment can interrupt account cleanup. Earlier migrations are unchanged.
3. Configure non-secret R2 account ID and the exact MEDIA bucket name as R2_ACCOUNT_ID/R2_UPLOAD_BUCKET. Add bucket-restricted R2_UPLOAD_ACCESS_KEY_ID/R2_UPLOAD_SECRET_ACCESS_KEY only as encrypted Worker secrets; never in source or chat. Separate preview/production credentials.
4. Merge a narrow browser CORS rule allowing only the corresponding configured app origin, PUT, Content-Type, exposed ETag and a bounded preflight cache. Preserve unrelated rules; no wildcard origins, public bucket or raw media proxy. Keep incomplete-upload expiry enabled. R2 signing and Worker binding must refer to the same bucket/jurisdiction.
5. Deploy with uploads still disabled. Run preview-only bounded synthetic initialization/direct-part/abort checks after explicit external-test scope; no owner video needed. Confirm migration health, signer origin/bucket, CORS/ETag, signature expiry, and repeated abort cleanup. Do not complete a video or start processing in this check.
6. Enable uploads only after that proof and before the actual browser uploader is exposed. A production rollout remains separate; no credentials, remote migrations, CORS changes, live storage operations or deployment are authorized by this local review receipt.

## Sources consulted

Retrieved Cloudflare's current Workers best practices, [R2 presigned URL guidance](https://developers.cloudflare.com/r2/api/s3/presigned-urls/), [Workers multipart API](https://developers.cloudflare.com/r2/api/workers/workers-multipart-usage/), [R2 binding reference](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/), [S3 compatibility](https://developers.cloudflare.com/r2/api/s3/api/) and [CORS guidance](https://developers.cloudflare.com/r2/buckets/cors/). In particular the binding cannot generate presigned URLs, so an S3 signer is required; browser use also requires bucket CORS. Existing auth/database capability patterns were retained.


## Completed preview activation

Owner approved the bounded migration/signing/preview deploy/32-byte trial and its logged recovery steps. Preview migration0005 applied; existing exact-origin CORS and7-day multipart abort rule preserved. One dedicated Object Read & Write signing credential restricted to clipverti-media-preview expires2027-03-12; the two fields are encrypted preview Worker secrets. Production upload configuration remains disabled and its database migration is not applied.

A temporary nonce-gated preview helper created exactly one fixed disposable session without exporting AUTH_SECRET or sending email. Seven helper checks passed using installed Vitest after an approved test-runner correction. Initial Python HTTP setup was rejected403; read-only SQL proved zero fixture rows, and browser GET health200/helper405 isolated the rejection to the Python request path. The exact edge rule remains unknown. The owner approved one browser setup retry and the original unused upload trial.

Browser recovery succeeded: setup200, authenticated upload initiation200, one exact32-byte synthetic R2 PUT200, ETag readable through CORS and900-second URL expiry. No completed object, actual video, consent, processing job or credit debit. Cleanup200 aborted the multipart handle and removed the disposable identity/session/staging/user-rate keys. Independent read-only SQL reports zero fixture users/sessions/uploads/projects/ledger/jobs; bucket reports0objects/0B. The normal entrypoint was redeployed and temporary UPLOAD_PROOF_TOKEN removed. Final browser checks: health200, helper404HTML, GET uploads405. Signing/auth/email secrets remain.

Final preview version953a0a58-079f-4459-9fae-37834cb97429. Production deploymentca37186f-6ad7-4792-938b-6eaa5631cf57/version782ee49f-2a94-473c-adfc-688dc43e8750 exactly matches its before snapshot. No production mutation, Git push, API/model processing or second upload trial occurred. Actual R2 billing is unverified; the authorized total ceiling was$0.01. This proves upload initiation/direct-part authorization/CORS, not large-file resumability or finished-video validation.

Revoked fixture nonce/session files were removed. A non-secret helper source snapshot remains for audit; to reproduce the seven local helper checks after a fresh checkout, restore that snapshot to .cache/task-3.2-activation/proof-helper.ts before using the dedicated runner. Do not recreate/deploy the helper or run another hosted trial without a fresh approved scope.
