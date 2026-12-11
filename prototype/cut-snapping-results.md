# Task 1.6 — cut boundary evidence

Status: **Task 1.6 complete with owner approval on 2026-10-18**. TypeScript checking, all **63 Vitest tests** and a native LOCAL-04 run/replay pass. Following the owner-approved rank-6 replacement, all ten current proposals have validated safe cuts and no unresolved snapping flags. The original nine-safe/one-flagged result remains historical evidence.

## Current owner-reviewed result — 2026-10-18

The owner explicitly requested applying the recommended replacement for rank 6. Its new proposal is **688.491–712.864 seconds (11:28.491–11:52.864, 24.373 seconds)**, with the hook **“How the festival narrowed over 200 submissions to just over 30 films.”** The complete passage passes unchanged through the existing snapping constraints. No timing rule, transcript, source analysis or other proposal was changed.

The other nine proposals and their snapped decisions are byte-for-byte equivalent as JSON values. All ten decisions are now `snapped`, with `qualityStatus: ready` and zero review flags. A local replay reuses the new result unchanged. Original model selection, original flagged output and earlier verification remain intact. The new selection explicitly records its checksum-bound owner amendment; it does not attribute the replacement to Groq. Provider-usage metrics continue to describe the original selection calls.

Current pipeline pointer: `outputs/snapping/current.json`.

- Reviewed selection: `outputs/selection/LOCAL-04-owner-reviewed-d678b2a88b786b5f0997b45ab760878da19f22d320bb3b50205a9bdf627f728e.json`.
- Current snapped result: `outputs/snapping/LOCAL-04-snapping-dc83824121f20969b20af5b5b042410f604fdbe97f466b52dc0a0f3d1aa3b251.json`.
- Verification: `outputs/snapping/verification-owner-reviewed-eb4dfa8cee8e5f4019407c1888ed26b49c42bb25e544707d8a47774105df5b2b.json`.
- Versioned current index: `outputs/snapping/corpus-8d22c6f0a3ad9d880b964a2c5ce4de9e8c70f5f1083306fc13ae5ef8912654b0.json` (one video; `completeCorpus: false`).

The command below replays the current reviewed revision. All remaining eight videos still have section plans rather than live selections. Editorial evaluation and actual rendering remain later work.

## Implementation and rules

`stages/snap-cuts.ts` implements a typed deterministic boundary stage for PRD Requirements 16, 19, 20 and 52. It validates the transcript, analysis and selection artifacts, exact transcript/analysis references, common source identity, source duration, candidate schema and consecutive input ranks. Inputs remain unchanged. Outputs bind their SHA-256 hashes, implementation fingerprint and configuration; matching saved output is recomputed/validated and reused. Corrupt or conflicting evidence is never overwritten. The package command is `snap-cuts`.

Sentence spans are derived separately for each speaker from timed words and terminal punctuation. Abbreviations such as Dr., initials, acronyms, numbered items and ellipses do not by themselves establish completion. A provider segment, a pause or a speaker switch is not treated as proof of a sentence ending. An unfinished trailing sentence cannot supply an end boundary. Every candidate boundary is checked against all words and speaker sentence spans, including overlapping speakers. This is deliberately conservative: incomplete punctuation or an interrupted speaker can leave a proposal needing review rather than allowing a potentially incomplete sentence.

The nearest compatible start/end pair is chosen jointly, keeping duration within **20–90 seconds**, each movement within **30 seconds**, and at least **50% of the proposed time interval**. The latter two values are prototype configuration, not changed PRD length limits. The search considers complete sentence edges and gaps between them, so it may retain silence up to the next word's start. End times are exclusive. Hooks, original ranks and proposed times are preserved for audit; review decisions are retained alongside accepted cuts. If two proposals collapse to identical cuts, the later proposal is flagged rather than duplicated or silently removed.

Shot and speech boundaries do not always coincide. A detected shot inside a safe sentence gap is preferred when within **0.35 seconds** of the nearest safe point. A shot inside speech cannot override word/sentence protection. Otherwise cuts must lie outside a **0.12-second guard** around detected changes; exactly matching the detected change is permitted when speech-safe. Equal-score choices are deterministic. Each accepted boundary records its reason, movement, source sentence word references, nearest-shot distance and the remaining safe interval.

These guards are prototype heuristics. The approved analysis supplies shot-change **points**, not measured fade/dissolve intervals; this stage does not claim to discover their full duration. Sentence evidence also depends on the reviewed transcript's punctuation, timing and speaker labels. A grammatical or detector error can still affect perceived edit quality. Task 1.9 must evaluate real clips; frame quantization and re-encoding belong to Task 1.8 and must respect the recorded safe intervals and shot guards rather than rounding into speech.

## Original saved real-source result (historical)

Source: LOCAL-04, 37.3342 minutes. Accepted cuts preserve all ten original proposal records and their ranks/hooks. **Nine** decisions are `snapped`; **one** is `needs_review`. Rank 6, originally **672.720–757.822 seconds**, has no supported 20–90-second pair under the configured movement/overlap constraints. It has a reason code and its original proposal, but no replacement start/end. The result's overall `qualityStatus` is therefore `needs_review`; downstream processing must not treat that decision as a renderable clip. Review or reselection of this proposal remains visible for the later quality workflow.

Authoritative output: `outputs/snapping/LOCAL-04-snapping-f2d4b45ed18448c3376cc26c94965aa9143b7b56eeb3e9edd28a1d9526ba4676.json`.

Independent receipt: `outputs/snapping/verification.json`. Native replay receipt: `outputs/snapping/LOCAL-04-replay.json`. Checks confirm actual input/output hashes and the current implementation fingerprint, all original proposals unchanged, no accepted cut inside a word or protected sentence, source/duration/movement/overlap bounds, no duplicate accepted intervals, safe use of shot points/guards, and no renderable times on review decisions. A real shot-aligned start was selected at 111.4 seconds without entering the first spoken word.

The native command rerun reports `reused: true` and reproduces the exact saved result SHA-256. Processing is local CPU work; metrics record initial snapping wall/CPU time, zero GPU usage and zero external provider billing. These measurements exclude input parsing/hashing, publication and subsequent replay verification; they are not a full-job cost estimate. No transcription, analysis or LLM inference was repeated.

## Verification and changed files

- Created `stages/snap-cuts.ts` and `stages/snap-cuts.test.ts`.
- Added `snap-cuts` to package.json.
- Created this report; updated README.md and appended the timing decision/evidence to tasks/living_log.md.
- Private output and verification artifacts are ignored by version control.

The twelve new tests cover mid-word proposals, compatible shots, shots inside words, abbreviations/ellipses, overlong and unfinished sentences, overlapping speakers, duration/movement bounds, source edges, deterministic behavior, duplicate results, incomplete/invalid input, file identity, saved reuse and corruption rejection. An overlapping-speech test explicitly checks a complete alternative ending at the following sentence's start, preserving the silence gap without including its first word.

Reproduce the current reviewed revision from the repository root:

```sh
npm --prefix prototype run snap-cuts -- outputs/transcripts/LOCAL-04-9e174dd85719ada284b3f288d62e85cc3093887c08f3574396bf0f2bb1551d56.json outputs/transcripts/LOCAL-04-analysis-05c8ef0e56160e1692f4b983207ee964e70ee48cbd6551782e71002f1adb365a.json outputs/selection/LOCAL-04-owner-reviewed-d678b2a88b786b5f0997b45ab760878da19f22d320bb3b50205a9bdf627f728e.json outputs/snapping
```

No UI or subsequent processing subtask is included. Completion approval is requested for the implemented boundary stage and its explicit review handling, not a claim that all ten proposals have usable cuts or that editorial quality has passed the Task 1.0 gate.

## Owner completion approval — 2026-10-18

The owner explicitly approved Task 1.6 after reviewing the nine safe decisions, one needs_review decision and documented limitations. Marked only Task 1.6 complete. The flagged rank-6 proposal remains unresolved and non-renderable; approval does not supply replacement times or change the timing constraints. Next incomplete subtask: 1.7, face-following reframing and blurred-background fallback.

## Flagged proposal resolved — 2026-10-18

The owner-approved replacement supersedes the rank-6 needs_review decision for current downstream work. Historical paragraphs describing that flag refer to the original selection and output, which remain preserved. Task 1.6 remains approved and complete.
