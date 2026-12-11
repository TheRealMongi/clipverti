# HELDOUT-02 analysis recovery proposal

Status: **owner approved “duration fix and local retry approved”; correction and full-source recovery completed and verified**. No additional upload or API request occurred.

The original local analysis session 54447 exited 1 after saving 42 complete one-minute checkpoints (0–2,520 seconds). Its final error is `Decoded checkpoint does not cover its source window.` No complete analysis artifact was published. All 42 checkpoint request identities, payload hashes and contiguous intervals were independently verified; their exact file hashes are in `iteration-03/heldout-02/analysis-recovery/failure-7f144b96ce2da80648c7ef43641461f54f062ea4c1ec03cbb425ff595ae1936a.json`.

Cause: the source's video ends at 2,528.109 seconds, recorded as `DURATION-eng`, while audio/source duration is 2,529.088 seconds. Version 4 recognises stream duration or exact `DURATION` only, so it incorrectly requires face samples through the longer audio tail. The full source and transcript duration must remain 2,529.088 seconds; the fix must preserve the distinction between video coverage and source coverage.

## Proposed correction

The concrete unapplied patch is `iteration-03/heldout-02/analysis-recovery/proposed-duration-fix.patch`, with proposed complete worker bytes and before/after hashes beside it. It extracts endpoint parsing into a helper that recognises `DURATION` and language-suffixed variants, validates timestamp format, rejects conflicting duration tags and retains source-duration bounds. It does not relax sample-coverage checks, fabricate frames, trim the source/transcript, change detection settings or alter media-pass payload construction. The exact original worker bytes are archived beside the patch.

After approval:

1. Apply only the prepared endpoint correction. Add regression tests for `DURATION-eng`, ordinary `DURATION`, numeric duration/start offsets, absent tags, invalid/conflicting tags and the real 0.979-second audio tail. Run Python and TypeScript analysis/transcript checks.
2. Prepare a new request bound to the corrected worker hash, leaving the old request and all checkpoint bytes unchanged. Record the original implementation archive and exact diff so old evidence is not claimed to match the new worker.
3. Explicitly migrate only the 42 verified nonterminal payloads into a separate checkpoint namespace. Verify every source/model/config/transcript field is unchanged except the worker checksum, and prove every reused interval ends before both old and corrected video endpoints. Revalidate hashes, cadence, bounds, counts and contiguous coverage; record old/new references and copied payload identities in a migration receipt. Abort on any mismatch. This is a reviewed migration, not an ordinary cache hit under a different implementation.
4. Decode the remaining 9.088 source seconds locally with the same two-thread, low-priority worker, then validate complete analysis, actual video coverage, source duration, artifact identities and unchanged blind picks. Keep original and recovery metrics/provenance separate; do not misreport the short retry as the full analysis cost.

## Approved execution checkpoint

Applied worker SHA-256 `e8b068f72b51d35659d0d9ff0659e8d552fd2e9d236c5ccd5a0eb76d90fef8e2` matches the prepared full bytes exactly. Seven Python tests, ten TypeScript transcript/analysis tests and strict TypeScript checking pass. The new tests cover real language-suffixed duration metadata, audio tails, offsets, missing tags, invalid values and conflicting tags.

Explicitly migrated 42 validated checkpoint payloads into request namespace `b8fdb027869bd530bc1ba495a0474d75affcb4950c735467af14758c1f7489e1`. The worker's nested `media_pass` AST is identical to its archived original. Only `config.workerSha256` changed in the request; source, transcript, detector model/settings and sampling remain identical. Every original file hash, request/payload hash, contiguous interval, 120-sample cadence, face bounds/confidence, cut bounds and finite metrics was checked before copying. All reused windows end at or before 2,520 seconds, before both video endpoints. Original files remain unchanged. `prototype/outputs/heldout-analysis/HELDOUT-02/recovery/migration.json` records every old/new reference and historical timing.

Historical checkpoints contain 1,049.199598 seconds of media-pass work and 2,227.045085 CPU seconds. These remain historical measurements, not work performed again by the short retry; original startup/final failed-window overhead is not fully measured by those checkpoint totals.

Recovery launched in session `24158`, first verifying the full original source, then reusing the approved checkpoints and decoding the remaining tail. At this checkpoint no complete recovered analysis is claimed. Verify the actual session and `recovery/completion.json` before further action. No new API spending is needed. This approval does not authorise later Groq calls, uploads, clip selection or a gate decision.

## Verified completion

Session 24158 exited 0. Full result SHA-256 `bdd2055bb74ddd385b60a4ddddad9089940000eb00095b3275b36d19c17eca10`: 861 shot intervals, 320 silence intervals, 5,056 face samples (4,325 with faces). Source duration remains 2,529.088 seconds; video coverage correctly ends at 2,528.109 seconds. The tail media pass took 3.432290 seconds. Runtime reports exactly 42 reused checkpoints.

Independently validated the full strict analysis schema/request identity, source bytes after recovery, worker/model/request provenance, every original and migrated checkpoint file hash, exact historical sample preservation, final-tail bounds, shared transcript identity and unchanged frozen blind picks. [Verification receipt](../outputs/heldout-analysis/HELDOUT-02/recovery/verification.json) SHA-256: `6c7d2ea44972e5a8f740188d353d45d622463a0137145f2a147d162f21b89097`. No original failure, request or checkpoint was overwritten.

[Separate local cost evidence](../costs/iteration-03-local-analysis.json) distinguishes 42 historical windows, the tail and recovery overhead. The result's 1,063.672786 elapsed seconds and 2,241.887967 CPU seconds include copied historical media-pass work; they are not short-retry wall time or a complete original-plus-failure job measurement. No hosted cost is inferred.

Files changed: `stages/analyze.py` (exact endpoint-only fix), `stages/analyze_test.py` (regressions), this report, `heldout-02-analysis.md`, `README.md`, and `tasks/living_log.md`. New private data artifacts are the recovery approval, request, migration, completion, verification, final analysis, migrated checkpoints and local cost evidence. The implementation is real, validated and error-handled; the TypeScript boundary remains strict, and all 17 affected Python/TypeScript tests pass. PRD Req 16–18 stage ordering, full transcript duration and analysis coverage are preserved. No UI change, clip-selection score, numbered task checkbox or go decision is claimed.
