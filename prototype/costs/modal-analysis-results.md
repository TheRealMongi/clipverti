# Modal full-source analysis results

All nine source analyses are saved and verified. The approved five-source streamed recovery completed successfully; the earlier four checksum-verified results were preserved.

| Source | Native analysis seconds | CPU seconds | Client seconds | Reported app usage USD |
| --- | ---: | ---: | ---: | ---: |
| LOCAL-04 | 98.611 | 298.300 | 360.954 | shared group |
| LOCAL-05 | 101.653 | 295.920 | 320.965 | shared group |
| LOCAL-07 | 78.161 | 216.900 | 352.409 | shared group |
| LOCAL-09 | 116.963 | 358.910 | 438.559 | shared group |
| ADDED-06 | 130.644 | 361.420 | 532.415 | 0.00651339 |
| ADDED-10 | 43.926 | 109.630 | 198.732 | 0.00229708 |
| LOCAL-08 | 155.074 | 482.640 | 706.046 | 0.00859076 |
| LOCAL-10 | 156.762 | 496.320 | 605.541 | 0.00865688 |
| LOCAL-11 | 427.981 | 1068.000 | 1170.111 | 0.01933046 |

Reported app usage totals **$0.06877241**, below the approved cumulative $1 analysis ceiling. The first four sources share a $0.02338384 app total; it is not repeated or allocated as an observed per-source bill. Hourly rows for the same app are added exactly. Billing snapshot: 2026-11-23 07:37:00 UTC. Provider reporting can lag; the interrupted recovery has no app-usage row and is not assumed to have a zero invoice. Storage costs and billed CPU/memory resource seconds are not exposed by this snapshot. Usage cost does not establish cash payment or credit allocation.

Native wall times exclude source transfer and some wrapper/provisioning overhead. Client times include upload and return latency, but exclude initial local source hashing and app initialization. They do not measure standalone cold-start time. All analysis runs use CPU processing (recorded GPU seconds = 0). These are analysis-stage measurements, not complete job costs.

The recovery used one private staged source at a time. The five remote JSON payloads were downloaded and compared with the corresponding local receipts (excluding the client-only timing field); all match. Source staging was empty after the final cleanup. Original attempt markers remain preserved. No original accepted transcript, selection, clip, or quality score was changed.

Observed uploader peak for the largest file was 800,452 KiB RSS (about 0.8 GB), with a 2 GiB local address-space limit. This replaces the whole-video bytes argument that previously reached approximately 4.9 GB RSS. The final app has no live containers, and host available memory was approximately 4.4 GB at verification.

Evidence: [strict nine-source artifact audit](modal-analysis-final-audit.json), [remote persistence and cleanup proof](modal-analysis-remote-checkpoint.json), [provider usage rows and app/source mapping](modal-analysis-billing-report.json), [cost log](cost-log.csv). Validation covers full timeline partition, sampling coverage/counts, detector settings, worker/model/source/transcript identities, bounds and measured runtime consistency.

Task 1.10 remains unchecked. Complete hosted transcription with alignment/diarization, full-corpus rendering cost, rejected/failed-work accounting and isolated cold-start measurements remain limitations in the [evidence audit](task-1.10-evidence-status.md). The owner-deferred second-provider comparison is retained as follow-up. No prices, margin claim or go decision is inferred.

