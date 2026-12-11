# HELDOUT-03 — one curl retry prepared, awaiting approval

Local recovery validation passed: TypeScript and 19 tests across four files. This proposal does not authorise execution.

Prepared scope: `iteration-03/heldout-03/transcription-scope/curl-retry/scope-ref.json`, SHA `0f6c3f4b769685fd1209f490b1e8558da84339987e77d2b612ae21c784f34296`. Scope binds the tested curl implementation and the same 19,253,350-byte audio, source, options, sample count and reference tariff as the original attempt. No source video or blind picks go to Deepgram. Original failed execution and exclusive reservation remain intact. New execution directory and approval have not been created.

Proposed authority: one additional audio upload to Deepgram via curl, no automatic retries, using up to $0.50 more of existing credits, without purchase or upgrade. The first attempt's actual billing remains unknown, so retain its $0.50 reservation: combined reserved exposure would be $1.00. Reference for the new attempt is $0.372395512 using the retained published-rate evidence; this is not an invoice or a provider-enforced billing cap. Curl flags and local attempt limits cannot guarantee provider billing.

Verified preparation makes no external requests. Successful synthetic tests do not prove that a real upload will succeed. On failure, preserve the new attempt and stop for recovery input; do not clear either claim. Machine-readable proposal: `iteration-03/heldout-03/transcription-scope/curl-retry/retry-proposal.json`. Quality gate remains ITERATE.

## Owner approval and successful execution

Owner replied “approved” to the additional $0.50 / combined $1 reserved exposure proposal. Detached scope-bound approval and combined-budget record are retained under curl-retry. Session 26006 exited 0. Curl receipt confirms HTTP 200, exit 0, all 19,253,350 bytes uploaded, elapsed 110.421619366 seconds; request ID 01a241a6-24b6-734d-b6ae-0ea8b3b06121. Saved raw response SHA 29182dcc8e58bc11e1e9b3020da6994973564dab367a4191e7fe0f32f0c54269 verified against receipt. Exactly one additional audio upload; no automatic retry.

Normalized result: 54.7640458333 audio minutes, 9,579 words, four out-of-order timing flags, zero unassigned speakers. Status needs_review. Three local listening excerpts (the last contains two flags) and an evidence-bound manifest are under prototype/outputs/reviews/HELDOUT-03/transcript-timing/. Raw and normalized responses remain unchanged. No app suggestions generated; blind picks remain separate.

Actual billing and provider processing time remain unknown, not zero. Cost evidence: prototype/costs/iteration-03-heldout-03-curl-transcription.json. The first uncertain reservation remains retained. Next: review the four timing flags, then prepare downstream analysis/selection scope; ITERATE remains in force.
