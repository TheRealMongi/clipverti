# Modal ASR measurement

Approved v3 trial completed with exit code 0: https://modal.com/apps/sandiledlmn/main/ap-lHYpz5Uc2buytF8DKOiifx.

Input: first 600 seconds of LOCAL-04, fixture SHA-256 `b193ee5dd0396881c18d07ab30981d1ba7f6f57688778fae473999d6ed09b659`. Model: medium.en revision `a29b04bd15381511a9af671baec01072039215e3`, faster-whisper 1.2.1, CTranslate2 4.6.0, CUDA 12.4.1, A10, float16, beam size 5, word timestamps, VAD disabled.

| Measurement | First call | Warm call |
| --- | ---: | ---: |
| Client wall seconds | 64.151104 | 48.563444 |
| ASR handler wall seconds | 20.267533 | 19.482306 |
| Words returned | 1,451 | 1,451 |
| Audio duration seconds | 600 | 600 |

Both calls used container UUID `94c4ab0f-3d52-4e18-ad23-7eb1fdd5dae9`. Initial model load took 1.505386 seconds. First-call wall time includes provisioning, transfer, runtime overhead and processing; it is not a standalone cold-start measurement. Image construction and local hashing occurred before timing. Handler time is not billed GPU time. Actual provider billing, including earlier failed attempts, remains unverified.

Verification checked duration, word count, finite bounded word timestamps, identical container identity, explicit warm reuse, and successful process termination. Transcription accuracy has not been independently scored. Speaker labels, alignment, vision, rendering and end-to-end cost require further measurement.

First response: `prototype/outputs/costs/modal-asr-trial-v3/first.json`, SHA-256 `e013f248a67823c739522562a1dcf6ec8bc669b3b96d7163dfa7e7e772263d41`.

Warm response: `prototype/outputs/costs/modal-asr-trial-v3/warm.json`, SHA-256 `cde0cf364147b7bcaa8bf2308eccc45620f38b745a7625c31d77750a2ab98e95`.

Task 1.10 remains incomplete pending remaining stage measurements and billing. The second GPU-provider comparison is deferred by the owner.

## Provider billing check

The Modal CLI billing report for 2026-11-22 reports $0.03006681 for the successful v3 app, $0.00089148 for the original startup failure, and $0.00202810 for the decoder failure. Total reported usage cost is $0.03298639. Exact returned rows are in `modal-billing-report.json`. This supersedes the pending provider-cost statement above for these three apps. Per-call billed GPU seconds and credit allocation are not exposed by this report.

The successful app processed 20 aggregate audio minutes across its two calls. Its reported total divided by those minutes is $0.0015033405 per audio minute for this specific repeated ASR trial. This excludes other processing stages and must not be used as a complete job-cost estimate or assumed full-corpus performance.
