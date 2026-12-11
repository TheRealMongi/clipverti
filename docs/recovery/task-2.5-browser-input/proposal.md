# Task2.5 browser code-entry diagnostic

Strict lint/format/typecheck and35 tests pass (61600); Workers build passes (57844). Local runtime28014 starts successfully. First Playwright run times out waiting for signed-in heading in desktop/light variant after the invalid-code check. No later matrix variant was completed.

Read-only evidence: page still contains111111, invalid-code message and enabled Continue. Console shows two mocked400 verify responses (plus expected401 session checks). Both backend tests and UI entry/error checks pass; success-path browser validation has not passed. Root cause is not yet proven; do not label this only a fixture issue or claim real sign-in working.

Prepared diagnostic changes test input only: replace the second programmatic fill with SelectAll/Backspace and real sequential typing, wait until the actual input reads123456, record mock verify payloads and assert submitted code matches. All payloads are synthetic fixtures. Keep existing backend mock and all assertions. No application source, validation, provider call or security change.

After approval apply hash-bound snapshot, resume local-only runtime and run this bounded diagnostic/matrix once. Stop at first failure and preserve current DOM/submitted payload evidence. If success, inspect desktop/mobile theme screenshots and finish remaining appearance/accessibility checks. No live email, new key, remote migration/deployment or spending.

Wait for owner input under dev-prompt.md Error Recovery. Task2.5 remains incomplete.
