# HELDOUT-02 layout pacing follow-up

Task 1.7 development follow-up, PRD Req 21: smooth vertical reframing with full-frame blurred-background fallback when a safe subject crop is unavailable. Owner review is frozen at eight Keep / two Remove; this comparison cannot replace those decisions or establish an independent quality pass.

## Evidence and policy

The original ten plans contain 221 layout switches, 168 within a source shot. Of 116 contiguous crop runs, 85 last under two seconds. [Measured comparison](iteration-03/heldout-02/pacing-comparison/comparison-f9964e216ad88fd6a332507d65756e4d5751bb64d186ad0e96175cf0b1c927e6.json) preserves per-clip results and one-, two- and three-second simulations:

| Minimum crop run | Layout switches | Within-shot switches | Crop seconds |
| --- | ---: | ---: | ---: |
| Original | 221 | 168 | 176.961 |
| 1 second | 130 | 103 | 149.946 |
| 2 seconds | 58 | 44 | 102.859 |
| 3 seconds | 23 | 17 | 60.520 |

Added optional strict `minCropRunSeconds` (0.5–5 seconds) to the existing reframing configuration; omission preserves default behaviour. The worker retrospectively demotes a shorter contiguous crop run to full-frame fallback, with `short_crop_run` provenance. It never extends a crop through missing/ambiguous observations or changes source intervals, shot segmentation, face geometry or retained crop movement. Contiguous layout runs can span source cuts, but interpolation remains within each shot. This minimum does not guarantee minimum fallback duration or eliminate all switching.

The two-second opt-in is a development compromise for comparison, not an approved production default. The TypeScript validator enforces the configured minimum and rejects short-run provenance without that configuration. Previous implementation bytes and hashes are archived in `pacing-comparison/implementation-before/`; historical plan fingerprints refer to those bytes.

## Verification and preview

Strict TypeScript and fifteen relevant TypeScript tests across three files pass, including native burst suppression, exact-threshold retention, immediate fallback/video-end handling and rejection of a short-crop bypass. Eleven existing Python reframing tests pass. [Real-data execution verification](iteration-03/heldout-02/pacing-comparison/execution-verification.json) confirms all ten revised plans are ready, suppresses only 74.102 crop seconds and retains 102.859 seconds with original crop geometry and every safety fallback unchanged. No model/API request, upload or hosted compute occurred.

A separate local clip-4 preview is rendering with the exact original native frame schedule and source interval. Original reviewed media remain intact. Inspect the live session and saved `pacing-comparison/clip-04-render.json` before any continuation; launch does not establish completion. Editorial comparison is pending. Missing payoff and abrupt ending feedback require a separate selection/cut-quality follow-up; this layout change does not resolve them. Gate remains ITERATE.

## Preview completed

Session 14205 exited 0. [Watch revised clip 4](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-03-heldout-02-pacing/HELDOUT-02-rank-4-2b1c4551c690cd1c45e9c75cd9acd0f83fcb52204c2d652353a4520f5e1fa429.mp4). Layout switches decrease from 36 to 6 (within-shot 28 to 4). Crop time decreases from 22.195 to 6.801 seconds: this is the visible tradeoff to assess. Original reviewed Keep decision is unchanged; this is a separate pacing comparison.

Output SHA-256 `6aebe6a2405f6d10bd0ccb46b5f04820194368434822c3f93cc64118cc32531a`; receipt SHA-256 `a2e16c664a54c9612ec3a86a0ab0208a4b4b1f2a0a699d81045676420619ec22`. Verified file/receipt hashes and original matching metadata: 1,157 frames, 48.257 seconds, 720 × 1280 H.264/AAC, full decode passed. Original native source schedule/cuts retained. Local worker elapsed 62.287 seconds / CPU 183.912 seconds, excluding source hashing/staging; separate record `prototype/costs/iteration-03-pacing-preview.json`. No API/provider request. Owner pacing preference is pending; production default and gate unchanged.

## Separate ending diagnosis

Read-only audit of rejected clips 2 and 10 finds native cuts extended their original model proposals; neither renderer trimmed away requested ending content. Both preserve the protected sentence and then allow less than one source frame of settling time. This is evidence of a selection/completeness problem plus tight ending buffers, not evidence that a longer buffer alone fixes the missing story payoff.

Clip 2 ends after “stopping by.” The following transcript includes “Hello? Baby. Hello?” around 216.6–219.7 seconds; the owner identifies the omitted visual reveal, whose precise endpoint cannot be established from words alone. Clip 10 ends at a punctuated sentence while the interrogation continues immediately afterward. Existing prompts already demand complete ideas/payoffs. Ranking supplies candidate speech without neighboring dialogue or visual action, so repeating the same instruction is insufficient evidence of a fix. A useful next experiment would provide clearly labelled outside context for judging completeness while forbidding that context from being counted as included clip content; visual payoff still needs appropriate visual evidence. No replacement cuts, prompt changes or model calls have been made by this audit. Pacing preview preference remains pending.

## Owner feedback and intermediate setting

Owner response to the two-second preview: “The revised clip stays a bit much on the wide. Not too much, but just a bit much that it's noticeable.” Exact feedback is saved in `pacing-comparison/owner-feedback-two-seconds.json`. This is not acceptance of a final policy.

Measured clip-4 alternatives: one second yields 22 switches / 17.278 crop seconds; 1.25 seconds yields 16 / 14.278; 1.5 seconds yields 14 / 12.801; 1.75 seconds yields the same 6 / 6.801 as two seconds. Selected 1.5 seconds for the next comparison, restoring six crop seconds while retaining fewer switches than the original 36. It is a separate local preview with unchanged original native timing, retained geometry and safety fallbacks. No implementation change or new API request is required. Preparation is under `pacing-comparison/one-and-half-seconds/`; observe session 86319 or its receipt before further action. Owner preference and preview completion are pending at this checkpoint.

Session 86319 subsequently exited 0. [Watch intermediate preview](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-03-heldout-02-pacing-intermediate/HELDOUT-02-rank-4-d098a180a7f17eda098c3aacabfa0861a4d38fa2811a19620e7cbfebac0f6c4c.mp4). Verified plan totals (14 switches / 12.801 crop seconds), media/receipt hashes, and original matching metadata: 1,157 frames / 48.257 seconds, 720 × 1280 H.264/AAC, full decode passed. Media SHA `df956b4efc79097c164803e8120904c29b829b088708012a6935302bbede5083`; receipt SHA `681c09a4eae9f911422c442eec1315f2238462fa38e79d2476c6e29fa51536dc`. Worker elapsed 64.580 seconds / CPU 188.373 seconds, with limits in `prototype/costs/iteration-03-pacing-intermediate-preview.json`. No API/upload/hosted work. Owner judgment of this intermediate version is pending; neither policy nor original review outcome has been promoted or overwritten.

Owner subsequently answered “yes” to whether the intermediate version strikes a better tall/wide balance. Recorded exact acceptance in `pacing-comparison/one-and-half-seconds/owner-acceptance.json`. Use 1.5 seconds as the next development iteration setting; this single-preview preference does not establish general quality, change the production default, or overwrite original clip decisions. Gate remains ITERATE.
