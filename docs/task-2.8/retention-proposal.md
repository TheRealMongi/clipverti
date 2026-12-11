# Task2.8 interim consent retention decision

PRD Req4 requires account and media deletion. Req56/OpenQuestion15 leaves upload-confirmation retention and its relationship to account deletion for lawyer review. dev-prompt.md says: "Until it is answered, keep them and ask the owner before deleting any."

The current ConsentRecord references User and Project with ON DELETE CASCADE. Deleting either currently destroys the corresponding confirmation. Account deletion must not rely on that cascade without a deliberate policy.

Recommended interim behavior, subject to owner approval:
- Delete the account's email/login identities/sessions, projects, clips, jobs, credit ledger and all media under its canonical storage namespace.
- Preserve only the complete existing upload-confirmation fields (record ID, original opaque user/project IDs, wording version, timestamp) in a separate restricted table with no cascading references. Do not add email, names or media to that archive. Copy and remove the original account rows atomically only after archive preservation is verified.
- Keep these confirmations until a lawyer-approved retention policy is recorded. This is an interim engineering behavior, not a legal conclusion or a final retention period. Public launch remains subject to Task6.10 review.
- The deletion confirmation must disclose that upload-rights confirmations are retained separately. Do not claim "all data deleted".

Alternative: block account deletion when confirmations exist until policy is settled, while allowing deletion for accounts without confirmations. This preserves records but delays the user's deletion request.

This proposal authorizes no deletion of real users or live media. Local synthetic fixtures can be deleted for tests. Actual hosted destructive verification requires an explicitly identified test account/data set.
