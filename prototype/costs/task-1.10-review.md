# Task 1.10 owner review

## Delivered measurements

The cost ledger covers nine permitted sources, 394.279045 source minutes. Each row records transcription duration/runtime, local GPU seconds, analysis runtime, selection token evidence and render runtime for the supported rendered subset. Separate columns retain historical work and current-tariff selection reference values; neither is silently mixed into observed provider charges.

| Deliverable | Evidence | Assessment |
| --- | --- | --- |
| Stage measurements for every prototype video | `cost-log.csv`, nine rows; transcript, analysis, selection and render evidence linked per row | Recorded for the work actually performed. Local runs report zero GPU time; unknown hosted billed GPU seconds stay unknown. |
| Two transcription options | `provider-comparison.md`: six local WhisperX sources and three Deepgram sources | Compared with differing scope/hardware disclosed. This is not a controlled same-input hosted WhisperX-versus-Deepgram quality study. |
| GPU provider comparison | Modal trials plus historical provider desk research | Second empirical GPU provider explicitly deferred by owner; retained as follow-up. |
| Startup timing | `modal-startup-results.md` and bound first/warm receipts | 4.708153/0.717683 seconds on the same initialized A10G worker; excludes image/app preparation. |
| Provider usage reconciliation | `provider-usage-reconciliation.json` in `prototype/outputs/costs`, reproducible with `python3 prototype/costs/reconcile-billing.py` | Duplicate app/hour rows and duplicate Deepgram requests rejected; exact decimal totals checked against each saved report. |

## Known charges and calculated values

| Saved provider usage | USD |
| --- | ---: |
| Modal ASR, including failed trials | 0.03298639 |
| Modal rendering trials | 0.01195280 |
| Modal nine-source analysis | 0.06877241 |
| Modal startup trial | 0.00069897 |
| **Known Modal subset** | **0.11441057** |
| Three accepted full-source Deepgram requests | 0.66300 |
| Historical two-minute Deepgram trial | 0.00867 |
| **Known reported provider-usage subset** | **0.78608057** |

This total includes experiments, repeated fixtures and failures, while excluding missing provider rows and unknown charges. It is neither an account-wide invoice nor a production job cost. Reporting may lag. Dividing it by the corpus minutes would produce a misleading production cost per minute.

Separately, accepted selection usage is valued at the saved current public tariff: $0.091896000 known usage plus $0.020889600 reserved for one response missing usage. These calculated values are not included in the observed-charge total. Details and request checksum validation are in `selection-reference-costs.md`.

## Limits carried into subsequent work

Hosted ASR and rendering are samples, while actual original transcription/rendering included local CPU work. Hosted analysis covers every source, but the first four share one app bill; that bill is not arbitrarily split into observed per-source charges. Electricity, production storage/transfer, unrecorded failures and exact billed GPU/CPU/memory seconds are not established by these receipts. The interrupted analysis recovery has no reported usage row and is not assigned zero. The more detailed audit remains in `task-1.10-evidence-status.md`.

Task 1.10 measures the prototype work; Task 1.11 must still establish a defensible cost-per-minute model before draft pricing. It must label sampled extrapolations and allowances, or obtain additional measurements if needed. No production margin or complete hosted job price is proven here. The PRD's approximately twenty-video pricing sample remains a recommendation/open cost question; this pilot has nine. Req 52's production job-cost instrumentation remains relevant to later implementation.

## Proposed disposition

Recommend accepting Task 1.10's measurement deliverables with the already approved second-provider deferral and the limitations above, then evaluating cost-model adequacy in Task 1.11 before setting prices. A same-input full hosted transcription study and pure internal provider boot time were not additional explicit Task 1.10 requirements and should not create an indefinite benchmark loop.

Owner approved Task 1.10 completion on 2026-11-23 with these limitations and the second-provider deferral. Task 1.10 is checked complete. Task 1.11 may now assess draft pricing; no new processing or spending is authorized by this approval.

Validation: reconciliation's four money/deduplication tests pass; reference valuation's six tests and strict TypeScript check pass; the immutable nine-source selection report replay matches. Existing observed CSV fields remain unchanged after adding separate reference/reserve columns. Provider-report file hashes are saved in the reconciliation artifact.
