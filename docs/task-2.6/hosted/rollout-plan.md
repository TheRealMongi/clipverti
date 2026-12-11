# Task2.6 rollout

Scope: additive Google authentication only, under existing owner instruction to execute the remainder of2.6. Preserve email/session keys and all media/DNS/billing resources. Google Auth Platform remains External/Testing; no public publish, paid APIs or extra emails.

Validated locally: all72 tests, workspace lint/format/typechecks, Workers build and six browser variants. Latest change is provider brand cascade precedence, verified actual colours/font/hover.

Preview first: apply0003_google_auth.sql to clipverti-preview, add only GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET from private600file, enable flag and deploy saved build. Run no-email/no-token-exchange hosted preflight then real provider roundtrip using owner's signed-in account with explicit consent. Do not print callback codes, cookies, tokens or secret values. Stop on failure; preserve prior versions for rollback.

Production next, only after preview passes and distinct production credentials privately saved: same additive migration, only Google secrets, enabled flag and same build, production preflight/provider check. Rollback uses previous deployed version; additive tables may remain without affecting email sign-in. Do not delete existing user records.

Actual email-account linking is covered by SQLite access/concurrency tests and mocked UI; live linking may require a fresh owner-authorized email send if no existing email session is available. Never claim live linking evidence from mocks. Task completion requires honest evidence and owner approval before task checkbox.
