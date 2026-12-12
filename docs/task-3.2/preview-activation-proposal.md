# Preview upload activation — prepared, not executed

Owner-approved local3.2 implementation is complete. Wrangler4.171.1 can reach the correct account using existing local OAuth. Read-only proof: wrangler-preview-inspection.json. This proposal grants no production rollout, user-video upload, processing/model call or paid plan change.

Target account:7f5b0b8b0b9a6b6ff21ca2ef97a34476, sandiledlmn@gmail.com.
Target Worker:clipverti-web-preview.
Target D1:clipverti-preview,17e14799-e3b5-403e-a0c8-764beeb4a8b6.
Target private bucket:clipverti-media-preview (empty at inspection).

1. Recheck pending migrations, then apply only0005_uploads.sql to preview using the existing Wrangler migration mechanism. This adds a staging table/index, without changing existing rows, and must precede deployment of the changed deletion code. Stop if pending migration scope differs.
2. Create or configure one dedicated R2 signing credential restricted to Object Read & Write on clipverti-media-preview only, with a90-day expiry. No account-wide token/admin permission or production bucket access. Wrangler OAuth remains local and is not read/exported as a substitute. Store credential values privately and as encrypted preview Worker secrets only; no keys in chat, logs, source or receipts. If token creation needs dashboard access unavailable to automation, request the required manual creation/private entry step instead of broadening permission.
3. Set non-secret preview account/bucket vars to match the existing MEDIA binding. Production upload flag staysfalse. The existing CORS already allows exact preview origin/PUT/Content-Type/ETag and incomplete-upload abort7days is enabled: preserve both unchanged.
4. Build/deploy preview only after migration and credentials are ready. Enable uploads on preview for the bounded check; the customer uploader is not exposed by this task. No Git push that might trigger CI before migration is ready. No production deploy.
5. Perform one synthetic non-video multipart trial of at most32bytes, with a disposable preview test identity/session (no login email). Verify authenticated initiation, returned part/bucket/expiry, direct browser PUT and ETag/CORS. Retry storage initialization only according to saved idempotent state; no blind new create. Abort the multipart upload; remove only that test identity/session/staging state and verify cleanup. Do not complete a media object, probe a user video or start a job.
6. Maximum authorized incremental R2 usage charge sought:$0.01 for this bounded synthetic trial; no plan change or purchase. Stop if more requests/storage or expanded scope is needed. Preserve existing customer/auth/email data and leave production unchanged.

Record migration receipt, secret names/scope/expiry (never values), preview version, synthetic test and cleanup evidence. Hosted activation remains pending until proven. If any validation fails, follow dev-prompt Error Recovery with a concrete bounded proposal; no automatic repeated trials.
