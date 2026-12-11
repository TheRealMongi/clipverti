# Task 1.7 — reframing evidence

Status: **complete with owner approval, 2026-10-18**. Ten current LOCAL-04 clips have verified vertical crop/fallback plans. TypeScript checking, **67 Vitest tests**, **25 Python tests**, native saved-result reuse and actual 9:16 diagnostic previews pass. Full production rendering remains Task 1.8.

## Implementation

`stages/reframe.ts` validates the active snapped-cut index and its exact analysis/source/transcript references, invokes the Python geometry worker, independently validates its result and publishes immutable, content-addressed output. This retains the owner-approved Task 1.2 language boundary: strict TypeScript coordination and schemas, Python reframing calculations. `reframe-schema.ts` checks source bounds, normalized 9:16 geometry, observations, padded face containment, timeline coverage, pan speed, continuity and shot resets. Worker, adapter and schema fingerprints bind saved-result reuse. Invalid saved evidence is rejected without overwriting it.

`reframe.py` derives the largest 9:16 rectangle inside the source image and follows a single visible face with 10% face-box padding. The target has headroom where vertical movement is possible. Exponential smoothing uses a 0.4-second time constant; normalized pan speed is limited to 0.2 source widths/heights per second, accounting for smoothstep's peak derivative. Piecewise smoothstep interpolation remains within each shot. At a shot change the state resets; a previous shot's observation cannot identify a subject in the next shot.

Face positions come from the existing 2fps analysis. Observations expire after 0.501 seconds. Missing/ambiguous/truncated observations, a face too large for the crop, or movement that cannot safely retain the padded face use the blurred-background layout. Reacquisition requires two fresh observations after loss. Both Python and TypeScript check the analytic extrema of cubic crop edges against linearly estimated face motion, including source-edge clipping; an unsafe interpolated segment also falls back. This protects the estimated motion model, not unseen real face positions between samples.

The fallback recipe uses a source-covering blurred background with the **complete original frame fitted on top**, so no face identity or arbitrary crop is guessed. `reframe-preview.py` exercises both the actual crop expressions and FFmpeg blurred-background composition in short diagnostic videos. It is not the complete production render stage: the previews are silent excerpts with a diagnostic frame rate, not finished clips with captions or frame-accurate final cuts.

If a clip extends into an unavailable video-stream tail, that interval is explicitly non-renderable and the plan is `needs_review`; the worker does not invent image frames from audio. All ten current clips have available video and `ready` geometry plans.

## Subject selection and limits

The saved face analysis has no verified audio-speaker/face identity association. The subject cue here is **one unambiguous visible face**. Multiple plausible faces use the full-frame fallback rather than selecting a person from size alone. This implements the main-face prototype behavior; it does not establish active-speaker recognition or the PRD Requirement 22 split-screen/speaker-switching Should. Reaction shots can still show a listener. Editorial quality and the adequacy of this cue must be assessed in Task 1.9 before the go decision.

Other limits: the detector can miss small/profile/occluded faces; 2fps sampling can miss brief appearances and fast motion; fallback/layout changes can still be perceptible. There is no identity recognition, learned tracker or accuracy guarantee. The source/transcript/detector limitations accepted in prior tasks remain applicable.

## Real-source verification

Input is the active owner-reviewed snapping index `outputs/snapping/current.json`, including the applied rank-6 replacement. All ten source times and ranks are retained. The plans cover **411.252 seconds** of selected footage: **303.667 seconds** use crops, **107.585 seconds** use full-frame fallback and zero seconds have unavailable video. These are layout durations, not detection accuracy figures. The independent check found 569 segments with nonzero planned pan movement.

Fallback durations include 51.35 seconds where a padded face does not fit the vertical crop, 25.36 seconds where pan limits cannot safely retain it, 15.315 seconds of stable reacquisition, 9.52 seconds without a detected face, 3.64 seconds without a fresh same-shot observation, 1.9 seconds with ambiguous faces and 0.5 seconds with unsafe interpolated motion. All preserve the full original foreground frame.

Authoritative index: `outputs/reframing/corpus-234ce22c1682bb4d92a3b102131bd5a85366dedcb8fa1d074944c7c4500f3954.json`. Current pointer: `outputs/reframing/current.json`. Independent receipt: `outputs/reframing/verification.json`. This is **one video / ten clips**, with `completeCorpus: false`; the remaining eight videos still have prepared selection plans rather than completed live selections.

The receipt checks exact input/result/worker hashes, all ten source ranges, partitioned timelines, shot containment, 9:16 aspect, source bounds, padded-face containment at 101 fractions per crop segment, peak pan speed, continuity, genuine observation provenance and the fallback recipe. The native npm command reuses all saved plans and reproduces the same index. Python worker time for the initial final run was approximately 0.066 seconds wall / 0.058 seconds CPU. Zero GPU and external-provider billing were used. These measurements exclude process startup, input serialization/parsing, TypeScript validation, hashing, previews and replay; Task 1.10 must measure full stage/provider costs separately.

## Diagnostic previews

Final preview receipt: `outputs/reframing-preview/89fa65fb-840c-43fb-bcf7-0068416edba5/verification.json`.

- [Face-following crop preview](outputs/reframing-preview/89fa65fb-840c-43fb-bcf7-0068416edba5/crop.mp4): four seconds from source 830.5, 360×640, 60 frames.
- [Full-frame blurred-background preview](outputs/reframing-preview/89fa65fb-840c-43fb-bcf7-0068416edba5/blurred_background.mp4): approximately 1.33 seconds from source 47.16, 360×640, 20 frames.

Midpoint images were visually inspected: the crop retains the visible face/head and the fallback retains the complete source view over blur. The final videos are bit-identical to the inspected earlier-preview videos, with the final receipt bound to the current plan. These are spot checks, not a full visual assessment of every clip.

## Files and commands

Created `stages/reframe.ts`, `reframe-schema.ts`, `reframe.py`, `reframe.test.ts`, `reframe_test.py`, `reframe-preview.py` and this report. Added the `reframe` and `reframe:preview` package commands. Updated README.md and the append-only living log. Private plans, receipts and previews remain ignored outputs. No new model, dependency installation, upload or paid inference was needed.

Tests cover native Python integration, real path geometry, motion, speed/containment, missing faces, observation expiry, reacquisition, ambiguous/truncated detections, oversized faces, abrupt movement, shot resets, unavailable video tails, landscape/portrait/tall-source geometry, modified identities/observations, saved reuse and corruption rejection. The TypeScript tests are independent of the shell working directory.

From the repository root:

```sh
npm --prefix prototype run typecheck
npm --prefix prototype test
prototype/.venv/bin/python -m unittest discover -s prototype/stages -p '*_test.py'
npm --prefix prototype run reframe -- outputs/snapping/current.json
```

The last command reproduces the saved plans locally. `reframe:preview` accepts a plan path, its matching original video path and a new output directory; it verifies the original video checksum before generating diagnostics and refuses to overwrite existing files.
