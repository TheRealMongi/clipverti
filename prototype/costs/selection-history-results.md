# Historical selection evidence inventory

The read-only inventory scanned every saved `attempt-N-response.json` wrapper under `prototype/outputs/selection`, including old qualification and revised-request folders. It verifies response-text hashes and records each file/request-metadata hash. It does not query provider accounts, send inference requests or alter accepted artifacts.

| Evidence | Count |
| --- | ---: |
| Saved wrapper files | 184 |
| Response observations after alias removal | 152 |
| Observations with provider response IDs | 150 |
| Identifier-less error observations | 2 |
| Duplicate evidence files excluded | 32 |
| Observations belonging to accepted chains | 146 |
| Additional historical observations | 6 |

Provider response IDs identify copied responses even when wrapper metadata differs. Repeated IDs must agree on payload hash, status, usage and provider. Different IDs are kept separate even when body content matches. Without an ID, only byte-identical wrappers are collapsed; the resulting groups are evidence observations, not proven unique billable requests. All 146 accepted-chain attempts are distinct under these checks, so their existing usage totals remain valid.

The six additional observations comprise three OpenRouter qualification responses (LOCAL-08), two discarded Groq responses (ADDED-06) and one Groq HTTP429 (ADDED-06). The five successful responses add 11,860 known prompt tokens and 3,401 known completion tokens. Known totals across the scanned history are therefore 414,095 prompt and 71,180 completion tokens. The HTTP400 already present in the accepted chain and the historical HTTP429 have no token usage; no full-history token total is claimed.

Nineteen responses explicitly report cost 0: sixteen in accepted chains and three qualification responses. The other 133 observations have no per-response USD amount. These missing measurements do not establish a charge or a zero invoice. Per-source accepted-chain totals remain separate from experimental overhead. In cost-log.csv, LOCAL-08's historical-extra selection USD field is 0 for its three observed qualification responses; ADDED-06's field stays blank because its three extra observations lack billing amounts.

Evidence: [summary and hash](selection-history-summary.json), full immutable `prototype/outputs/costs/selection-history-inventory.json`, and the [accepted-chain reconciliation](selection-usage-results.md). This inventory is limited to the saved wrapper store, not account-wide billing or every terminal/browser health check. Unrecorded/abandoned external requests cannot be assumed free.

Strict TypeScript checking and 14 targeted accounting tests pass. Both full-corpus audit commands replayed with identical immutable output. Accepted-chain accounting now also rejects a provider ID or identifier-less wrapper copied under another path, preventing token/cost double counting.
