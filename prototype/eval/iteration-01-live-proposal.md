# Selection iteration 01 — executable pilot for owner approval

Latest status (2026-11-23): **pilot completed after two expressly approved transport recoveries**. Ten proposals, eleven sections and two ranking merges are saved, using fifteen cumulative attempts and $0.313344 of conservative reservations within the original 32/$0.75 limits. Actual billing remains unverified. See [completed results](iteration-01-results.md). The original proposal and interruption checkpoint below are retained as historical scope/evidence.

Status: **owner approved live execution on 2026-11-23; stopped during call 7**. Sections 1–6 validated on their first response. The seventh submission has an intent but no saved response, so its outcome/charge remain unknown. The runner stopped without replaying it. Seven reservations total $0.1462272 and remain held under the original combined 32-attempt/$0.75 authority. See `iteration-01/interrupted-checkpoint.json` and `iteration-01-transport-recovery.md`; explicit recovery input is needed before replaying the uncertain call. This is not completed selection, an editorial score or a go decision. The original proposal below is retained as the reviewed scope.

## Concrete scope

- Source: existing permitted ADDED-10 lecture, 2,321.07 seconds, 4,777 reviewed words; exposed development material with a frozen original 3/10 Keep result.
- Data sent: saved transcript text and shot/silence/face-bin analysis summaries to Groq, using `openai/gpt-oss-120b`.
- Goal: generate ten new ranked 20–90-second proposals using complete context windows and full-passage ranking. Results go to an isolated iteration folder, preserving the original source result and global 33/90 benchmark.
- Eleven initial section requests are prepared and hash-bound. Ranking request bodies depend on section results; all ranking and allowed malformed-output repair attempts count against the same overall limit.
- Limit: **32 total submitted attempts**, including errors and unknown outcomes; **$0.75 API-usage ceiling at the verified reference tariff**. No credit purchase or change to billing settings is included.

Groq's [official model page](https://console.groq.com/docs/model/openai/gpt-oss-120b), checked 2026-11-23, confirms the saved $0.15/million input and $0.60/million output rates and 131,072-token context. Every submission reserves the entire model input capacity plus its enforced 2,048-token output cap: **$0.0208896 per attempt**. At 32 attempts the conservative reserve is **$0.6684672**, below $0.75. This is deliberately more conservative than pricing the local token estimate. It is a local usage reservation bound at those rates, not a provider account-level billing control or a forecast of actual charges.

## Executable controls

`selection-iteration-pilot.ts --run` requires a separate owner-approval record bound to the exact manifest hash, Groq, the 32-call limit and $0.75 ceiling. None exists yet. Preparation cannot generate that authority itself. All model/output settings, source inputs, indexes, permission evidence, configuration, implementation files, tokenizer, tariff and prepared section bodies are checksum-bound.

The pilot retains normal account pacing, the existing single malformed-response repair, schema/source/word/shot/frame checks and uncertain-outcome protections. Automatic provider fallback is disabled. Its before-submit hook reserves the worst-case charge before the framework writes a submission intent or calls the transport. A durable ledger blocks duplicate request replays, exhausted allowance, changed identity/tariff and competing invocations; cached results consume no new call. Reservations are not automatically refunded after an error or unknown outcome. Quota/HTTP/transport failures must be inspected under the development prompt's recovery workflow, not hidden by a provider switch or unbounded retry.

This scope generates proposals, not finished video exports, an independent editorial Keep score or a go decision. Any further rendering/evaluation scope must remain explicit. The prepared historical semantic-judge requests are not included.

## Exact reviewed artifacts

- Manifest: `prototype/eval/iteration-01/manifest-e0c79d4ebdb3d496bba7b038c768101e99b29a5957225ac4b26802916867aad6.json`.
- Manifest file SHA-256 for detached approval: `bf1f6285d8cfe2788a38cbebb26095da2e154fb60cd0b53d7a7e44443053dc13`.
- Offline audit: `prototype/eval/iteration-01/offline-verification.json`.
- Runner/guards: `prototype/eval/selection-iteration-pilot.ts`, `selection-pilot-budget.ts`; submission hook in `prototype/stages/selection-request.ts`.

The real-source audit verifies eleven prepared requests, 4,777 timed words fully covered, zero intersected word boundaries, minimum 90-second overlap, maximum 3,409 input tokens against the 4,800 section budget, matching current pipeline/index/source hashes, and zero saved responses or submission intents. Strict TypeScript checking and forty-four relevant tests pass.

## Recovery completed before this proposal

The stale transcript-index path was replaced with validated index paths from the existing run configuration, which is now itself manifest-bound. Owner-selection overrides are not consumed by this model-only pilot. A missing manifest output directory was also created as part of the approved local preparation. The retry completed exit 0. Existing transcript, analysis, media and original review artifacts remain unchanged.

**Requested next authority:** run this one lecture's bounded Groq proposal-generation pilot under the limits above. Approval of offline recovery alone does not grant this authority.
