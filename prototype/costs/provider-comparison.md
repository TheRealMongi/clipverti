# Task 1.10 provider comparison — measurement plan and current evidence

Latest measurements: all nine [Modal source analyses](modal-analysis-results.md) are verified, with $0.06877241 reported app usage; the three [Deepgram request receipts](deepgram-billing-report.json) total $0.663. The [Modal ASR sample](modal-asr-results.md) and native rendering sample retain their narrower scope. Full-job costing remains incomplete; earlier checkpoints below are historical.

The approved [small-payload startup trial](modal-startup-results.md) completed: 4.708153 seconds cold request-to-readiness and 0.717683 seconds for the immediate warm repeat on the same initialized A10G worker. Library/model setup measured 2.093432 seconds. Reported app usage is $0.00069897 under its $0.10 ceiling; the app is stopped. These measured readiness intervals exclude app/image preparation and retain network/scheduling overhead; they are not pure boot time or a latency distribution.

## What is measured already

The [cost log](cost-log.csv) contains one row for every permitted source. It records source minutes, saved transcription elapsed time, recorded GPU seconds, and the aggregate elapsed/CPU/GPU time of the technically supported render subset. It intentionally leaves an observed provider charge blank where the saved artifact has no billing receipt.

Two transcription approaches have real corpus evidence:

| Option | Corpus evidence | Measured latency | Cost evidence | Limitation |
| --- | --- | --- | --- | --- |
| Local WhisperX with alignment and diarization | LOCAL-04, LOCAL-05, LOCAL-07, LOCAL-09, LOCAL-08, ADDED-06 | 14,534–23,838 seconds per source on the recorded local machine | GPU seconds are recorded as zero because this was not a metered GPU run | Does not establish cloud GPU throughput, cold-start time, or cost. |
| Deepgram Nova-3 batch with diarization | LOCAL-10, LOCAL-11, ADDED-10 | 27.16–62.71 seconds from streaming upload start to response | Provider request receipts: $0.21363, $0.28167, $0.16770; total $0.663, saved in `deepgram-billing-report.json` | Includes upload/network time and has no cold-start metric. Usage cost does not prove cash payment or future pricing. |

Correction: the earlier $0.26/audio-hour estimate came from Deepgram's Amazon SageMaker documentation and cannot establish the price of these direct API requests. Those estimates have been removed from the cost log pending verification of the account's applicable API rate and actual usage receipts. The saved response metadata identifies `general-nova-3` for the three Deepgram sources.

2026-11-23 update: actual usage receipts for all three saved requests are now verified against request IDs, response hashes and duration. The observed values above supersede the missing-receipt status; no catalog estimate is substituted. Deepgram documents per-request usage cost in `response.details.usd` under its [management request endpoint](https://developers.deepgram.com/reference/manage/requests/get).

### Observed transcription usage samples

| Sample | Provider usage cost | Audio processed | Observed usage cost per audio minute | Included scope |
| --- | ---: | ---: | ---: | --- |
| Three successful Deepgram requests | $0.66300 | 152.9676 minutes | $0.0043342512 | Saved Nova-3 requests with diarization, as billed by the provider. Excludes earlier experiments and other pipeline stages. |
| Successful Modal A10 first/warm ASR trial | $0.03006681 | 20 aggregate minutes (same 10-minute fixture twice) | $0.0015033405 | Faster-whisper ASR and app overhead. Excludes alignment and diarization; not a full-transcription substitute for the Deepgram sample. |

These are sample usage ratios, not future rate guarantees or a controlled same-input accuracy/cost comparison. The scopes differ. Failed Modal ASR attempts cost an additional $0.00291958 and are retained separately in `modal-billing-report.json`; they are not hidden in the successful-sample ratio. None of these figures is a complete Clipverti job cost or a pricing/gate decision.

Historical overhead update: the initial 120-second LOCAL-05 Deepgram development excerpt has a verified $0.00867 usage receipt in `deepgram-historical-trial-billing.json`. The four saved Deepgram requests together total $0.67167, while the full-source three-request ratio above stays unchanged. Historical selection qualification/rejected-response usage and copied-file exclusions are documented separately in `selection-history-results.md`; they are not pooled into production sample totals.

## GPU-provider desk comparison — not an empirical benchmark

| Provider and comparable configuration | Published metering / price | Published cold-start information | What remains to measure before selection |
| --- | --- | --- | --- |
| Modal A10 Function | $0.000306/GPU-second; CPU and memory bill separately | Containers boot in about one second, but model import/load can extend readiness from seconds to minutes | Cold invocation to response-ready, warm invocation, billed GPU/CPU/memory seconds, render/transcribe throughput, and outcome on the exact Clipverti image. |
| Runpod Serverless 24 GB class (L4/A5000/3090) | $0.75/hour, per-second billing | Runpod advertises FlashBoot under 200 ms; its own published benchmark also reports a long-tail full-worker boot of about four minutes | The same cold/warm/billing/throughput measurements on the exact image; availability and pricing vary by GPU/region. |

Sources checked 2026-11-16: [Modal pricing](https://modal.com/pricing), [Modal cold starts](https://modal.com/docs/guide/cold-start), and [Runpod Serverless](https://www.runpod.io/product/serverless). Provider claims are not substituted for a Clipverti measurement.

## Required controlled benchmark

The owner has deferred the second GPU-provider comparison and approved proceeding with existing Modal credits. Task 1.10 remains partially complete while stage-cost evidence is gathered. The deferred comparison must be carried into the later pricing and gate assessment as an outstanding limitation. The initial Modal trial uses one 10-minute permitted excerpt:

1. Measure cold request-to-ready and cold wall-clock completion; wait for scale-to-zero or otherwise confirm a cold worker first.
2. Measure an immediate warm repeat.
3. Save provider usage/billing receipts, GPU/CPU/memory seconds, transcript output identity, and rendered output identity.
4. Record only actual billed charges in `cost-log.csv`; catalog prices remain estimates.
5. Do not use production source material or submit a model/API request beyond this approved test without explicit owner authority.

Modal is the authorized provider for the initial measurements. Runpod and other second-provider trials are deferred by the owner. Published rate and startup claims above are historical desk research and must be rechecked before any later comparison.

## Prepared fixture

The permitted first ten minutes of LOCAL-04 has been extracted locally as a 16 kHz mono WAV for a controlled transcription-only trial. Its exact source/audio identities and evidence requirements are in `gpu-benchmark-fixture.json`; status is `prepared_not_submitted`. The fixture is 600 seconds, 19,200,078 bytes, and SHA-256 `b193ee5dd0396881c18d07ab30981d1ba7f6f57688778fae473999d6ed09b659`.

## Authorized Modal trial started

The owner approved use of existing Modal credits and deferred a second provider. The installed Modal 1.4.3 CLI authenticated to workspace `sandiledlmn`. `modal-transcription-benchmark.py` starts an ephemeral application, validates the fixture and existing model asset hashes, and makes exactly two speech-recognition calls with `medium.en` on A10. It records client and initialization timestamps, checks whether the second call reuses the first container, and saves outputs with exclusive creation. Each call has a 600-second timeout and no configured retry. A saved attempt prevents accidental automatic resubmission after interruption. Syntax validation passed.

Run: https://modal.com/apps/sandiledlmn/main/ap-wtpYSOZvmuaeH91ldTLN5w. Initial image: `im-WgpHjFj7Osg1STPMFEnDH1`. The image build is in progress; no latency, billing, or full-stage success is claimed yet. This trial covers ASR only; alignment, diarization, analysis and rendering remain to be costed.
