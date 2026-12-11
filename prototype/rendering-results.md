# Task 1.8 — frame-accurate vertical rendering

Status: **complete with owner approval, 2026-10-18**. This stage consumes the approved snapping and reframing indexes; it does not select additional moments or imply that the full corpus has completed the pipeline.

## Implementation

`stages/render.ts` coordinates strict validation, checks source and upstream artifact hashes, revalidates the complete reframing geometry against its analysis, and invokes `stages/render.py`. The Python worker performs FFprobe/FFmpeg media work, retaining the Task 1.2 language boundary. `stages/render.test.ts` and `stages/render_test.py` cover timing, native encoding and saved-output validation. `package.json` adds the `render` command. README and the append-only living log record progress and approval separately.

Source presentation timestamps determine the first included frame and the exclusive end frame. Each boundary must lie inside its Task 1.6 safe interval, including its sentence, word and shot protection. A singleton shot boundary must coincide with a source frame. No supported frame means an explicit frame-review outcome; there is no silent rounding outside the interval. Clips remain 20–90 seconds after quantization. Frames retain their source-relative presentation times, including variable frame rate.

The default output is H.264, 720×1280, square pixels, yuv420p, CRF 20, fast preset, with AAC original audio at 128 kb/s where present. Video is re-encoded, never stream-copied. No audio replacement or music is added. Silent sources remain silent. Metadata and chapters are stripped and MP4 faststart is enabled. Full original audio means the original sound is retained through re-encoding, not a bit-identical compressed stream.

Per-frame FFmpeg commands apply the approved smoothstep crop at each actual source timestamp and switch to the full-frame foreground over a blurred background as planned. Integer source rectangles round outward by at most two pixels to retain the complete planned rectangle before scaling to 9:16. If safe frame quantization includes a tiny interval beyond the exact reframing plan, that interval uses the full-frame fallback. A change of shot uses the new shot's plan without interpolating across the boundary. The inherited single-visible-face cue does not establish active-speaker identity; editorial evaluation remains Task 1.9.

Local processing is sequential. FFmpeg encoding/decoding uses two threads; filter graphs use one thread. Python lowers its priority. Child media commands have timeouts. No remote service, GPU or billable request is used.

## Output validation and recovery

Every output is probed to check exact frame count, all presentation timestamps against the selected source frames, exclusive end duration, dimensions, aspect, pixel format, codec, and original audio presence/start/end. Every encoded video and audio stream is fully decoded with errors treated as failures. Timestamp tolerance is two microseconds; video endpoint tolerance is two milliseconds, audio endpoint tolerance 25 milliseconds to accommodate AAC framing.

Per-clip identities include source/plan/snapping hashes, full frame schedule and reframing clip, settings, adapter/worker hashes and actual Python/FFmpeg/FFprobe versions. Successful media and receipts publish without replacing existing artifacts. Saved results are reused only after identity, media hash, full frame probe and decode validation. Corruption or a partial publication stops with a reviewable error; no automatic retry or overwrite occurs. Temporary files from an interrupted encode may remain for inspection, but are never accepted as completed output.

Render metrics include per-clip wall time (encoding plus verification), child CPU time, zero GPU seconds and zero external billed USD. They exclude source-timeline inspection, coordination, hashing, and cache replay. Task 1.10 must account for complete pipeline/provider cost and cold starts separately.

## Commands

From the repository root:

```sh
npm --prefix prototype run render -- outputs/reframing/current.json outputs/snapping/current.json
npm --prefix prototype run typecheck
npm --prefix prototype test
prototype/.venv/bin/python -m unittest discover -s prototype/stages -p '*_test.py'
```

Captions and later editing features are outside Task 1.8. These are prototype clip renders for evaluation, not a claim that the production app is ready.

## Verified results — 2026-10-18

All **ten current LOCAL-04 clips** are rendered and independently verified. They contain **10,281 frames**, **411.240 seconds**, 7,585 crop frames and 2,696 full-frame fallback frames. All ten retain AAC original audio. Every quantized start/end lies inside its approved safe interval; the largest adjustment is **38 milliseconds**, less than one 25-fps source frame. Independent FFprobe packet timestamps match every selected source frame. This is one source, not the full nine-video corpus.

TypeScript checking, **69 Vitest tests** and **30 Python tests** pass. The strengthened native render tests also inspect decoded pixels to prove the first selected source frame, subsequent frame order, left/right crop changes, and both halves of the full-frame fallback. Native tests additionally cover variable frame rate and silent sources. Full saved-media replay re-probes and decodes every clip, reuses all ten unchanged, and leaves media and receipt hashes intact. Visual spot checks cover rank 1 crop/fallback and rank 6 midpoint; this is not a complete editorial quality review.

| Rank | Source start | Source end (exclusive) | Duration | Frames | Video |
| --- | --- | --- | --- | --- | --- |
| 1 | 00:28.400 | 01:25.920 | 57.520s | 1438 | [Play clip](outputs/rendering/LOCAL-04-rank-1-93ecf9517f1811468e76d2d5bd7c6faf814eafe08831e8882c875c7dfaaa8a9c.mp4) |
| 2 | 01:51.400 | 02:34.400 | 43.000s | 1075 | [Play clip](outputs/rendering/LOCAL-04-rank-2-9dc2cabb7c22554c1944d2d8c2a387b802d88cd278855e3e5f12fa38f319b209.mp4) |
| 3 | 03:28.760 | 04:17.440 | 48.680s | 1217 | [Play clip](outputs/rendering/LOCAL-04-rank-3-e9122cebfce1d9e564aad2e38f7163ee49a64b0a83a0245e32f12401eeb0c27e.mp4) |
| 4 | 05:36.840 | 06:18.520 | 41.680s | 1042 | [Play clip](outputs/rendering/LOCAL-04-rank-4-dea0aabf5c068705c9d70fbf997cbe7730c4613d5daeadb8772aac35ece1b418.mp4) |
| 5 | 07:57.160 | 08:20.600 | 23.440s | 586 | [Play clip](outputs/rendering/LOCAL-04-rank-5-99b3bdc50e3df2445ac6dfaf86a0daffd44e4672b25ea68e738ae4d83d69386e.mp4) |
| 6 | 11:28.480 | 11:52.880 | 24.400s | 610 | [Play clip](outputs/rendering/LOCAL-04-rank-6-e29c198d661cfd190411fff9a41781a4a2b683adf461f65160bd3270a6a049c0.mp4) |
| 7 | 13:24.240 | 14:07.720 | 43.480s | 1087 | [Play clip](outputs/rendering/LOCAL-04-rank-7-10575345508478ac9ed7ee1309ec180a25e6a76b880564d53c4d6db9ad58faba.mp4) |
| 8 | 14:20.080 | 15:01.000 | 40.920s | 1023 | [Play clip](outputs/rendering/LOCAL-04-rank-8-9b7ff2bb167882d205b23d55662800e1e71a865b825806451989642494e2dfc3.mp4) |
| 9 | 17:58.680 | 18:25.840 | 27.160s | 679 | [Play clip](outputs/rendering/LOCAL-04-rank-9-f082d9b317dabf1592a1ad2015a607616b5224f5c3eb93bcad8bcc9341297911.mp4) |
| 10 | 26:43.720 | 27:44.680 | 60.960s | 1524 | [Play clip](outputs/rendering/LOCAL-04-rank-10-2b688b32d7e79d33acd1e88ef12eba81415357b50ba2a2ac1970b8c59270a02e.mp4) |

Encoding plus per-clip verification measured **537.477 wall seconds** and **1370.261 child CPU seconds**. GPU seconds and external billed USD are zero. These measurements exclude initial source-timeline inspection and the later cache replay.

Evidence:

- [Current rendering index](outputs/rendering/current.json), referencing `corpus-ce9aff7f647cc28b3342053fa1832d8ff4242d02d1b8539e7789d5cc6aa8b723.json`.
- [Independent source/identity verification](outputs/rendering/verification.json).
- [Saved-output reuse verification](outputs/rendering/replay-verification.json).
- [Cropped review frame](outputs/rendering-review/rank-1-crop.png), [full-frame fallback](outputs/rendering-review/rank-1-fallback.png), [replacement clip frame](outputs/rendering-review/rank-6-midpoint.png).

Task 1.8 is complete with owner approval recorded on 2026-10-18. Task 1.9 has not started.

## Task 1.9 corpus follow-up

Corpus testing added explicit original-source versus recovered-input identity handling, immutable-provenance adoption of unchanged encoded media across adapter-only revisions, and per-candidate frame-availability outcomes. Adapter-only adoption still checks exact encoder/runtime/configuration/clip/frame identities, media hashes and full native probing/decoding. A changed encoder worker is not adopted through that path. The separate `render-frames.py` planner preserves blocked ranks instead of withholding supported clips; `renderIndex` returns `reviewCount` and records `frameReviews` alongside the actual rendered entries. The runner retains full candidate denominators. The original Task 1.8 approval/evidence above remain historical; current corpus status is in [picks-comparison.md](eval/picks-comparison.md). Current verification: 81 TypeScript and 33 Python tests pass.
