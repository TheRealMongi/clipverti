# Task2.10 deferred roving-focus measurement correction

Approved focus-inside-menu correction ran once. It advanced past initial menu focus and stopped at `End did not focus System`. Installed @radix-ui/react-roving-focus source maps End to last and executes `setTimeout(() => focusFirst(candidateNodes))`. The test immediately asserts after keyboard.press, before this deferred focus operation is guaranteed to run. No product source defect established.

Prepared test-only snapshots for full and remaining runners: bring the first test tab to the foreground (it follows a two-tab check), wait until initial focus is on a real radio item inside the menu, press End, wait up to5seconds for System to actually own focus, retain the existing exact focus assertion, then press Enter and retain exact choice/resolved-state assertions. The waits observe browser state; they never call focus on System, mutate app state, sleep for a fixed interval, relax assertions or change app/library code.

After approval verify/apply hashes and run remaining-only theme checks once. Preserve stages1–7, all4component variants,44contrast pairs and135unit/strict-check results. If passed continue pending actual app build/local login/account verification; otherwise stop with diagnostic. No new provider/API/email/upload/account operation/paid usage/deployment. Owned test processes closed while waiting. Task2.10 remains unchecked. Await owner input under dev-prompt.md Error Recovery.

## Final status

Owner-approved recovery applied. Relevant strict/unit/component/theme/native screen and first-paint verification now passes. Final task review: docs/task-2.10/completion-review.md. Task checkbox awaits separate owner completion approval.
