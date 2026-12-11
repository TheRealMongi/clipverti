# Task2.10 labelled theme-transition diagnostic

Approved menu-settling snapshots applied hash-checked. Both390px light/dark component variants pass and have individual returned JSON receipts. Together with preserved desktop results, all four variants pass picker/selection/schema controls and dialog/alert-dialog/drawer/sheet focus-trap/Escape/return checks.44contrast pairs pass including new hover/link tokens.135unit tests/lint/format/types remain passed.

The separate theme-behaviour runner ends with `TimeoutError: page.waitForFunction: Timeout30000ms exceeded`. Its shared wait helper does not label a stage or capture the observed state, and cleanup closes temporary contexts. No particular app defect is established.

Prepared test-only correction replaces that wait helper with a numbered5-second wait and completed-stage list. On failure it captures only local test theme information: displayed choice/resolved theme, device dark preference, root dark class, before-mount theme and this test's appearance storage value (or storage-denied). It throws a structured diagnostic with target/stage/observed state. It does not change app code, set expected state, skip assertions or relax conditions. Exact original/replacement hashes and snapshot saved in files.json.

After approval apply this helper and run the theme runner once using the tracked local gallery and isolated headless Playwright. If successful continue the pending actual app build/local login-account integration checks; if failure, stop and use its labelled evidence to prepare the narrow correction. Preserve all completed component/unit/contrast work. No external API/email/upload/account mutation/paid usage/deployment. Close owned server/browser while waiting. Task2.10 remains unchecked, full objective/ITERATE gates unchanged. Await owner input per dev-prompt.md Error Recovery.

## Final status

Owner-approved recovery applied. Relevant strict/unit/component/theme/native screen and first-paint verification now passes. Final task review: docs/task-2.10/completion-review.md. Task checkbox awaits separate owner completion approval.
