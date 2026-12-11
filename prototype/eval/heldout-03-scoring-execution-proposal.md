# Pheello review set — five-request scoring recovery ready for approval

The customer deliverable is ten finished vertical clips for owner review, followed by an explicit quality/cost go / iterate / stop recommendation. This recovery scores existing candidates; it does not repeat transcription, analysis, generation or native frame scans.

Exact manifest: iteration-03/heldout-03/selection-scope/ranking-recovery/scoring/execution-manifest.json. SHA 6397f23542cda6d0814faef2d088ecc27e15161c7f812cb28c672f8e51a578a4. The manifest binds the five complete request bodies, all 34 saved native candidates, reviewed transcript, analysis, frozen protocol, original evidence, parent reservations, validated code and runner.

Proposed external authority: five fixed text-only requests to Groq openai/gpt-oss-120b on the existing free tier. No paid usage, upgrades, purchases, audio/video uploads, fallback provider or automatic provider retries. Local pacing deferrals wait before submission. Uncertain, HTTP-error or invalid responses retain their evidence and stop. Each batch has at most one submission; a changed request would need new exact authority.

The original 22 attempts remain counted. Successful completion adds at most five: 27 cumulative, below the original 32-attempt limit. Published-rate worst-case reservations are $0.22353920 additional / $1.20711168 combined, below the existing $1.50 reference allowance. This is reference accounting, not paid-usage permission or actual billing. No allowance is reset. Existing unknown Deepgram billing remains separate.

Five bodies cover 8/8/8/8/2 candidates, maximum 4,784 input tokens under the unchanged 4,800 guard. Full speech, exact hooks/bounds and twenty-second diagnostic following context preserved; blind editor choices never appear in prompts. Strict scores use the frozen common rubric, deterministic tie breaks, completeness/honesty floors and overlap exclusion. Cross-batch calibration is a limitation. Fewer than ten suitable candidates is reported as insufficient, never padded.

Validation: exact approved type-only correction applied; strict TypeScript session 18565 exits 0; serial session 40084 passes all 38 tests in six files. Actual offline executor construction validates all bindings and all five token counts without authority or submission. Tests cover absent/stale approval, verified response reuse without credentials, uncertainty, failed/invalid HTTP evidence, local pacing with no attempt reservation, changed evidence and concurrent duplicate prevention. Existing replay/full-content/budget tests remain included.

Preflight evidence: scoring/execution-preflight.json. No real scoring response, scoring execution claim or detached execution approval exists. Runner: eval/iteration-03/heldout-03/run-scoring.mjs. It locally merges real scores only after every fixed batch succeeds and retains original stopped-trial provenance. Subsequent local reframing/rendering still require actual finished-media verification and owner Keep/Remove review; no quality score or GO follows from scoring alone.

Cycle exit and next work are fixed in working-plan.md: finish this Pheello review set, evaluate accumulated evidence and propose a decision. No automatic extra retest. Owner has separately authorised Tasks 2–3 alongside quality validation; Tasks 4–6 remain gated until an approved GO.
