# HELDOUT-03 local analysis

Task 1.4 follow-up under PRD Req 16–18: shot changes, silence and faces from the full permitted Pheello PJ Makosholo interview. Uses the separately reviewed shared transcript with 9,580 words and no coverage flags. Frozen editor picks are excluded from analysis inputs.

Preparation and strict request: prototype/outputs/heldout-analysis/HELDOUT-03/preparation.json and request.json. Source declaration, transcript and request hashes verified. Existing version-4 analysis worker, 640-pixel analysis frames, two face samples per second, two threads, 60-second checkpoints. Runs at nice priority 10. No new upload, hosted call or API spending.

Session 45396 launched from eval/iteration-03/heldout-03/run-analysis.mjs and confirmed live, reporting 60/3285.842721 source seconds. Completion is not established by launch, checkpoint or this note. Inspect the same terminal handle and completion.json before deciding whether to recover or resume. Never restart because an observation timed out. Final result must pass strict request/result validation and hash verification. ITERATE gate remains in force.

## Completion verified

Session 45396 exited 0 with complete analysis: 230 shots, 568 silence intervals and 6,572 face samples, of which 6,483 contain faces. Measured elapsed time 639.22 seconds, CPU 1,245.12 seconds, GPU zero. No provider calls. Full source duration 3,285.842721 seconds; actual video endpoint 3,285.7825 seconds, separately retained by the existing worker.

Independent result validation checked strict request/config identity, source/transcript/result hashes, worker hash and unchanged canonical/collection blind picks. All 55 checkpoint request/payload hashes and contiguous intervals verified through the full source endpoint. Evidence: outputs/heldout-analysis/HELDOUT-03/verification.json and checkpoint-verification.json. Stage cost record: costs/iteration-03-heldout-03-local-analysis.json. This establishes valid technical analysis, not a clip-quality result. No app proposals generated. Next is preparation of the separately bounded selection trial; quality gate remains ITERATE.
