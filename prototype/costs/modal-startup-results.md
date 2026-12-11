# Modal small-payload startup result

The owner-approved two-probe trial completed with exit 0 in app `ap-O2uR5DHX7fz4JvQpDKy4lU`. Both raw receipts pass identity, runtime, timing and checksum checks. The second response has ordinal 2 on the same initialized worker as ordinal 1. No failure or watchdog event occurred. The app is confirmed stopped with zero live containers.

| Measurement | Seconds |
| --- | ---: |
| First readiness request round trip | 4.708153 |
| Immediate warm request round trip | 0.717683 |
| Library import on the worker | 0.421302 |
| Model construction on the worker | 1.672130 |
| Combined measured library/model setup | 2.093432 |
| Provider enqueue-to-start timestamp interval | 4.080852 |

This is a controlled small-payload readiness measurement after app/image preparation. No audio/video payload or speech recognition is involved. Request round trips include network, scheduling and SDK overhead; the first/warm difference is not relabelled as pure internal provider boot time. The provider timestamp interval includes queueing/initialization and does not isolate those components. The sample is one cold worker and one warm repeat, not a latency distribution.

Runtime: Python 3.12.1, faster-whisper 1.2.1, CTranslate2 4.6.0, CUDA 12.4.1 image specification, pinned medium.en revision `a29b04bd15381511a9af671baec01072039215e3`. Provider metadata identifies an A10G container. CPU and memory were capped at 2 cores and 8 GiB. Local pinned-model verification covered all four assets. Reviewed script SHA-256: `d35a5a402d33153f93f158c4d956b94badc3ef80daf33882710c767ebd4100e4`.

The provider reports **$0.00069897** app usage at the saved snapshot, below the approved $0.10 existing-credit ceiling. Reporting can lag; this is usage cost, not cash-payment or credit-allocation evidence. No billed GPU seconds are inferred from elapsed time or the dollar amount.

The earlier unavailable route was historical **FunctionCallList**. A read-only **TaskGetInfo** lookup succeeds when the container ID is already known from logs. It returned lifecycle timestamps for this completed container and the earlier successful ASR container. The earlier ASR enqueue-to-start interval is 3.960272 seconds. Those literal provider timestamp differences are retained separately from billed GPU/kernel time. This supplements the earlier missing-metadata evidence without rerunning ASR.

Evidence: [measurement summary and receipt hashes](modal-startup-results.json), [provider usage, stopped state and lifecycle fields](modal-startup-billing-report.json), raw private `prototype/outputs/costs/modal-startup-trial-v1/{attempt,first,warm,verification}.json`, and supplemented [earlier ASR timestamp evidence](startup-existing-evidence.json). No other app was stopped and no accepted transcript, clip or quality score changed.

The startup-readiness measurement is complete. Task 1.10 remains unchecked while the remaining cost evidence and requirement coverage are reconciled; no price, margin or go decision is established here.
