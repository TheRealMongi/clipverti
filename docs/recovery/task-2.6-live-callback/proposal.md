# Task2.6 live callback diagnostic

## Observed

Production credentials privately verified0600, valid shape and distinct from preview; no values printed. Closed saved-credential dialog. Added only sandiledlmn@gmail.com as Google test user; publishing remains External/Testing. Data access console shows no declared sensitive/restricted scopes. Preview actual Google chooser and consent succeeded, requesting email address only. Returning to app shows generic Google failure. Session/status both401. Aggregate preview D1 after return: states0, identities0, users1, active_sessions0. Existing user predates this attempt; no Google identity/session created. Root cause not established; state was consumed, but token exchange, verification or persistence may have failed. No production changes or second login attempted.

## Proposed bounded recovery

1. Add preview-only, flag-gated diagnostic events with a fixed allowlisted stage/category: state validation/consumption, verifier decrypt, token HTTP exchange/HTTP status, token schema, JWKS/signature/claim validation, identity persistence, session confirmation. Never emit request URLs, code/state/nonce/verifier, credentials, tokens, cookie values, email, subject or raw error messages. Keep public errors unchanged and all security checks intact.
2. Test diagnostic allowlisting/redaction and production-disabled behavior. Run strict checks, targeted regression and one build. Deploy only preview diagnostic version after local checks pass.
3. Use a sanitizing tail reader that parses JSON in memory and emits only these allowlisted diagnostic events; discard request metadata and other logs. Do not dump raw wrangler tail/network traces.
4. Make exactly one fresh preview sign-in with the same owner account. If it fails, report precise safe failing stage/category and prepare its specific fix; no automatic further retry. If it succeeds, verify actual session/status/logout and disable preview diagnostics before production rollout.

No production migration/deployment, new credential creation, extra emails, paid APIs, public OAuth publishing or validation weakening in this recovery.
