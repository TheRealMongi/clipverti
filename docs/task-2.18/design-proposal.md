# Task 2.18 — workspace screen designs

Status: owner-approved on 2026-12-11. Approved harness recovery applied; one rebuild and all 56 rerender cases passed. Task 2.18 design work is complete; production feature implementation remains in its assigned tasks. Original failed evidence is preserved.

PRD references: 1–4 (existing authentication/account), 10–11 (projects), 24–26 (progress, notification and failure), 45–50 (credits and payments), 56 (media retention), 63–64 (truthful copy and both themes), Section 6 (separate desktop/mobile experiences). Dependencies: approved tokens/components/shells; Task 2.17 iPhone coverage temporarily deferred by owner, not certified.

## Existing approved screens

Reuse Task 2.6 login including Google and explicit account linking (docs/task-2.6/login-design.svg), Task 2.8 account/deletion (docs/task-2.8/account-delete-design.png), Task 2.13 installation/offline patterns, and actual shared navigation/theme controls. No redesign or invalidation of earlier approvals. Login validation, expired codes, linking errors and account deletion recovery retain their existing tested behavior. The desktop and mobile variants in those artifacts remain the reference.

## New screens

| Screen/state | Desktop | Mobile | Controls |
| --- | --- | --- | --- |
| Projects | Wide rows, source metadata, textual state, clear Open action and name search | Stacked source/status rows, full-width Open action | Card, Input, Label, Badge, Button |
| Processing | Narrative progress beside a source/credit summary | Source summary then one-column narrative | Card, Progress (indeterminate), Badge, Button |
| Ready | Source, actual credit use and deletion dates, Review action | Stacked summary, full-width Review action | Card, Button |
| Failed processing | Explicit release/no-charge notice, saved project, retry | Same recovery with thumb-reachable full-width action | Alert, Card, Button |
| Credits / buy pack | Available/held balance, three pack columns, activity table | Balance stacked; pack rows showing amount/price before full-width buy action; wrapping activity text | Card, Table, Button |
| Insufficient credits | Required, available and shortfall shown before pack choices | Same arithmetic in compact rows, stacked packs | Card, Alert, Button |
| Payment pending | Confirming status; do not pay again; return to Credits | Single column; full-width return | Card, Alert, Button |
| Payment cancelled | No credits added; choose a pack again | Single column with full-width action | Card, Button |
| Empty Projects | Purpose and New project action | Focused single-column invitation | Card, Button |
| Loading | Skeleton shapes corresponding to project rows | Matching stacked rows; readable loading status | Skeleton |
| Load error | Retry with saved work reassurance | Full-width retry | Card, Button |
| Not found / unavailable | Neutral copy that does not reveal another user's project | Same privacy-preserving copy | Card, Button |
| Offline | Reconnect, retry, no private videos promised offline | Same concise state above bottom tabs | Card, Button |
| Session ended | Sign in again with return intent preserved at implementation | Same; existing login flow follows | Card, Button |

The review index under each screen is design tooling, not product navigation. All records, dates, balances and activities are synthetic. No video, checkout, upload or auth request is sent by the mockups. Review/editor, upload/platform controls and legal screens are designed in their own tasks; this packet does not implement or bypass Tasks 3–6.

## Interaction and truthfulness contract

Progress text is driven by real stage transitions when implemented, with no default percentages or fabricated remaining time. Announce stage changes politely without repeated chatter; indeterminate progress is not a made-up completion percentage. Return to Projects does not cancel work. Do not offer a fake Cancel control before cancellation exists. Ready notification links to the actual result. Email/push require their existing consent conditions and implementation.

Credits show available versus held distinctly. The synthetic example starts at 60 purchased, holds 32, leaving 28 available; the earlier 18-credit hold/release net to zero. Failed work releases held credits. Starting a 32-credit project with only 28 available is blocked, showing a shortfall of 4. Purchases update balances only after verified payment events; payment-pending must not credit optimistically or encourage duplicate purchases. A successful return shows confirmed amount, balance and return-to-project action only after ledger confirmation. Purchase/refund/spend/hold/release/empty/loading/error rows use the same activity pattern; failures never masquerade as a zero balance. Purchase receipts remain provider-managed.

Prices use the owner's Task 1.11 draft decision: $19/60, $35/180, $65/360, USD before applicable tax. No “best value” badge, unsupported discount, profit promise, trial entitlement or checkout-provider branding is invented. Trial allowance/expiry still require their scoped decisions. Task 6.1 must choose the launch country/provider before actual checkout; Task 6 remains gated. Buying credits returns to the saved project for a deliberate start, never silently starts processing.

Retention dates in Ready are illustrative. Production must read configured expiry dates from actual media records, distinguish already-deleted source/clips, disable inaccessible media actions and offer a new upload when needed. Do not promise a fixed retention period from these sample dates. Upload-rights confirmations retain their separately approved interim policy. Expired/removed projects use unavailable/empty-state patterns without exposing another user's data.

Desktop uses shared top navigation; mobile uses the real separate bottom tabs and safe-area spacing. No new fixed bar is added to browsing-only screens. Keyboard focus remains visible; standard controls use installed shadcn components and actual semantic tokens. Both themes share markup. Live copy must move into en.ts when implemented; design-only text in this packet is not production copy infrastructure.

## Reference direction

Owner-confirmed option B with existing Inter, semantic contrast-safe blue/neutral tokens, rounded panels and capsule actions. Both stitch_bold_creative_landing_page folders inform spacing, hierarchy and surface treatment only. Their CDN, outdated logo, marketing claims and broken switches are not copied. See docs/task-2.10/design-inspiration.md for the retained audit.

## Review and exit

After fixing the design-only theme initialization and control sizing, render all 14 states at desktop 1440px and phone 390px in Light/Dark. Inspect Projects, Processing and Credits screenshots and layout checks. Present the local gallery and approval question. Stop after that review packet; do not start Task 3 or build product routes without approval. Owner approved this design packet on 2026-12-11; iPhone remains explicitly deferred under Task 2.17.
