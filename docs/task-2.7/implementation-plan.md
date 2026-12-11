# Task2.7 authorization boundary — PRD §4 Req3, §7.4/7.5

D1 is SQLite-based; it has no PostgreSQL-style native row-level security policies. Enforce ownership in the application query boundary.

Scope: backend authorization only; no new screen or product endpoint. Derive an opaque runtime-checked principal only from existing validated session cookie. Database client stops accepting arbitrary user IDs. Each resource SQL operation checks both owning user and still-active session; mutation methods also require a write HTTP method and exact configured Origin. No generic raw SQL method, owner reassignment, or credit-ledger mutation API.

Project/clip lookups, bounded listings, credit aggregate, project creation/title changes and clip review status updates use fixed prepared SQL. A single returned row is safe only if ownership and session predicates match. Cross-user/missing resources share a generic not-found result/error; no existence leak. IDs and mutation bodies validated with schemas.

File boundary checks owned project then canonical users/{userId}/projects/{projectId}/ namespace, validates object-key segments and invokes a caller-supplied storage/signing operation only after authorization. Read/write intents checked separately; no upload proxy, public media route or unsigned public URL introduced. Later upload/media routes must use this boundary; short-lived URL signing belongs to their tasks. Cross-service D1/R2 operations cannot be atomic, so authorization occurs immediately before invoking the operation.

Audit existing routes: only auth and health currently exposed. Auth enrollment, OTP lookup, OAuth state, rate counters and identity/session resolution are privileged authentication operations required before a principal exists; their scoped nonce/session predicates remain unchanged. No customer project/media endpoints currently bypass the new boundary.

Tests use actual SQLite migrations and distinct users/sessions/projects/clips plus in-memory storage operation callbacks. Attack cases: user-ID header spoof, forged principal, guessed other-user IDs, list/aggregate isolation, SQL/ownership-field injection, cross-user updates, parent/child mismatch, source reference/file namespace mismatch, traversal/encoded keys, cross-origin writes, session expiry/revocation and deleted owner. Positive controls prove legitimate reads/writes/file operations work. No live data/service calls needed.
