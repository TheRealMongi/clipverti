# Task2.6 fresh token verification clock

## Evidence

Approved temporary preview diagnostic store passes all83 tests and workspace checks, builds and deploys successfully as0a10bdf2-ec7e-4206-9801-7dc46c5524b9 (startup264ms). Original single retry used exactly once. Stages: state ok; verifier ok; token_exchange ok; token_schema ok; identity_verification claims; callback failed. No further OAuth attempt. Production unchanged.

Source records callback-start `now` before token exchange and later passes it to verifyGoogleToken. JWT verifier maxTokenAge also rejects iat after that supplied clock. Synthetic offline reproduction with installed JOSE: token issued2s after callback start is rejected with ERR_JWT_CLAIM_VALIDATION_FAILED/iat using old time, accepted with fresh time. Zero external requests. This establishes a code defect consistent with the observed live category; current sanitized data does not identify which live claim failed.

## Proposed correction and bounded validation

1. In the real exchange path, pass clock() at identity verification time instead of callback-start now. Preserve five-minute state expiry, PKCE, nonce, issuer, audience, azp, signature, required claims, expiration and maxTokenAge. No clock tolerance or rule relaxation.
2. Add a regression test with a simulated delayed token response proving verification receives post-exchange time, plus real signed-token checks for the old/fresh timestamp scenario. Keep invalid/expired/future-iat coverage.
3. Add an optional fixed allowlisted claim-name diagnostic (iat/nbf/exp/iss/aud/sub/nonce/email/email_verified/other) on JOSE claim errors so another failure can identify the check, never the claim value or raw error.
4. Run checks and one build, deploy only preview, and make exactly one newly authorized owner sign-in attempt. If successful verify actual session/status/logout and disable temporary diagnostics/clean temporary table before production rollout. If unsuccessful stop with safe diagnostic result; no automatic retry.

No new credentials, extra emails, paid APIs, public OAuth publishing, production changes or validation weakening in this correction. The prior retry budget is exhausted; this proposal asks for one additional attempt after the concrete fix.

Resolved2026-12-10 after owner approval:87 checks/tests pass, build/deploy07edd0c8-7384-4814-851b-f9ea5041d04d. Exactly one new preview retry succeeded; all diagnostic stages ok, session/connected checks200, logout then401. No validation rules relaxed. Temporary diagnostic cleanup in progress before original production rollout.
