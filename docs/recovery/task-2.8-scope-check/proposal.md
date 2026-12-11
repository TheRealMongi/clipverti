# Task2.8 read-only hosted scope-check correction

Owner explicitly approved the hosted destructive preview fixture. Rechecked exactly one named preview account with0projects/clips/confirmations/credit entries/jobs. Normal Google sign-in verifies expected owner. Added exactly one marked project/clip/confirmation and3owner+1control tiny text objects (177ownerbytes). No authenticated deletion request sent.

The final scope check ran through `wrangler d1 execute --file before.sql --json`. CLI exited0, but wrapper JSON parser failed because progress text precedes the JSON. Read-only inspection then found a second issue: SQL-file mode uses import execution and returns query execution metrics, not the SELECT count rows. The saved result reports success, rows_written0 and changed_dbfalse, but cannot establish the required counts. Do not infer expected counts from execution metrics.

Proposed helper-only correction:
1. Read the existing trusted before.sql; verify it contains only one SELECT statement. Invoke Wrangler through a Python argument list with `--command <same SELECT>` rather than --file. No shell interpolation of database values.
2. Parse a JSON root array after optional progress lines; require success:true and the exact count result shape. Reject import summaries, malformed output, failed queries or mismatched counts.
3. Assert projects1, fixture_projects1, fixture_clips1, fixture_confirmations1 and deletion_jobs0. Print only safe counts. Add offline reader self-tests for valid rows/progress-prefixed rows and rejection of import summaries/failure/malformed content.
4. If checks pass, resume the same already-approved preview deletion using existing fixtures. No duplicate fixture uploads/seeds, new user, broader target, extra emails or paid API calls. On failure stop.

No Worker/application/schema changes, rebuild or redeployment. This repeats only a read-only count query. Named preview account, fixture and production boundaries remain exactly as approved.

Resolved after owner approval: six offline reader cases pass; repeated only the trusted SELECT with --command; exact expected fixture counts verified. No rebuild/reseed/reupload. Approved preview typed-DELETE submitted once through UI and completed. Post-delete database read verifies owner rows gone, exact confirmation archived and completion receipt stripped of owner/session references; object readback follows.
