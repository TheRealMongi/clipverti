# Task2.5 proposed hosted verification — not executed

Local implementation review: implementation-review.md; hash-bound checks/build/browser evidence: ui-local-verification.json. Prepare these actions for owner review:

1. In the verified new Resend account, create two send-only keys restricted to clipverti.com (preview/production). Capture directly to ignored local secret staging, then Workers per-environment secret bindings; never paste key/code/token in chat or save in source evidence. Generate separate random AUTH_SECRET values per environment. No upgrade, overages or broad key.
2. Apply tested additive0002_auth.sql to local/preview D1. Inspect schema and separation. Deploy saved build to existing preview Worker, activating its existing DB/MEDIA and required secrets. No customer media.
3. Send at most two real sign-in messages total to one owner-authorised recipient, through preview first. Confirm provider acceptance/delivery and complete actual code/session/logout check with user or authorised mailbox access. Do not read unrelated mail. Verify wrong/replayed/expired codes, unauthenticated access, Origin/method rejection,429/Retry-After and cookie flags without extra sends. Respect free100/day/3000/month; no upgrades.
4. Only after preview succeeds, migrate production D1 and deploy same verified build to app.clipverti.com with production-only secrets. Verify HTTPS/login/config and environment separation. Do not send another real email beyond total ceiling. Preserve versions/receipts, ask completion approval once all required checks pass.

If any failure, stop and preserve evidence under dev-prompt recovery rule. No launch, Tasks4–6 work, marketing email or new paid authority. Exact recipient is not yet known, so no send is authorised by this prepared document. Owner review is pending for this hosted scope; local changes are already implemented/checked.
