# Offline cut comparison — regression fixture correction

Owner approved the offline comparison. Added strictly scoped optional frame-room policy to sentence preflight and matching native reconstruction; default behaviour remains unchanged. Original helper/adapter bytes were archived before edits under `iteration-03/heldout-02/cut-comparison/`, and owner authority there excludes API calls.

Strict TypeScript passes. Of 67 relevant tests, 65 pass and two newly added multi-speaker fixtures fail with `Word references an undetected speaker.` The fixtures change synthetic word labels to model a zero-width inter-speaker boundary but retain the original single-speaker turn list. The shared transcript schema correctly rejects that inconsistent synthetic input before the intended comparison assertions. This is a fixture construction mistake; no production validation should be weakened.

Prepared exact fixture-only patch: `iteration-03/heldout-02/cut-comparison/fixture-recovery/fixture-only.patch`. It adds matching synthetic timed speaker-turn records after the word labels are assigned, in `selection-sentences.test.ts` and `selection-native-adapter.test.ts`. Exact before/proposed hashes and snapshots are beside it. No production code is changed by the proposed fix; the patch remains unapplied.

Proposed recovery: apply only those two fixture additions, rerun strict TypeScript and the same relevant regression suite, then continue the already approved offline 45-proposal comparison if checks pass. Keep original failed-trial artifacts and default cut rules unchanged. Native validation remains required for changed safe intervals. This does not authorise any new provider request, paid usage, scoring shortcut or independent-result replacement.

No actual-source comparison, changed native-frame probe or API call has run. The new optional integration is not yet claimed verified. Stop and await owner input under `dev-prompt.md` Error Recovery before applying the fixture correction or retrying the tests.

## Approved fixture correction verified; comparison started

Owner approved “fixture-only correction and test retry approved”. Applied only the two prepared fixture additions and independently verified both proposed file hashes. Strict TypeScript and all 67 relevant tests in five files now pass. Production validation was unchanged by this fixture correction. Verification: `iteration-03/heldout-02/cut-comparison/fixture-recovery/verification.json`.

The real saved-proposal comparison reproduced the original ordinary preflight exactly, confirming unchanged defaults. It retains all 45 proposals. Both modes have eighteen preflight-eligible candidates; sixteen proposal decisions differ. Among eligible candidates, ordinary mode has eighteen zero-width endpoints and scoped frame-room preference has one. The preference threshold is the maximum measured adjacent frame gap in the original native plans, 0.042000000000371074 seconds; it is advisory, not an interpolated source timestamp or proof of native validity.

Preflight artifact: `iteration-03/heldout-02/cut-comparison/preflight-comparison.json`, SHA-256 `d07f53eacc1caadda5ba0c0b661ef1bd595e1c427705f6b0d4a14f7015a37c0f`. It binds the old trial, archived authority, actual transcript/analysis/source/frozen choices, new implementation hashes, every ordinary/revised decision and measured-gap evidence. No original trial result was changed and no provider approval was reused.

Started local native comparison in session **15486**, first verifying original source identity, then probing eighteen revised candidates with identical scoped policy reconstructed independently by the native adapter. No native completion is claimed at launch. Observe this handle and any `cut-comparison/native-comparison.json` before further action. This remains a post-hoc technical diagnostic; no new model inference, render, editorial score or go decision is included.

## Completed native comparison

Session 15486 exited 0: seventeen native-eligible candidates, one native rejection and zero post-native overlap exclusions. Independent verification passed for both recomputed preflights, actual native timestamps/protected intervals, cache/provenance, unchanged original result and frozen picks. [Final comparison report](heldout-02-cut-comparison-results.md) contains exact artifact hashes, limitations and cost evidence. This resolves the fixture recovery and completes the approved offline diagnostic. No new API call or editorial score occurred, and the gate remains iterate. The original trial is not replaced by this post-hoc result.
