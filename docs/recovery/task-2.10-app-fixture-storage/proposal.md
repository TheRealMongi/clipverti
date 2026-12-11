# Task2.10 actual-screen fixture storage recovery

Approved startup-readiness wait passed remaining theme verification: keyboard System selection, per-device cross-tab System resolution, cross-tab storage clear and denied-storage startup/current-choice/device-change handling. Receipts saved in browser/themes-remaining-checks.json, combined with preserved earlier checkpoints. Actual Worker build85339 exits0; log build-output.txt.

Native local Worker starts with local DB/R2/assets; browser APIs are GET-only mocks. The first desktop/light app-screen check renders login/account then stops at `Account choice not remembered`. Inspection of the test finds context.addInitScript writes its original starting theme on every navigation/reload. After the check selects the opposite theme, reload runs this fixture initializer again and overwrites the user's saved choice. This invalidates the persistence check; no app persistence defect is established.

Prepared test-only snapshots for the shared runner and three per-width runners seed the starting theme only when the appearance key is null. Retain the original opposite-device setting, menu selection, reload, exact remembered-choice assertion and remaining checks. No forced expected state after selection, app changes, relaxed assertions, dependency updates or new build needed. Original/replacement hashes saved in files.json.

After approval apply snapshots and run pending actual login/account viewport/theme checks using the same successful build. Then run the already-planned delayed-script first-paint check. Stop on another failure. Preserve all completed component/theme/unit/contrast evidence; no full suite rerun. Browser API mocks block mutations; do not open deletion confirmation, request login email, upload, contact providers or deploy. Task2.10 remains unchecked; full objective/ITERATE gates unchanged. Owned local Worker stopped while waiting. Await owner input under dev-prompt.md Error Recovery.

## Final status

Owner-approved recovery applied. Relevant strict/unit/component/theme/native screen and first-paint verification now passes. Final task review: docs/task-2.10/completion-review.md. Task checkbox awaits separate owner completion approval.
