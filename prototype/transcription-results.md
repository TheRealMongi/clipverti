# Task 1.3 transcription results

Measured results and reviewed revisions. All nine eligible videos are saved in the shared contract. The first owner listening pass is complete; confirmed text/speaker corrections and supported local alignments are integrated. Speaker labels are filled, including a passage-specific anonymous off-screen voice in LOCAL-09; that background wording is still unverified. All indexed words now have timings and speaker labels after the final owner-confirmed boundary correction; the brief LOCAL-09 background wording remains unverified. Inner Sanctum’s speaker labels and corrected wording are integrated. Task 1.3 is complete with explicit owner approval on 2026-10-18. The recorded background-wording limitation is retained. Original model/provider evidence is retained. See [the consolidated review guide](review-guide.md) for the exact current exceptions.

| Input | Source minutes | Saved result | Words | Untimed words | Unlabelled words | CPU runtime |
|---|---:|---|---:|---:|---:|---:|
| LOCAL-04 | 37.33 | complete | 5450 | 0 | 0 | 4.50 h |
| LOCAL-05 | 32.48 | reviewed; complete coverage | 5320 | 0 | 0 | 4.33 h |
| LOCAL-07 | 36.21 | reviewed; complete coverage | 5442 | 0 | 0 | 4.23 h |
| LOCAL-09 | 31.19 | voice coverage complete; background wording unverified | 5509 | 0 | 0 | 4.04 h |
| LOCAL-08 | 42.08 | reviewed; complete coverage | 8025 | 0 | 0 | 5.75 h |
| ADDED-06 | 62.02 | reviewed; complete coverage | 6174 | 0 | 0 | 6.62 h |
| LOCAL-10 | 49.29 | Deepgram reviewed; complete coverage | 8754 | 0 | 0 | — |
| LOCAL-11 | 64.99 | Deepgram reviewed; complete coverage | 8914 | 0 | 0 | — |
| ADDED-10 | 38.68 | Deepgram complete | 4777 | 0 | 0 | — |

ADDED-06 word 889 is assigned Jean Maxwell (SPEAKER_02) after the owner corrected the earlier held Mrs. Mitchell identification. The full enquiry (890–896) is assigned Harold Dunlap (SPEAKER_06). Original word text/timings are unchanged.

LOCAL-10's successful Deepgram HTTP request took 35.69 seconds, including upload and response saving; this is not CPU runtime or independently measured provider processing time.

The remaining batch also succeeded with HTTP 200: LOCAL-11 took 62.71 seconds and ADDED-10 took 27.16 seconds including transfer and response persistence. Reimport verified the actual uploaded-audio checksums, response identities, duration, model provenance and identical saved normalized artifacts without additional requests. All three Deepgram outputs have complete speaker-label coverage; accuracy and flagged timing review remain distinct from coverage. Cost and provider GPU time remain unverified.

`npm --prefix prototype run transcribe:assemble` validates actual original-source hashes, local processing identities and saved provider evidence, then publishes the three Deepgram results in `outputs/transcripts/` using the shared schema. It invokes no API or Python worker. The verified nine-result index is `outputs/transcripts/corpus-50dbbd9b2fb5b156e63091f08522b3818be6bc5b57426aa30f68f4da35c1d7d9.json`. Every indexed result's checksum and schema were checked; all Deepgram words exactly match their provider-normalized text, timings, speaker labels and alignment flags. Unknown hosted internal/GPU time remains null. TypeScript checking and all 23 Vitest tests pass. Existing raw responses, normalized evaluation artifacts and six WhisperX results remain unchanged.

Owner review of LOCAL-05 selected a new revision and updated nine-result index: `outputs/transcripts/corpus-b9dfc7163add4d1e1ef59158fcce32e3333a781ca62015c2c9a22f8cf67d1f59.json`. Ten missing speaker labels were filled and three previously assigned labels corrected, using the owner's identification of Anthony Oseyemi, Marcus Mabusela and Juliet Kamanga. All 5,320 words retain identical text, start/end and alignment. The original result's hash is unchanged. Quality `complete` refers to coverage, not a full accuracy endorsement. TypeScript checking and all 26 Vitest tests pass. The active index now contains 65 missing speaker assignments and ten unaligned words.

## First measured run

LOCAL-05 used medium.en, CPU int8, batch size 4, and 4 threads. Extraction: 5.53 s; transcription: 4339.17 s; alignment: 1576.33 s; speaker processing: 9453.92 s. GPU seconds: 0.

The saved artifact passes the strict request/result contract. All 5,320 words have measured timing; 5,310 have detected speaker assignments. Three speaker labels were detected. These checks establish structural validity and measured coverage, not human-reviewed transcription or speaker accuracy. Unassigned labels remain null and are flagged for review.

Private transcript JSON is stored in ignored `prototype/outputs/transcripts/`. The remaining corpus runs reuse a result only when its source checksum, configuration, and result validation match.

Future runs emit library progress at five-point increments for transcription, alignment, and speaker processing. These are stage-specific counters, not elapsed-time percentages or an ETA.

## Second saved result

LOCAL-04 contains 5,450 timed words and four detected speaker labels, with no missing word timing or speaker assignments. Its status is `complete` under the coverage contract; this is not a human accuracy rating. Source checksum and the full request/result contract were reverified after saving. Runtime: 16,200.65 seconds (4.50 hours), including 11.93 seconds extraction, 4,004.63 seconds transcription, 2,003.19 seconds alignment, and 10,009.26 seconds speaker processing. GPU seconds: 0. LOCAL-05's source checksum and result contract were also reverified; its ten review needs remain unchanged.

## Pending speaker review

The ten unassigned words in LOCAL-05 fall into five short groups, near source times 01:26, 05:14, 05:47, 17:42, and 31:18. Private review records and five mono WAV samples are available in ignored `prototype/outputs/reviews/LOCAL-05/`. Each record links the original transcript hash, absolute source times, word indices, text context, and nearby detected speaker turns. All review statuses remain pending; nearby model labels have not been promoted to confirmed assignments, and the original transcript is unchanged.

LOCAL-07 has eight unassigned words in three groups near source times 01:04, 08:14, and 20:12. Private review records and three mono WAV samples are available in ignored `prototype/outputs/reviews/LOCAL-07/`, including a listening sheet in `review.md`. Sample durations and exact coverage of the eight word indices were verified. Assignments remain pending and the original transcript is unchanged.

## Third saved result

LOCAL-07 contains 5,442 timed words and three detected speaker labels; eight words have no speaker assignment, so its coverage status is `needs_review`. Its source checksum, output filename identity, and full request/result contract were reverified after saving. Runtime: 15,236.83 seconds (4.23 hours), including 4.39 seconds extraction, 2,493.17 seconds transcription, 1,620.38 seconds alignment, and 11,116.03 seconds speaker processing. GPU seconds: 0. These checks establish structural validity and measured coverage, not human-reviewed accuracy.

The same corpus command saved LOCAL-04, reused the matching validated LOCAL-05 result, saved LOCAL-07, and advanced to LOCAL-09. Six eligible videos still lack saved final results. No later task has been started.

The terminal session handle subsequently became unavailable (`Unknown process id 73965`). LOCAL-09's last observed transcription counter was 10%; no LOCAL-09 result is saved. The underlying process state and exit code are unknown. Do not infer current liveness from the earlier counters or the temporary state file. The process has not been stopped or restarted by the assistant; recovery awaits the original terminal's status.

The owner subsequently confirmed a machine freeze and reboot. All three saved artifacts passed source-checksum, configuration, cache identity, and result-contract validation again. A replacement corpus run at nice priority 10 reused those results and advanced to LOCAL-09. The old 10% counter does not apply to this new attempt. Output is persisted in ignored `prototype/outputs/logs/corpus-resume-20261015T130031.log`; the eventual exit code is recorded in the matching `.exit` file. No additional final transcript is claimed by restarting the remaining work.

## Fourth saved result

LOCAL-09 contains 5,509 timed words and three detected speaker labels; four words have no speaker assignment (`needs_review`). Its actual source checksum, expected configuration, cache filename identity, and full request/result contract were verified. Runtime: 14,534.01 seconds (4.04 hours), including 14.60 seconds extraction, 2,611.64 seconds transcription, 1,520.51 seconds alignment, and 10,344.62 seconds speaker processing. GPU seconds: 0. Coverage checks do not establish human-reviewed accuracy.

The resumed worker saved LOCAL-09 and advanced to LOCAL-08, most recently observed at 50% of reported speaker-processing work. Five eligible videos still lack final results. Task 1.3 remains unchecked.

Three private listening samples and a review record in `outputs/reviews/LOCAL-09/` cover all four unassigned words (indices 85, 86, 511, and 3492). Sample durations and exact word coverage were verified; the original transcript hash is unchanged. All assignments remain pending.

## Fifth saved result — 2026-10-16

LOCAL-08 passed actual source-checksum, expected-configuration, cache filename identity, and full request/result validation. It contains 8,025 timed words, two detected speaker labels, and one unassigned word (`needs_review`). Runtime: 20,684.03 seconds (5.75 hours), including 10.14 seconds extraction, 6,035.27 seconds transcription, 1,945.05 seconds alignment, and 12,398.62 seconds speaker processing. GPU seconds: 0. Structural validity and coverage do not establish human-reviewed accuracy.

The persistent log then reports ADDED-06 extraction and the start of transcription. Session 50961 is now unavailable (`Unknown process id 50961`), and no wrapper exit file is present. This does not establish the cause or current worker liveness; the sandbox process list cannot observe the original worker. No replacement was started. Owner terminal status is requested before recovery. Task 1.3 remains unchecked.

A private listening sample and review record in `outputs/reviews/LOCAL-08/` cover the unassigned word at index 2401. The sample duration and exact word coverage were verified; the original transcript is unchanged. Speaker review remains pending.

### Recovery after second owner-confirmed reboot — 2026-10-16

The owner confirmed another reboot after session 50961 became unavailable. Five saved transcripts (LOCAL-04, LOCAL-05, LOCAL-07, LOCAL-09, LOCAL-08) passed actual input SHA-256, expected configuration, cache filename identity, and full request/result validation. All nine input paths exist; `pip check` found no broken requirements. The cause of this reboot is unspecified.

Resumed the same sequential CPU configuration at nice priority 10 in session 94237. Private log: `outputs/logs/corpus-resume-20261016T040852.log`; the wrapper records its eventual exit code in the matching `.exit` file. Matching saved results are reused; ADDED-06 has no final result and must run again. No speaker-review assignments were inferred. Task 1.3 remains incomplete and unchecked.

### Recovery after third owner-confirmed reboot — 2026-10-16

The owner confirmed another reboot after replacement session 94237 disappeared during ADDED-06 transcription. Revalidated all five saved transcripts against actual input checksums, expected configuration, cache identity, and full request/result contracts; all nine input paths exist. No additional final result was saved by the interrupted attempt. Resumed the same sequential CPU configuration at nice priority 10 in session 12906. Private log: `outputs/logs/corpus-resume-20261016T041526.log`, with eventual exit status in the matching `.exit` file. Five results can be reused; ADDED-06 must start again. The reason for this reboot is unspecified. Task 1.3 remains incomplete and unchecked.

### Recovery after fourth owner-confirmed reboot — 2026-10-16

The owner confirmed a system reboot after session 12906 became unavailable. Its last logged work was ADDED-06 speaker processing at 60%; no final result was saved. Revalidated all five completed transcripts against actual input checksums, expected configuration, cache filename identity, and full request/result contracts. All nine input paths exist and `pip check` found no broken requirements.

Resumed the same sequential CPU configuration at nice priority 10 in session 54597. Private log: `outputs/logs/corpus-resume-20261016T152534.log`; eventual exit status goes to the matching `.exit` file. Five validated results can be reused; ADDED-06 has to run again. The cause of this reboot is unspecified. Task 1.3 remains incomplete and unchecked.

### Recovery after reboot detected on resume — 2026-10-17

On goal resumption, session 54597 was unavailable. Its persisted log ended at ADDED-06 speaker processing at 65%, with no final result or wrapper exit code. The system reports a boot time of 2026-10-17 00:00:04 Africa/Johannesburg, later than that log's final modification on October 16. This establishes an intervening reboot; its cause is unknown.

Revalidated all five saved transcripts against actual input SHA-256, expected configuration, cache filename identity, and the full result contract. All nine processing inputs exist; Python dependency checking found no broken requirements. Resumed the same sequential CPU configuration at nice priority 10 in session 64499. Private log: `outputs/logs/corpus-resume-20261016T221026.log` (UTC filename); the matching `.exit` file records eventual exit status. Completed results are reused; ADDED-06 has no final result and must run again. Task 1.3 remains incomplete and unchecked.

### Owner-authorised Deepgram trial — 2026-10-17

A 120-second LOCAL-05 excerpt was uploaded through the signed-in Chrome playground. Nova-3 with diarization returned 377 timed words, three speaker IDs and 19 utterances; the playground reported 1 second processing time. Rounded displayed credit changed by $0.01. One final word ends beyond the sample duration, so the raw response needs boundary handling and review before integration. No full-video result was added and Task 1.3 remains unchecked. See `deepgram-trial.md` for evidence, limitations and private artifact locations.

### Sixth saved corpus result — 2026-10-17

ADDED-06 (Inner Sanctum) completed and passed actual source SHA-256, expected CPU configuration, cache filename identity, and full request/result validation. It contains 6,174 timed words, eight detected speaker IDs, no unaligned words, and 52 unassigned speaker labels (`needs_review`). Measured runtime: 23,837.70 seconds (6.62 hours); extraction 10.67 s, transcription 4,452.41 s, alignment 2,227.85 s, speaker processing 17,081.17 s; GPU seconds zero. These checks establish structural validity and coverage, not human accuracy.

Six of nine eligible full-video results are now saved. Seventy-five words across five results await speaker review. The same local session 64499 continued to LOCAL-10 (Smart Casuals), last observed at 65% of reported speaker-processing work. No worker was stopped or restarted. The Deepgram provider success for LOCAL-10 still has no saved transcript response, and no direct repeat-attempt artifact exists. Task 1.3 remains incomplete and unchecked.

Prepared 32 private listening samples and a review sheet covering all 52 missing ADDED-06 speaker assignments in `outputs/reviews/ADDED-06/`. Verified each sample duration against its recorded source interval, exact coverage of missing word indices, private file permissions, and the unchanged original transcript hash. All assignments remain pending; no speaker labels were guessed.

Additional owner-reported text issue: ADDED-06 words 2408–2411 (“before I murdered you”) are disputed, with no replacement confirmed. Gap 14’s first “You saved me…” is named as Mike Bennet; its numeric assignment is held rather than using the surrounding model group as proof of identity. Counts and current corpus index are unchanged. Task 1.3 also requires resolution of this text issue.

The gap-14 disputed wording is now clarified by the owner: “I was lucky you found me before my mother did.” The replacement is saved against the original transcript hash; timing integration remains pending. No new transcription API call was made, and counts/current corpus index are unchanged.

Owner identifies Mrs. Mitchell for gap 17’s full “Well, it’s the nicest thing I’ve ever heard” line. The utterance-specific answer covers words 3464–3471 and is saved pending numeric character integration; model SPEAKER_02 also covers Jean in other confirmed passages. Current corpus counts/index are unchanged.

Owner confirms Mike Bennet for gap 26’s “I saw you put that girl on the train”, words 5127–5135. Saved the full utterance’s named identity pending consistent character integration with gap 14. Canonical counts and index unchanged.

Owner identifies Mrs. Mitchell for gap 31’s “Harold, a killer”, words 6045–6047. Saved the full utterance identity pending consistent character integration. Canonical counts and index unchanged.

## Current reviewed corpus

Index: `outputs/transcripts/corpus-1541780fec367fe75973968b12606d75f415ce82c178ba43ce5d6948c0e9bd65.json`. Original provider responses, detected speaker turns and original model files remain unchanged. Corrected word counts reflect owner-confirmed removals/insertions. Added character references are explicitly reviewed identities, not invented detector observations. Known overlapping speech uses separate ordered segments rather than shifted timestamps. Low-confidence/zero-score boundaries remain null. GPU/provider internal metrics are unchanged; measured local alignment durations are stored in private proposal evidence.

Task 1.3 completion approved by the owner on 2026-10-18, with the brief LOCAL-09 off-screen wording explicitly unverified. Task checklist updated; final verified corpus and evidence unchanged.
