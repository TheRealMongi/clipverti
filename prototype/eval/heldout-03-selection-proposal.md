# HELDOUT-03 independent clip-selection trial — prepared, not authorised

Task 1.5/1.9 follow-up under PRD Req 19–20. Verified full Pheello PJ Makosholo source, reviewed transcript and complete local analysis are ready. Five editor picks, reasons, ranking and unseen-suggestions confirmation were frozen before app selection. These remain excluded from model prompts. Quality gate remains ITERATE.

## Exact proposed action

Send twenty overlapping transcript sections and compact analysis summaries to Groq openai/gpt-oss-120b, using the existing free tier only. Request three 20–90-second candidates per section. Use existing sentence/word-boundary checks, the pre-collection measured-frame-room preference, mandatory native source-frame checks and full-passage ranking into ten moments. Ranking receives up to twenty seconds of following context under the frozen protocol; outside context cannot supply a missing payoff or retime candidates. Reframing later retains the pre-collection 1.5-second minimum crop-run setting and safety fallbacks.

No audio/video upload, paid usage, upgrade, credit purchase, provider switch or fallback is included. Groq's free-tier availability and quota are not guaranteed. Stop/defer at quota; do not infer reset times. Unknown submissions, transport failures and exhausted limits require inspection before further execution. The existing single malformed-output correction counts toward both limits.

Proposed maximum: 32 total provider attempts and $1.50 in published-rate reference accounting, whichever is exhausted first. This is an accounting safeguard, not permission for paid charges or an account-level billing cap. Twenty generation requests leave at most twelve attempts for malformed-response corrections and ranking; actual ranking needs depend on surviving full passages. Stop if insufficient capacity, never truncate speech or relax quality guards. Fewer than ten valid outputs is an incomplete trial, not a passing Keep rate.

## Reference rates and scope evidence

Official [Groq model documentation](https://console.groq.com/docs/model/openai/gpt-oss-120b), checked 2026-12-04: $0.33/million input tokens, $0.71/million output tokens and 131,072 context tokens. Existing conservative reservation uses full context plus 2,048 output tokens: $0.04470784 per attempt, $1.43065088 for 32. Actual account billing is unknown; free-tier-only authority remains distinct from reference tariff accounting.

Manifest: iteration-03/heldout-03/selection-scope/manifest.json, SHA a514480751aeae3ea36bc2ce8a7010012d64f48afb53b7f591f0164af21d0a21. Preparation binds source, reviewed transcript, analysis, protocol, frozen picks, native source manifest and exact implementations. Each complete generation body is saved and fingerprinted. All 9,580 source words are covered; twenty overlapping windows, maximum 4,684 input tokens against 4,800 guard. Saved request bodies independently match canonical reconstruction and manifest hashes.

Native adapter construction verified the actual source hash, permission context, model/runtime and input bindings; it has not probed frames or rendered clips. Offline verification confirms only twenty request.json files exist in provider execution folders: no submission intent, budget reservation, response or approval. Evidence: selection-scope/verification.json. Preparation uses existing production helpers without changing their code. No inference submitted.

## Evaluation

Review all ten unchanged finished originals with the owner; primary target 60% Keep. Keep owner amendments separate. Compare against frozen picks using maximum one-to-one interval IoU >= 0.5 as a secondary measure. Preserve full attrition and all earlier benchmark/development cohorts. One source alone cannot establish a global go decision.

Await exact-manifest owner approval before any Groq request. Original Deepgram costs/reservations remain separate; this proposal cannot reset or spend those allowances.

## Execution checkpoint — owner approved free-tier trial

Owner replied “approved”. Detached exact-manifest approval and free-only policy saved in selection-scope. Session 12648 saved section 1, then stopped on a local pre-submission pacing deferral; session 9808 reused section 1, saved section 2, then stopped on the same expected pacing guard before section 3. These are local timers, not provider-confirmed quota resets or failed submitted requests. No replayed provider submission or fallback occurred.

The local runner now waits for future local pacing timestamps instead of exiting and recomputing preparation for each deferral. This changes only evaluation scheduling, not any manifest-bound implementation or limit. Prior runner archived in run-selection-before-local-wait.snapshot. Transport errors and uncertain submissions still stop. Session 54238 is the continuation handle; inspect its live/terminal state before resuming. At launch two saved section responses are reusable. No final selection or editorial result is established yet; inspect completion.json and actual saved receipts for completion.
