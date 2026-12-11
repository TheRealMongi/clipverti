# Task2.10 keyboard theme-selection check recovery

The approved labelled diagnostic executed exactly once. Waits1–7 passed: initial system/dark, device change to light, explicit Dark, persisted reload and retained explicit choice, second-tab Dark and cross-tab Light. Stage8 timed out waiting for system:light; observed choice/root/storage all remained light with device preference light. This locates the failure in the test's keyboard System-selection sequence, not earlier theme persistence/synchronization.

The sequence waits only for menu visibility before sending End/Enter. Prepared test-only correction waits for actual keyboard focus inside the open menu, then presses End and asserts that System owns focus before Enter. Preserve exact resulting choice/resolved-state assertions. No programmatic focus of System, no pointer fallback for this check, no relaxed threshold or app code change. Failure will distinguish missing initial focus, failed End navigation or failed selection.

Two exact snapshots: update the full runner for future use; create a remaining-only runner that primes the previously verified Light state, then runs keyboard System choice, per-device cross-tab System resolution, meaningful storage-clear transition (Dark to System on the receiving tab), and denied-storage startup/current-choice handling. Retain original numbered diagnostics. Do not replay waits1–7 or component/unit suites.

After approval verify/apply hashes and run the remaining-only diagnostic once in a tracked local gallery/isolated headless Playwright. If it passes, continue pending app build and local login/account integration checks; otherwise stop with labelled failure. No product/dependency changes, live data, external API/upload/email/paid usage or deployment. Stop/close owned test processes while waiting. Task2.10 remains unchecked; all4 component variants,44contrast checks and135unit tests/strict checks retained. Await owner input per dev-prompt.md Error Recovery.

## Final status

Owner-approved recovery applied. Relevant strict/unit/component/theme/native screen and first-paint verification now passes. Final task review: docs/task-2.10/completion-review.md. Task checkbox awaits separate owner completion approval.
