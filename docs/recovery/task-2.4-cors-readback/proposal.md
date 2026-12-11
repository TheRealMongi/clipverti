# Task 2.4 CORS verification recovery

Both private buckets were created and CORS set successfully. Verified r2.dev disabled and no custom domains for both. Read-back failed locally because Wrangler 4.171.1 has `cors list`, not `cors get`; no remote read-back request was sent by those invalid invocations. No resource rollback or configuration change is needed.

Proposed recovery: run `pnpm exec wrangler r2 bucket cors list clipverti-media-preview` and the equivalent for clipverti-media-production, with the approved destination account pinned. Compare returned rules with apps/web/infra/r2/cors.preview.json and cors.production.json. Run local configuration lint/format validation, save evidence, and present completion review if all pass. No upload, token creation, public access, plan change or Worker deployment.

Under dev-prompt.md Error Recovery, wait for owner input before this corrected verification. Task 2.4 is not marked complete.
