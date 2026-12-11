# Task 1.4 — analysis evidence

Status: Task 1.4 complete following explicit owner approval on 2026-10-18. Full nine-video processing and validation are complete; the limitations below remain part of the accepted evidence.

The stage implements PRD Requirement 18 using the Task 1.2 Python/TypeScript boundary. `stages/analyze.ts` checks source/transcript identities, invokes `stages/analyze.py`, validates `analysis-schema.ts`, and saves versioned JSON next to the approved transcripts. Analysis results reference the exact transcript SHA-256. Original media and transcripts are retained.

## Detectors and evidence

| Component | Implementation | Recorded configuration |
|---|---|---|
| Shot changes | FFmpeg scdet on every decoded frame, scaled to a maximum dimension of 640 | Threshold 10; scores and source timestamps; intervals partition source from zero to duration |
| Silence | FFmpeg silencedetect on the audio stream | Noise threshold −35 dB, minimum 0.35 seconds; no-audio inputs explicitly count as silent |
| Faces | OpenCV YuNet 2023mar, CPU backend | Two samples per second, score threshold 0.8, NMS 0.3; normalized clipped boxes, confidence, empty samples and explicit truncation above 20 faces |

Sources: [FFmpeg scdet](https://ffmpeg.org/ffmpeg-filters.html#scdet), [silencedetect](https://ffmpeg.org/ffmpeg-filters.html#silencedetect), and [OpenCV FaceDetectorYN](https://docs.opencv.org/4.13.0/df/d20/classcv_1_1FaceDetectorYN.html). Runtime/model choices are prototype settings to evaluate, not guarantees that every transition or face will be found. Short appearances between samples, small faces, profiles and occlusion can be missed. Acoustic silence is distinct from speech activity when music or noise is present. Active-speaker tracking and crop movement belong to later reframing work.

`analysis-assets.json` pins the 232,589-byte YuNet model to OpenCV Zoo revision `47534e27c9851bb1128ccc0102f1145e27f23f98` and SHA-256 `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4`. Its MIT licence is retained in `licenses/yunet-LICENSE.txt`. `requirements-analysis.lock` pins the verified OpenCV headless wheel, version 4.13.0.92; NumPy 2.2.6 comes from the existing CPU lock. Installed dependency checking passes.

## Recovery and resources

The worker streams frames through memory, uses two OpenCV threads and limited FFmpeg threads, and lowers its scheduling priority. It checkpoints each 60 seconds of source coverage. Each section decodes preceding context so a cut at its start is still measured; silence intervals are merged across section boundaries. Source timestamps come from dedicated FFmpeg metadata files, independently of potentially interleaved console diagnostics.

Checkpoints bind the full request (source, transcript, configuration, worker checksum and runtime fingerprint) and carry a payload checksum. Truncated/corrupted checkpoints are rejected. Atomic publication preserves previous evidence. Completed final results are schema-validated before reuse.

`ANALYSIS_MAX_NEW_CHUNKS=8` limits one invocation to eight new sections and returns a `checkpointed` status when more work remains. Rerunning the same command resumes its verified sections. A normal invocation without that limit processes through to completion. Partial work is never published as a complete corpus index. This also limits recomputation after a reboot or terminal termination.

Metrics retain measured processing wall time, Python/FFmpeg CPU seconds, face-inference time, frame coverage and CPU GPU usage of zero. Saved-section processing times are carried through resumes. Failed, unsaved work and earlier process-start overhead are not presented as measured completed-section time. No hosted provider billing or GPU measurements are invented; local billed USD remains null.

## Verification completed so far

- Strict TypeScript checking and 36 Vitest tests pass; 14 Python tests cover metadata, bounds and existing speech helpers.
- A synthetic clip with a known cut at 2 seconds and a silent interval near 1–3 seconds produced the expected events and no faces on solid colours.
- A 125-second controlled test deliberately checkpoints twice. It preserves the cut at exactly 60 seconds, merges silence across that boundary, and retains all 250 expected face samples. Corrupt checkpoint data is rejected, then restoring it permits successful resumption. The completed result is reused without another decode.
- Repeatable integration command: `npm --prefix prototype run analyze:smoke`. Worker-v3 verification: private `outputs/analysis-smoke/0bee8ed1-83b8-410f-b3a0-acc816986fcc/verification.json`.
- A real 12-second excerpt produced face-positive samples and shot changes. Visual inspection of a wide-shot sample found the reported face boxes at visible heads; a following shot with people turned away had no detections. This is a spot check, not a full-corpus quality endorsement.

## Run the approved corpus

```sh
npm --prefix prototype run analyze -- --corpus-index outputs/transcripts/corpus-c5ca501c42975cc5a647abb95df0d1f30f27e6acf33b37aa7f949e29f717b23e.json
```

For a bounded resume of one video:

```sh
ANALYSIS_MAX_NEW_CHUNKS=8 npm --prefix prototype run analyze -- --corpus-index outputs/transcripts/corpus-c5ca501c42975cc5a647abb95df0d1f30f27e6acf33b37aa7f949e29f717b23e.json LOCAL-04
```

Final analysis JSON and the completed analysis-corpus index are saved in `outputs/transcripts/`; checkpoints are in `outputs/analysis-checkpoints/`. Review the final per-video results and actual validation before approving Task 1.4.

## Full-corpus results

All nine permitted inputs have saved analysis JSON beside their approved transcripts. The final full-corpus CLI rechecked actual original sources and reused every matching saved result without another decode. Current index: `outputs/transcripts/analysis-corpus-03c47a61981d2db6ca9b5c37e405a549fde3ac6dcbd3f199935d0c1c8ba735c1.json`. Verification receipt: `outputs/analysis-smoke/full-corpus-verification.json`.

| Input | Source minutes | Shot intervals | Silence intervals | Face-positive / sampled frames | Measured completed processing (s) |
|---|---:|---:|---:|---:|---:|
| LOCAL-04 | 37.33 | 194 | 405 | 4343 / 4480 | 165.66 |
| LOCAL-05 | 32.48 | 78 | 739 | 3808 / 3898 | 136.33 |
| LOCAL-07 | 36.21 | 67 | 314 | 4247 / 4345 | 162.63 |
| LOCAL-09 | 31.19 | 59 | 1 | 3690 / 3743 | 145.14 |
| LOCAL-08 | 42.08 | 97 | 0 | 5002 / 5049 | 218.61 |
| ADDED-06 | 62.02 | 233 | 205 | 5157 / 7442 | 167.55 |
| LOCAL-10 | 49.29 | 87 | 720 | 5872 / 5915 | 233.82 |
| LOCAL-11 | 64.99 | 1512 | 299 | 6004 / 7799 | 730.88 |
| ADDED-10 | 38.68 | 1 | 929 | 814 / 4641 | 41.77 |

Totals: 394.28 source minutes, 2328 shot intervals, 3612 acoustic-silence intervals and 47312 sampled video frames. Face-positive counts are model observations, not measured face-detection accuracy. Zero silence in LOCAL-08 is a detector outcome under the recorded threshold, not a claim that speech has no pauses.

The lecture video ends at 2320.254 seconds while the recovered container’s audio ends at 2321.095 (approved source duration 2321.070). Worker v4 records this explicitly and retains full-source/audio analysis; its six-sample three-second-video/four-second-audio regression proves that missing image frames are not invented. Eight already-valid v3 results remain tied to the exact archived `analysis-worker-v3.py` bytes and original fingerprints. The coordinator reuses them only after exact request/schema validation; fresh work uses v4.

The latest native smoke verification, including the audio-tail regression, is `outputs/analysis-smoke/09e03b5c-9ea5-4b06-a05e-8207f14c061f/verification.json`. TypeScript checking, 36 Vitest tests and 14 Python tests pass. Model/runtime pinning and pip dependency checking also pass. No external video uploads or paid inference requests were used in this stage.

## Implementation files

Created: `stages/analyze.ts`, `stages/analyze.py`, `stages/analysis-worker-v3.py` (exact reproducibility snapshot), `stages/analysis-schema.ts`, `stages/analyze.test.ts`, `stages/analyze_test.py`, `stages/analyze-smoke.ts`, `analysis-assets.json`, `requirements-analysis.lock`, `licenses/yunet-LICENSE.txt`, and this report. Updated: `package.json` (commands), `tsconfig.json` (native Node-compatible syntax), `.gitignore` (local wheel cache), `README.md`, and append-only `tasks/living_log.md`. Generated checkpoints, model/verification evidence and nine result JSON files remain private ignored artifacts. No Task 1.4 completion checkbox has been changed.
