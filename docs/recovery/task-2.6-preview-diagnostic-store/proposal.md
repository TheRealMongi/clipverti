# Task2.6 temporary preview diagnostic store

## Observed

Owner-approved reader-only correction applied: WRANGLER_WRITE_LOGS=false, log-path override removed, child exit reported, trackedPTY,180s bound. Sanitizer self-test passes. Reader19559 still exits immediately with childExitCode1, zero events and no timeout. Exact transport/startup cause remains unknown; raw stderr was intentionally suppressed. No OAuth retry attempted. Stop condition from previous proposal honored; reader not restarted.

## Recommended bounded alternative

1. Create exactly one temporary preview-only table Task26PreviewDiagnostic (id, created_at, stage, category, optional http_status). Every value is reconstructed through the existing strict diagnostic schema. No email, identity, URL, request headers, state, nonce, verifier, code, token, credential or raw error text. No production table or migration.
2. In the callback handler, collect allowlisted events in memory only when APP_ENV=preview and GOOGLE_AUTH_DIAGNOSTICS=true. Flush sanitized events to that table before returning; if diagnostic persistence fails, preserve the auth result and public error without printing raw errors. Limit each callback to32 events and expire records after24hours. Keep existing signature/state/nonce/PKCE/session checks unchanged.
3. Test disabled-production/no-flag behavior, schema stripping, bounded persistence and failure isolation. Run strict/workspace checks, one build and preview-only deployment.
4. Use the original remaining single fresh Google sign-in retry. Read only stage/category/http-status columns from this temporary table. If callback fails, stop/report precise safe stage; prepare specific fix. If it succeeds verify session/status/logout. Never retry automatically.
5. Remove the diagnostic flag and temporary table after diagnosis is complete, before production rollout. No paid services, extra emails, new credential creation, public OAuth publishing or production changes.

This replaces the unreliable tail transport while retaining the same originally approved diagnostic content and the same one-attempt OAuth budget.
