# Deepgram trial — Task 1.3

On 2026-10-17 the owner authorised uploading the prepared interview excerpt to their signed-in Deepgram project and running one transcription trial. No persistent API key was created.

Input: LOCAL-05 (Anthony Oseyemi interview), source interval 01:00–03:00, 120 seconds, mono PCM WAV at 16 kHz. The response SHA-256 matches the uploaded file. Source offsets must be added to sample-relative timestamps when comparing with the original video.

Nova-3, English, diarization (`diarize_model=latest`), punctuation and utterances were enabled. Returned speech model: `general-nova-3`, version `2025-07-31.0`. The private summary preserves returned speech and diarization model metadata.

The playground reported 1 second processing time for 2 minutes of audio. This excludes upload and browser interaction; no independent end-to-end timing was measured. Displayed credit changed from $200.00 to $199.99. This is a rounded balance difference, not an itemised request charge or a basis for precise cost projections.

The response contains 377 words, three speaker IDs, no missing speaker assignments, and 19 utterances. All word start/end values are finite and internally ordered. One word exceeds the sample duration: final `of`, 119.824936–121.18494 seconds, on a 120-second sample. Raw data is preserved unchanged. This fails the prototype's strict source-duration boundary requirement; an adapter needs explicit, tested handling and review reporting. No timestamp has been silently clamped or invented.

This proves availability of the required fields and a promising processing-time result on one short sample. It does not prove transcription, timing or speaker accuracy across the corpus. Proper names and overlapping speech require review. Do not equate assigned labels with correct labels.

Private ignored artifacts in `prototype/outputs/deepgram-trial/`: uploaded WAV, raw response JSON, and `trial-summary.json`, all mode 600. Existing full-video WhisperX results are unchanged. Task 1.3 remains incomplete; this trial adds no completed full-video corpus result. The running local worker was not stopped or restarted.

Next: build a provider-specific adapter and cache identity, retain raw responses, preserve source timing offsets, validate bounds and speaker coverage, then evaluate full-video output before switching the remaining corpus. This report does not select a final provider for later tasks.

## Validated saved-response importer — 2026-10-17

`stages/deepgram.ts` now imports saved Nova-3 JSON without making API calls. It validates the uploaded audio checksum, response identity, measured duration, mono channel count, speech model and diarizer provenance, word field types, timing order and source interval. It preserves speaker zero, missing labels and confidence values. Valid word times are shifted by the recorded source offset. Invalid or out-of-order timings become explicitly unaligned words with null normalized timing and raw values in review issues; the provider response remains unchanged. GPU seconds, request processing time and exact billed amount remain null unless independently measured elsewhere.

Artifacts are published atomically with private permissions. Identical imports are reusable; conflicting evidence is never overwritten. Imported provider artifacts remain separate from WhisperX corpus caches. This is a provider-specific normalized evaluation format, not yet the existing WhisperX transcript contract or a completed corpus run. No paid API client or persistent credential was created.

The real trial was imported: 377 words, one unaligned word, zero unassigned speakers, `needs_review`. TypeScript checking and all 13 Vitest tests pass, including wrong-input rejection, duration/model checks, source offsets, speaker zero, invalid timings, missing labels, actual audio checksum verification and evidence-preserving retries. No new full-video result is claimed. Human review of transcription and speaker accuracy remains outstanding.

## Full Smart Casuals request — 2026-10-17

The owner explicitly approved uploading the Smart Casuals interview. Prepared and uploaded `LOCAL-10-full.flac`: mono 16 kHz FLAC, 101,649,625 bytes, 2,957.502438 seconds. Source video duration is 2,957.502404 seconds; the 34-microsecond difference is container/sample rounding. Import validation permits at most 1 ms interval rounding while still rejecting any word timing beyond the actual source end. TypeScript checking and all 14 Vitest tests pass.

The playground upload completed and Run became enabled. Submitted Run exactly once with Nova-3 English, diarization latest, punctuation and utterances. The page displayed `Transcribing your file...`. Displayed credit before submission: $199.99. Subsequent page reads, visible-DOM inspection and screenshot attempts timed out, including after reconnecting to the existing Chrome tab. Completion, response JSON, request ID, processing time, final credit and accuracy remain unverified. No duplicate request was submitted. The owner was asked to report the current page state and leave the result open.

Prepared private `LOCAL-10-import-request.json` and recorded request state in `LOCAL-10-prepared.json`. No completed full-video Deepgram result is claimed. Existing local worker was left unchanged.

## Recovery evidence after owner restarted the page — 2026-10-17

The owner restarted the unresponsive playground. Chrome control recovered. Console Usage > Logs confirms full request `01a14758-f649-7cb2-b255-cdd6936667c2` succeeded with HTTP 200 at 2026-10-17 00:52:54 UTC, logged audio duration 00:49:18, Nova-3, diarization, punctuation and utterances, and itemised cost **$0.21363**. No processing-time figure is exposed by that log. A private DOM snapshot of the request detail is saved as `LOCAL-10-request-log.txt`.

The transcript was not saved before the playground was restarted. No transcript recovery/export control is present in the request log. Deepgram's documentation states that usage logs contain metadata, not transcripts, and that the response must be saved when received: https://developers.deepgram.com/trust-security/your-data and https://developers.deepgram.com/docs/pre-recorded-audio. Provider success therefore does not constitute a saved Task 1.3 corpus result.

Prepared `stages/deepgram-request.ts`: streams audio to the fixed Deepgram API endpoint and response bytes to a private local file; no browser transcript rendering. Validated responses are imported by `deepgram.ts`. A durable attempt marker is created before submission, existing raw responses are imported without another network request, conflicting or incomplete artifacts remain preserved, requests have a ten-minute deadline and responses are bounded to 64 MB. No automatic paid retries occur. The API key is read only from `DEEPGRAM_API_KEY`, never passed as a command-line argument or printed. The saved import request and full FLAC remain ready. No direct API request has been made.

Prepared a browser key form named `Clipverti prototype Task 1.3`, expiring in 24 hours, with default voice API permissions (no project administration or further-key creation). Did not click Create Key. Owner confirmation is required before creating this credential and repeating the already-billed full request. Existing local corpus worker remains unchanged.

## Approved API key creation — 2026-10-17

Following the owner's explicit instruction `create the key`, created `Clipverti prototype Task 1.3` in the signed-in project with Default voice API permissions and a 24-hour expiry. Saved its secret as `DEEPGRAM_API_KEY` in ignored `.env.prototype`, verified mode 600, preserved the existing HF setting, and closed the one-time secret display. The secret was not printed or included in reports. No direct API transcription request was submitted during key creation.

## Direct request observed in progress — 2026-10-17

On the owner's request to use Deepgram to complete Task 1.3, found a new direct-attempt marker started at 08:08:12.435 UTC. The signed-in console independently confirms request `01a148e7-7f6f-7b31-9af4-1573682e46c7`, performed at 08:08:13 UTC, with Nova-3 English, diarization latest, punctuation and utterances. Its visible status is Pending; the console explains that response metadata may still be processing or queued for reporting. This is evidence that a request reached Deepgram, not proof of a saved transcript or successful completion. Saved the visible request detail privately as `LOCAL-10-direct-request-log.txt`. No duplicate was submitted. The agent terminal still cannot resolve the API hostname; the existing host request must be allowed to finish and its response checked locally.

### Provider reports incomplete request body

After refreshing the usage log at approximately 08:14 UTC, the same request reports HTTP 422, with `Unable to read the entire client request.` No cost is displayed and no local response file is present. This establishes provider-side failure to receive the complete request; it does not identify whether the connection was interrupted, timed out, or failed for another transport reason. Updated the private log snapshot with this evidence. Proposed a smaller compressed audio upload with explicit transfer progress before a separately recorded retry. No retry has been submitted; await owner input under the development prompt's error-recovery workflow.

## Approved smaller retry prepared — 2026-10-17

Owner instructed `retry with a smaller upload`. Prepared private `LOCAL-10-small.ogg` using mono Opus at 48 kbps. Size: 18,824,818 bytes, 81.48% smaller than the original 101,649,625-byte FLAC. A complete FFmpeg decode at 16 kHz yields 47,320,039 samples (2,957.5024375 seconds), matching the original sample duration within 1 ms. Reverified the actual source video SHA-256 and recorded the compressed audio's SHA-256 in a separate `LOCAL-10-small-import-request.json`. An exploratory MP3 copy added approximately 33 ms of padding, so it is not selected for this retry. No duration or word timing was clamped.

The API runner now prints upload progress in ten-percent buckets, records streamed byte counts, distinguishes upload completion from response saving, and persists failed-attempt status. Streamed bytes do not prove server receipt. TypeScript checking and all 17 Vitest tests pass, including complete-response recovery without a second request and interrupted-upload rejection of automatic resubmission. Existing failed attempt evidence remains unchanged.

The separate retry command, run from the repository in a normal host terminal, is `npm --prefix prototype run transcribe:deepgram:smart-casuals:small`. It reads the private API key, uploads the smaller Ogg file, and uses the fresh `LOCAL-10-small-direct` prefix for attempt, raw response and normalized output files. The agent sandbox still cannot resolve `api.deepgram.com`, so it has not submitted this approved retry. Do not run the command twice while its first attempt is active. A saved response must still be validated before counting a corpus result; Task 1.3 remains incomplete.

## Smaller full-video request succeeded — 2026-10-17

The owner ran the smaller-upload command in the host terminal. Its saved attempt records HTTP 200, request `01a14926-84e2-75f0-a4ca-293a1fc522f2`, started at 09:17:02.398 UTC and completed in 35.685807009 seconds including upload and response persistence. All 18,824,818 input bytes were streamed. Raw response and provider-specific normalized evaluation output are saved privately as `LOCAL-10-small-direct.response.json` and `LOCAL-10-small-direct.normalized.json`. Reimport verified the actual uploaded audio checksum, response identity, model provenance and duration, and reused the identical saved artifact without a new request.

The full result contains 8,755 words and no missing speaker assignments. Two words are explicitly unaligned because their provider start times are out of order: index 3682 (`that's`, 1223.6901–1224.09 seconds) and index 7917 (`now`, 2635.73–2636.0498 seconds). Raw values are retained; neither word was silently retimed. Quality remains `needs_review`; coverage is not proof of transcription or speaker accuracy. Itemised cost and provider GPU/processing time are not established by these files and remain unknown. This is a saved full-video result, but not yet integrated into the shared corpus contract. The two remaining inputs and existing coverage reviews still prevent Task 1.3 completion.

## Remaining two uploads prepared — 2026-10-17

Owner authorised processing the remaining videos the same way, with human review after the final video. Prepared LOCAL-11 as a 23,563,776-byte Opus file (3899.488 decoded seconds) and ADDED-10 as a 14,488,391-byte Opus file (2321.06625 decoded seconds). Reverified original sources and the lecture's recovered working-copy checksum, retained the initial audio delay, limited extraction to the source duration, and fully decoded each smaller file to check duration. Separate checksum-bound import requests and a private batch plan are in `outputs/deepgram-corpus/`.

Run `npm --prefix prototype run transcribe:deepgram:remaining` once in the host terminal. The new sequential batch runner preflights every input before any paid submission, saves each raw/normalized response, continues past `needs_review` statuses, and stops on request errors without retrying automatically. Existing valid responses are reused. TypeScript checking and all 20 Vitest tests pass. No request for either remaining input has been submitted by the agent; local network restrictions still require the host terminal for actual API calls. Review remains deferred as requested.

## Remaining batch saved successfully — 2026-10-17

The owner ran the batch to completion in the host terminal. Reimported both saved responses without network calls; actual uploaded-audio hashes, response identity, model provenance and durations validated, and identical normalized outputs were reused.

| Input | Request ID | HTTP | Request elapsed | Words | Untimed words | Missing speaker labels |
|---|---|---:|---:|---:|---:|---:|
| LOCAL-11 | 01a14941-dbeb-7be1-b642-f0e9215c88ac | 200 | 62.713299158 s | 8915 | 8 | 0 |
| ADDED-10 | 01a14942-d2d7-7400-bdbb-dbf28cfde1e5 | 200 | 27.161507577 s | 4777 | 0 | 0 |

Elapsed measurements include transfer and response saving; they do not isolate provider processing. LOCAL-11 has twenty detected speaker IDs, which are not a verified count of people. Its eight timing flags comprise one zero-duration word and seven out-of-order starts. ADDED-10 has two detected speaker IDs and complete field coverage. Neither result's accuracy or itemised cost is established by these checks. All nine videos now have saved full-video artifacts; common-contract integration and human review remain outstanding. The review guide is `review-guide.md`.

## Shared contract integration verified — 2026-10-17

The saved-only entry point in `stages/transcribe.ts` now integrates all three full Deepgram responses into the shared transcript schema and an indexed nine-video corpus, without paid requests or Python execution. It validates original sources, actual audio hashes, successful attempt/response identities, model provenance, measured duration and every result. Deepgram's word text, timestamps, speakers and review flags are unchanged; the provider-specific originals remain preserved. Unknown hosted internal-stage and GPU measurements remain null rather than masquerading as local measurements. All nine indexed artifact hashes and schemas were checked against the real files. TypeScript checking and all 23 Vitest tests pass. Human review of the flagged words remains pending.
