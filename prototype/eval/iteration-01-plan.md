# Selection iteration 01 — preparation scope

The owner approved the Task 1.13 **iterate** decision on 2026-11-23. The original Task 1.0 evidence checklist is complete; no written go exists. This follow-on prototype work does not start Tasks 4–6 or submit an external request.

## Proposed development pilot

Use **ADDED-10**, the previously permitted lecture, for one full-source `context-v2` development run. Its frozen original result is 3/10 Keep. It is exposed development material, not a new blind benchmark. The prepared profile emphasises complete tutorial subpoints, supported hooks and natural context, with full candidate speech during ranking.

An offline inventory verifies eleven prepared section requests against their body checksums, profile, input identity, model and 2,048-token output caps. There are zero saved responses or submission intents in this prepared source directory. See `iteration-01-preparation.json`. Do not submit the historical nineteen semantic requests as a substitute: they assess exposed owner-revision passages and do not generate a new ten-pick selection.

## Work required before proposing live submission

1. Repair complete-word context-window preparation within the opt-in `context-v2` profile, preserving the frozen baseline behavior. Six prepared lecture window ends currently intersect timed words: sections 3, 4, 6, 7, 8 and 9. Audit starts too. Context may expand only to include already-intersecting words; no source words may be dropped, timestamps invented or clip-duration guard relaxed. Regenerate new immutable plan/request identities instead of overwriting the old preparation.
2. Verify full source coverage, account token bounds and request/source/model identities offline. Add tests for intersecting/overlapping speech, unchanged baseline planning and the revised profile. Prepared input is not a completed selection or quality score.
3. Prepare and test a pilot call/cost reservation wrapper before requesting live approval. Use Groq's pinned model only, disable automatic provider fallback, count every submitted attempt including errors/repairs and unknown outcomes, and save exclusive intent/receipt state. No automatic retry beyond the existing one-malformed-response repair; stop on errors or exhausted allowance.
4. Present the exact prepared section requests plus deterministic bounds for adaptive ranking, whose bodies depend on returned proposals. Proposed limit: **32 total provider calls**, including all sections, ranking and repair attempts, and **$0.75 reference-tariff usage ceiling**, pending owner approval. At the saved model tariff, reserving the entire 131,072-token model input capacity and 2,048 output tokens per attempt costs $0.0208896; 32 attempts reserve $0.6684672. This deliberately avoids treating the local tokenizer estimate as the exact billed input. Reverify official model rates/limits before any live request; retain the distinction between a local reservation limit and a provider account-level spend control. Tighten the limit rather than sending an unreserved call if provider metering cannot support the bound.

The planned ceiling includes no video/audio upload, new transcription, semantic-judge batch or hosted rendering. Those require separately concrete scope if needed. The pilot does not buy credits or change account billing settings. Neither this plan nor the gate approval authorises the proposed calls or ceiling.

## Pilot evaluation

Produce ten new ranked 20–90-second candidates in a separate versioned folder. Keep the old 3/10 source result and global 33/90 benchmark intact. Run unchanged source/word/shot/frame/schema checks and show actual post-snap content. Record missing/flagged candidates rather than dropping them. Any later finished-media review requires concrete rendering scope; local/native verification does not mean the owner has issued a Keep verdict.

Compare the pilot with the frozen lecture baseline as an exposed regression result. Six of ten independent automatic Keeps would reach the proposed 60% development threshold, but this single exposed lecture cannot authorise go, establish performance across genres or replace a pre-registered held-out review. Preserve every response and cost even if the pilot fails. No owner amendment can become an automatic Keep.

## Current status

Completion update (2026-11-23): the owner approved live execution and two specific transport recoveries. The pilot finished with ten proposals, eleven validated sections and two ranking merges. Fifteen cumulative attempts reserve $0.313344 within the original 32/$0.75 limits; two older outcomes remain unknown and included. See [completed results](iteration-01-results.md). The offline-preparation status below is historical. Finished cuts, an editorial score and a go decision remain outstanding.

Complete-word opt-in windows, the before-submit reservation hook, durable budget ledger and detached manifest-bound approval check are implemented. Owner approved the offline index correction/retry. The final real-source preparation exited 0 using validated run-config indexes and binding the config/index hashes; a missing manifest parent directory was corrected within that local preparation. Strict TypeScript and forty-four relevant tests pass. The saved manifest/audit verify eleven requests, 4,777 timed words fully covered, no intersected word boundaries, at least 90 seconds overlap, maximum 3,409 input tokens and zero response/submission-intent files. See `iteration-01-live-proposal.md` for the exact executable pilot. Provider calls and the proposed $0.75 live allowance remain unapproved; no new quality score or production optimisation is claimed.
