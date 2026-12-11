# Sentence-aware pipeline — offline orchestration

This follow-on prototype cycle integrates the tested sentence-aware helpers under PRD Requirements 19–20 and the approved Task 1.13 iterate decision. No heavy-build work or changed live request was started.

`stages/selection-sentence-pipeline.ts` now runs overlapping sentence-aware sections, context-preserving snapping, native-frame validation/exclusion, overlap checks after quantization, and token-bounded full-passage ranking in that order. It retains every section proposal and explicit failure. If fewer than ten candidates survive, it returns `insufficient_candidates` without padding or ranking. Exactly ten survivors require no ranking request just to reorder them. Final clips retain their original candidate key and exact native schedule.

The orchestration uses injected request and native-frame interfaces. There is deliberately no default provider transport. The request executor contract must supply provider receipts, the existing one-malformed-output repair, unknown-outcome handling and an actual per-attempt monetary guard. The orchestration's executor-call bound is **not** a provider-attempt or billing limit: an executor may have a separately counted malformed-response repair. Native I/O must probe a verified source and preserve its evidence. Those live adapters are the remaining integration work; this module is not represented as a ready-to-run paid trial.

## Verification

Strict TypeScript passes. **86 tests pass** across the new pipeline, sentence helpers, existing selection and snapping; nine are new pipeline tests. They exercise the full orchestration with explicitly synthetic model/native responses, complete proposal accounting, short pools, the ten-survivor ranking bypass, source-window limits, unchanged ranking candidates, full-passage token adaptation, missing native outcomes and stopping after an uncertain executor error. Simulated frame schedules are test fixtures, not measured media evidence.

Files added:

- `stages/selection-sentence-pipeline.ts`
- `stages/selection-sentence-pipeline.fixture.ts`
- `stages/selection-sentence-pipeline.test.ts`

[Verification evidence](iteration-03/offline-verification-97a9c3a3cb66e991eb703e5207efb3c160268c80ed16a26ceaf9597240f56cc8.json) binds these files and confirms that all prior preparation implementation hashes remain unchanged. No original prompt, selection implementation, scored result, rendered media or cost ledger was modified. No API request, source upload or new quality score occurred.

## Independent test inputs

Current corpus inspection found nine duration-eligible sources, all already exposed during prior development/review. The only other manifest source exceeds the unchanged ninety-minute limit. Read-only inspection of the previously authorised source directory found the same ten files and no additional unused candidate. An unused permitted 30–90-minute local video path has been requested for the first independent check.

One new-source pilot will not by itself establish cross-source generalisation or replace the required broader independent gate evidence. Before live work, freeze source identities/permission, implementation, reviewer exposure, five blind editor picks per source, all automatic candidate outcomes, evaluation rules and explicit provider call/cost limits. The existing 9/10 post hoc survivor review and original 33/90 benchmark remain separate. Any paid execution still needs its own concrete authority; the old trial allowance is not reused.
