# Neighboring-context fixture correction proposal

Owner accepted the intermediate clip-4 pacing preview. Acceptance is recorded separately; original review remains eight Keep / two Remove. The next development follow-up adds an opt-in ranking message builder that labels bounded neighboring speech as outside candidate content, preserving the original prompt function and fixed candidate intervals. No provider request has occurred; no complete semantic fix is claimed.

Strict TypeScript passed. Of 36 relevant tests, 34 passed and two failed:

1. New source-word preservation test expects a complete word object but omits the existing `alignment: "aligned"` property that the helper correctly retains.
2. Existing mocked pipeline integration test exceeded its unchanged 5,000ms timeout in the parallel run. The cause is not established; a timeout does not prove a functional regression or a passing test.

Stopped under dev-prompt.md Error Recovery. Prepared an **unapplied fixture-only** correction adding the missing alignment field to that expected object. Exact before/proposed bytes and hashes are in `iteration-03/heldout-02/context-comparison/fixture-recovery/proposal.json`. Production logic, validation and timeout remain unchanged by the proposed correction.

Proposed validation: apply the exact fixture correction, verify its hash, run the three relevant test files serially with one worker, and run strict TypeScript again. Do not relax the timeout or mark the integration test passed without a successful result. If it still fails, stop and diagnose before a different recovery. No new request, upload or spend is needed. Owner input is required before applying the correction or rerunning tests.

## Approved correction applied; serial timeout remains

Owner approved the prepared fixture-only correction and serial rerun. Applied exact proposed SHA `4405facbc58ec9ac0780de42fef3b93d413d4cff05b045dc957d94e027447988`. Session 83575 exited 1: 35/36 tests pass, including the corrected fixture; the same existing full mocked pipeline test still reaches 5,000ms with one worker. No production change, assertion change or timeout change was made. Stopped again; the planned TypeScript rerun has not been performed after this failure. Evidence: `fixture-recovery/serial-result.json`.

Prepared a separate, not-yet-run diagnostic command in `fixture-recovery/timeout-diagnostic-proposal.json`: run only the existing full mocked pipeline test, one worker, with a bounded 30-second test-only timeout. This distinguishes completion beyond five seconds from a longer stall/failure without changing implementation or assertions. It does not establish that the default five-second suite passes. The test runs the complete synthetic pipeline twice and checks saved-response reuse through durable filesystem records; its exact time bottleneck is not yet measured. If it completes, use observed duration to choose a scoped test timeout or optimise fixture I/O; do not claim a production performance fix. If it fails, stop and diagnose with no automatic retry. Owner input required before diagnostic execution.

## Diagnostic passed; all 36 tests pass; snapshot filename recovery pending

Owner approved the focused diagnostic. Session 27791 exited 0: one selected test passes, ten skipped, overall run 5.67 seconds (exact per-test time not reported). Set a scoped 15-second timeout on only this two-pass integration test, retaining every assertion and all production/API limits. Session 74421 then exited 0: all 36 relevant tests across three files pass serially in 18.08 seconds.

Subsequent strict TypeScript session 53210 exited 2 because recovery evidence files `before.test.ts`, `proposed.test.ts` and `provider-test-before-timeout.ts` are being compiled from the evidence directory. Their original relative imports cannot resolve there. This is an agent-created archive filename mistake, not a demonstrated production-module type error. Stopped; overall validation is incomplete.

Prepared `fixture-recovery/snapshot-rename-proposal.json`: rename only those three files to the same names plus `.snapshot`, preserving exact bytes/hashes, then rerun strict TypeScript. No production source, assertions or compiler exclusions change. Keep the successful 36-test result as evidence; no broader test rerun is needed for archive names alone unless new evidence warrants it. Await owner input before applying the prepared rename.

## Snapshot recovery completed; compact-context fixture correction pending

Owner approved snapshot renames. All three bytes/hashes remain unchanged; strict TypeScript session 32055 exits 0. Original recovery is resolved, with the earlier 36-test serial pass retained.

Offline sizing of the 17-candidate context payload finds 162,874 message bytes, exceeding the existing conservative request guard. No request was submitted or limit raised. Archived that representation and prepared a compact speaker-row representation retaining all included neighboring words, source span and speaker sequence separately from unchanged candidate content. This is local preparation only, not provider integration or evidence of improved selection.

New validation session 43853 exits 1: 36/37 tests pass; the new speaker-row test adds SPEAKER_01 to a word without adding the corresponding synthetic speaker turn. The strict transcript validator correctly reports `Word references an undetected speaker.` Stopped. Current compact-format TypeScript validation is pending.

Prepared an unapplied fixture-only correction in `context-comparison/compact-fixture-recovery/proposal.json`, with exact before/proposed snapshots and hashes using non-code suffixes. Add synthetic turns 0–36 SPEAKER_00, 36–37 SPEAKER_01, 37–1800 SPEAKER_00 around the fixture word. No production logic, source identity, validation, timeout or API limit changes. Owner input required before applying and rerunning the 37 tests serially plus TypeScript.

## Compact fixture recovery completed

Owner approved applying the exact prepared correction and rerunning validation. Applied SHA `c53fa1b1ff475de26a3c9d4f368b0bcddb93859cff3acd3a57d1d05e9c7dbdd7`; matching synthetic turns are now present. Serial session 30453 exits 0: all 37 relevant tests across three files pass in 20.88 seconds. Strict TypeScript session 48030 exits 0. Verification and implementation hashes are saved in `context-comparison/compact-fixture-recovery/verification.json`. No production validation, API guard or assertion was weakened, and no provider request occurred.

This closes the fixture recovery. The context helper remains opt-in local preparation: compact real-data sizing, exact provider integration and any authorised experimental comparison remain separate unfinished work. No improved editorial result, independent quality pass, production-default change or gate change is claimed.
