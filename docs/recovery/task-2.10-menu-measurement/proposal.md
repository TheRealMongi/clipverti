# Task2.10 settled menu measurement recovery

Approved Drawer autoFocus usage passed through all checks in both desktop themes. The original long batch ended with code143 before aggregate output, but wrote both desktop screenshots only after every per-variant assertion; hashes/source recorded in browser/desktop-partial-checks.json. No browser runtime errors found. Preserving these results, the remaining phone cases were split into separate runner files with identical assertions.

The first phone/light case stopped at `Theme touch rows too small`. Failed numeric dimensions were not retained. Subsequent read-only inspection confirms all three rows have actual height48px/min-height48px/offsetHeight48; menu transform none, zero running animations. The check samples geometry immediately after opening; a transient opening transform is consistent with the evidence but not proven the exclusive cause.

Prepared test-only snapshots wait until the menu's computed transform is none and its animations are no longer running before measuring rows. Preserve the same three-row count and >=48px assertion, all keyboard/focus assertions and the supported Drawer autoFocus configuration. No sleeps, forced dimensions, relaxed thresholds, hidden elements or product code changes. Original/replacement hashes for the shared runner and both per-phone runners are in files.json.

After approval apply exact snapshots and run only remaining390/light and390/dark cases, saving each result immediately. Preserve completed desktop checks. If successful, continue the already-authorized theme synchronization/storage and application-build verification; stop on another failure. Browser closed while waiting; local gallery command already ended143 with no error output, so a tracked fresh local server is needed for the approved continuation. No real account/API/upload/email/paid call or deployment. Task2.10 remains unchecked. Await owner input under dev-prompt.md Error Recovery.

## Final status

Owner-approved recovery applied. Relevant strict/unit/component/theme/native screen and first-paint verification now passes. Final task review: docs/task-2.10/completion-review.md. Task checkbox awaits separate owner completion approval.
