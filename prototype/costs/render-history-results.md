# Local render history accounting

Audited 177 native receipt observations across all nine sources: 128 original encode observations and 49 provenance-checked reuse receipts. The 47 published corpus index digests pass; 157 receipts match their recorded index hashes. Twenty standalone receipts have valid identity-derived filenames but lack a separate corpus-index hash anchor. All 177 corresponding media files are present; this accounting did not rehash or decode them.

| Source | Recorded encodes | Explicit reuses | Encode wall seconds | Encode CPU seconds | Reuse verification seconds |
| --- | ---: | ---: | ---: | ---: | ---: |
| ADDED-06 | 17 | 0 | 1045.515 | 2753.462 | 0.000 |
| ADDED-10 | 10 | 0 | 369.450 | 883.601 | 0.000 |
| LOCAL-04 | 35 | 20 | 2292.777 | 5396.178 | 151.125 |
| LOCAL-05 | 3 | 2 | 193.637 | 451.300 | 12.081 |
| LOCAL-07 | 12 | 8 | 792.269 | 1895.631 | 54.719 |
| LOCAL-08 | 18 | 9 | 1228.421 | 2976.595 | 92.336 |
| LOCAL-09 | 18 | 10 | 1118.456 | 2713.967 | 75.237 |
| LOCAL-10 | 8 | 0 | 561.696 | 1260.957 | 0.000 |
| LOCAL-11 | 7 | 0 | 415.436 | 1081.874 | 0.000 |

Totals: 8017.658 recorded encode wall seconds, 19413.564 encode CPU seconds and 385.498 explicit reuse-verification seconds. These are summed processing measurements, not the project's elapsed calendar time or a hosted bill.

Encoding observations are keyed by receipt evidence, not by the video hash. The 128 encode receipts produce 82 distinct media hashes: 46 separate encodes reproduce an already-seen output hash and still consumed processing time. Conversely, a reuse receipt carries the original encode's metrics; those copied metrics are not added again. Its origin checksum, direct-original provenance, compatible encoder identity and identical output payload must all match. Only its separately recorded verification time is added.

The store includes development trials, superseded versions and owner revisions. Its totals are kept separate from the saved 38-render pipeline subset and are not substituted for a standard production workload. The new `local_history_*` CSV fields retain that distinction. No accepted transcript, selection, media or quality score was modified.

Local worker receipts report GPU seconds 0 and billedUSD 0. Those fields do not establish cloud charges or electricity cost. Ordinary cache-hit verification has no separate timer in these historical receipts, and failed/interrupted encodes without receipts, source frame planning, compositing outside this store and other unrecorded work remain unmeasured. Their cost is not assumed zero. This is not a complete job-cost total.

Evidence: [summary and immutable output hash](render-history-summary.json), generated `prototype/outputs/costs/render-history-inventory.json`, and [cost log](cost-log.csv). Five targeted regression tests and strict TypeScript checking pass, covering separate encodes with matching video hashes, reuse metrics, duplicate-receipt rejection, origin checksum/adapter binding, changed output and nested reuse. No media worker or provider job was launched.

Task 1.10 remains unchecked. The prepared [small-payload startup measurement](modal-startup-plan.md) still requires approval for its new GPU calls and up to $0.10 of existing credits. No startup attempt has been submitted.

