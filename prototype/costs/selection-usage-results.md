# Saved selection usage reconciliation

The read-only audit verified nine accepted selection chains and 146 saved attempts, including their saved corrections and one HTTP400 response. All parent/child/response hashes, source/transcript/analysis identities, response-text hashes, durations and cached-versus-raw usage values pass. No inference request was sent, and accepted selection artifacts were not modified.

Known usage is 402,235 prompt tokens and 67,779 completion tokens. Eight sources have complete token totals for their accepted chains. LOCAL-11 has 79,639 known prompt tokens and 12,418 known completion tokens, but one failed request has no usage data; its full-total CSV fields remain blank. New `selection_known_*` and `selection_unknown_*` CSV columns retain the lower bounds and missing-attempt counts explicitly.

Sixteen OpenRouter responses explicitly report cost 0. The other 130 attempts have no per-response USD amount. Missing amounts are not converted to zero, and no total selection bill is claimed. The audit covers accepted chains and their own correction/error attempts; abandoned qualification and historical experiments remain outside this reconciliation.

Implementation: `selection-usage.ts`. Seven regression tests cover unknown failed-request usage, known zero cost, duplicate paths, copied provider IDs under different wrappers, copied identifier-less errors, modified evidence, contradictory cached usage and stable replay. Strict TypeScript checking passes. Output is published atomically with exclusive creation; an identical existing report is reused, and a different report cannot silently replace it.

Run from the workspace root:

```sh
node prototype/costs/selection-usage.ts prototype/outputs/pipeline/corpus-a076fa96f300d2ab2eef01e6576314901bc7318a4e38bccd30de536035323e96.json prototype/outputs/costs/selection-usage-audit.json
```

[Summary and evidence hash](selection-usage-summary.json) link the immutable accepted-chain input and full per-attempt output. This is cost accounting; the frozen quality score is unchanged. Task 1.10 remains incomplete.
