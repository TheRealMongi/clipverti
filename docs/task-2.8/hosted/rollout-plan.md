# Task2.8 rollout and hosted destructive-test proposal

Local evidence:125 workspace tests, strict types/lint/format, final Workers build78527, six functional/visual browser variants plus320x568 both themes, real local Worker/D1/R2 scheduled fixture12 checks and object readback (A3 removed/B1 unchanged). Owner approved retention and design; no live changes yet.

Preview preparation (no actual account deletion): apply additive0004_account_deletion.sql to existing clipverti-preview; enable ACCOUNT_DELETION_ENABLED for preview only; deploy validated custom-worker build with existing private DB/R2/auth bindings. Cron every10minutes runs only server-recorded deletion jobs. New table starts empty; no operator deletion request will be sent before specific approval. No secret values exported or replaced. Run unauthenticated/read-only preflight including rejected DELETEs which cannot create a job. Production remains on prior verified deployment.

Proposed hosted destructive check requires separate owner approval:
- Use only Clipverti PREVIEW account sandiledlmn@gmail.com, at clipverti-web-preview.sandiledlmn.workers.dev, in Cloudflare account7f5b0b8b0b9a6b6ff21ca2ef97a34476.
- Sign in through the normal Google flow. Confirm the expected preview owner, database and bucket before acting. Inspect existing project/clip/confirmation counts. Stop and report if existing non-test project records are present; do not silently delete unexpected material.
- Add one uniquely named synthetic project/clip and confirmation marked task-2.8-synthetic-fixture-v1 plus three tiny text fixture objects (<1KiB total) in its canonical owner namespace, including one orphan. Add one separately tagged control object outside this owner's prefix. No real source video uploaded.
- Submit the approved typed-DELETE UI for that preview account, thereby deleting the preview account and ALL media under its owner prefix. This is deletion of a Clipverti app account, not the Google or Cloudflare account. Production account and local source videos remain untouched.
- Verify owner rows/session/Google identity gone, rights confirmation preserved exactly, A prefix empty and control object intact, success status truthful and logout complete. Remove only the separately created control fixture afterward. Retained synthetic confirmation stays under the approved archive policy.
- If any step fails, stop under dev-prompt recovery; no blind destructive retry or broadened target.

After a passing approved preview check, complete original Task2.8 rollout: apply same migration to production, enable deletion, deploy same build/cron, run non-destructive production preflight/sign-in/settings smoke check. Do not delete any production account. Keep no new email or paid-provider authority. Present final task review before checkbox approval.
