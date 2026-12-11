# Selection iteration 01 — completed development pilot

The approved ADDED-10 lecture pilot completed on 2026-11-23. The one-time section-8 curl replay succeeded, and the remaining sections and ranking finished without another transport failure. All eleven sections and two ranking merges produced ten ranked proposals. The runner exited 0 and released its run lock; no further requests are running.

## Attempts and cost

| Measure | Final value |
| --- | ---: |
| Cumulative submitted attempts / approved limit | 15 / 32 |
| Saved successful responses | 13 |
| Preserved unknown outcomes | 2 |
| Conservative reservation / approved ceiling | $0.313344 / $0.75 |
| Known prompt / completion tokens | 41,925 / 5,868 |
| Known-token reference tariff valuation | $0.00980955 |
| Actual provider billing | Unverified |

Both unknown calls retain their full reservations even though their authorised replays succeeded. The known-token valuation excludes those unknown calls and is not an invoice. Successful prior sections were reused without resubmission. No additional permission, fallback, credit purchase or rendering service was used.

## Evidence and limits

The [completed audit](iteration-01/curl-recovery/completed-result-audit.json) records all responses, unknown intents, reservations, manifest bindings and proposal intervals. The [final result](../outputs/selection/iteration-01-curl/ADDED-10-sectioned-b8789e1bbf1f232201cb4728b99cf856b3745c4ed5db38e6ec394a766b9b386c/result.json) has SHA-256 `7aa8748a54aa16c751b19428a7298f20bf343ad60a85ffdaa01b92ef50d69e30`.

Audit verification covered source and input hashes, thirteen unique successful provider response IDs and child results, all fifteen reservations, both unknown intents, ranks 1–10, unique source intervals and 20–90-second durations. Strict TypeScript and fifty-two relevant tests passed for the execution implementation.

The result is `proposed_requires_snapping`: these are proposals, not finished clips. Next comes deterministic cut validation and concrete rendering/review scope. No new editorial Keep score is available. The frozen lecture baseline remains **3/10** and the original global benchmark remains **33/90**; this exposed development source cannot establish held-out improvement. The approved **iterate** gate remains in force and Tasks 4–6 remain gated.

Local validation subsequently completed: five candidates pass unchanged snapping, but only **four of ten** have native source-frame cuts inside the safe intervals. Five remain snapping flags; rank 7 is a native-frame flag. All ten remain in the denominator. This unamended batch therefore cannot reach six automatic Keeps; no editorial score is inferred. See [cut-validation report and actual passages](iteration-01-cut-validation.md). No additional API request or render was made. Next work is an offline sentence-aware selection correction and pre-ranking cut preflight, with any changed live trial requiring separately recorded scope.
