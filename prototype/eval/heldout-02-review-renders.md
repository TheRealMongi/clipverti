# HELDOUT-02 local review media

Task 1.7/1.8 development follow-up, PRD Req 21 and 23: use the actual ranked measured selections for smooth vertical reframing/fallback, then re-encode frame-accurate review media locally. No heavy production task or gate decision is implied.

## Verified preparation

The ranked-selection artifact retains SHA-256 `13842fa99ccd661c32bbd38e37ab9003955d40af357cb1599543f4058ef50f7e`. Existing `reframe.ts` / Python worker produced and validated ten ready plans against the saved analysis, exact native cut schedules and source/transcript identities. None contain unavailable-video segments. Combined source duration: 447.155 seconds, comprising 176.961 crop seconds and 270.194 blurred-background seconds. The existing subject policy is single visible face only; ambiguous observations use the full-frame fallback, with no claimed verified audio-speaker identity.

Private preparation: `prototype/outputs/reviews/iteration-03-heldout-02/reframing-preparation.json`. The reframing request uses the ranked measured selection's hash as its cut-evidence identity; no new snapping or cut alteration was performed. Native frame plans are reused, avoiding another full-source frame scan.

Created a private byte-identical workspace working copy of the 1,804,674,310-byte original source. Its streamed SHA-256 matches `d040113ec9e6181c406553e73914477784e1306e4e3c561193d73691d4b1491d`; the completed copy was independently checked before the render plan was frozen. No transcoding or original-source modification occurred. The copy receipt lives beside the file in `prototype/outputs/working-sources/`; every render still enforces the existing source checksum guard.

Existing checks pass: thirteen TypeScript reframe/render/subset tests in three files, plus two Python regression methods covering 8-/10-bit dynamic-crop colour and low-/standard-rate audio end synchronisation. No processing implementation file was changed for this preparation. The existing renderer normalises 10-bit source pixels before dynamic cropping.

## Sequential local render

Plan: `prototype/outputs/reviews/iteration-03-heldout-02/render-plan.json`, SHA-256 `72d84eaf9fe1da22fe863eed61ecc183be8dccd69da365d49da1b8ddd9e96fc2`.

Started session **96954**, one clip at a time using existing `renderClip`, low priority, two codec threads and one filter thread. Output 720 × 1280 H.264 with original audio encoded as AAC. Each output must pass exact native frame count/timestamp/end checks, audio-duration tolerance, geometry/pixel-format verification, complete decoder verification and content hashes before atomic publication with its receipt. Existing valid outputs reuse safely; partial or conflicting outputs are not overwritten.

Per-clip accepted records are saved under `progress/`; final ten-clip index is `renders.json` in the same directory. At launch no rendered clip or complete review packet is claimed. Observe existing session 96954 and actual receipts before continuation; a lock alone does not establish liveness. No API call, remote upload, hosted compute or purchase is part of this stage.

This is a post-hoc development review cohort. The original insufficient independent trial, all exclusions, frozen five editor picks and existing benchmark remain unchanged. Render validation establishes technical media validity, not a Keep decision or complete standalone meaning. Preserve owner changes as separate amendments and do not mark the quality gate passed before actual review and independent validation.

## Completed and verified

Session 96954 exited 0. All ten clips passed the existing worker's full-decode, frame, geometry and audio checks. Final index SHA-256: `9b74bf32f313a06ac1fead90268d44cf59dcfb6e766fdd749a98860dfbeb83c4`. Independent verification checked media/receipt hashes, native schedules, reframing identities and unchanged frozen inputs; no render lock or partial remains. Total 10,721 frames / 447.155 source seconds. Recorded worker elapsed time is 629.012 seconds and CPU time 1,799.263 seconds; source hashing/staging are outside those worker metrics. Separate evidence: `prototype/costs/iteration-03-local-review-render.json`.

[Review packet](heldout-02-review-packet.md) and hash-bound review queue are ready. No owner decisions are recorded. Two sampled frames show normal colour/geometry, without certifying all frames or editorial quality. No provider request, upload or hosted work occurred. The gate remains ITERATE.
