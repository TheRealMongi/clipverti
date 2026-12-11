# Task2.7 access review

Scope: current app source/route map, initial schema/migrations, session and auth handlers, new authorization boundary and database client. D1 is SQLite-based: ownership lives in scoped application queries, not native PostgreSQL RLS policies.

Verified source findings and remediation:

- Old db/client.ts accepted explicit userId arguments. These were only safe if every future caller supplied a trusted owner. No customer route currently called it. Replaced with session-minted opaque principal and runtime proof; request user IDs/headers cannot mint identity. Principal is bound to the exact database binding, preventing mixed-environment use even with coincident IDs/session hashes.
- Project/clip direct and list reads, project creation/title updates, clip review updates and credit aggregate all constrain the actual SQL operation to the authenticated owner and still-active session. Writes additionally require a write HTTP method and exact configured Origin. No owner-reassignment/raw SQL/ledger mutation method is exposed.
- Clip ownership is resolved through the parent Project. Source references do not grant file authority. withProjectFile verifies project ownership and canonical user/project key segments before invoking any trusted storage/signing callback. Guessing another key, traversal/encoding or mixing project IDs never invokes the callback.
- Existing exposed routes are email/Google authentication and health only. OTP enrollment, OAuth state consumption, rate counters and session/identity resolution are privileged authentication paths, needed before a principal exists. They retain their existing nonce, identity and token predicates; customer resource queries use the new principal boundary. No customer project/media route was found bypassing it.

Verification:23 new attack-focused SQLite tests and positive controls pass;110 total tests and full workspace lint/format/strict types pass. Missing/forged/duplicate/expired/revoked/deleted-owner sessions, forged/copied principals, mixed DB bindings, spoofed owner input, guessed IDs, list/credit isolation, ownership-field injection, hostile strings, cross-origin writes, revocation between preflight and SQL update and file-key attacks covered.

Limits: storage callbacks use in-memory test objects; no live R2 operation was made. Upload/signing/download routes are later tasks and must use this boundary. Authorization happens immediately before invoking storage/signing, but D1 and R2 cannot share an atomic transaction. No new screen, public data endpoint, live migration or deployment is introduced by this task. This review does not claim an account-wide Cloudflare audit or future-route coverage.

Future feature handlers: call authorize(request, env), pass its principal to createDatabaseClient(env, principal), and use only scoped methods for customer resources. Use withProjectFile before media operations or issuing short-lived signed URLs. Map AuthorizationError.status to localized errors; never include object details in denied responses. Never serialize the internal authorization context or session token hash.
