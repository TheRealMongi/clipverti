# Task 2.13 — direct lifecycle snapshots within the existing deadline

Approved readiness helper passed before browser startup. The native runner reached the active account UI, then its waitForFunction activation check timed out after30s. The subsequent direct page.evaluate snapshot reported an activated worker. This is not evidence that activation failed; the current polling wait did not observe the reported state. No app change is proposed. The precise polling cause is unproven.

Prepared test-only runner check-native-snapshot-poll.proposed.cjs replaces lifecycle waitForFunction calls with direct page.evaluate snapshots every100ms, keeping the same30s deadlines and exact activated/controller/waiting/notice criteria. Record URL, visibility, scope, active state/script, controller, waiting script and actual update notice whenever they change. On failure, preserve the last snapshot/trace. Product cache/privacy/redirect/activation rules remain unchanged. Playwright documents animation-frame polling as waitForFunction's default; the new lifecycle observation does not depend on animation frames: https://playwright.dev/docs/api/class-page#page-wait-for-function . This is a test observation change, not a confirmed diagnosis of the browser environment.

The four first-paint cases will explicitly bring only their owned test page to the front so paint is measured on a visible document; saved/device-theme criteria and600ms script delay remain unchanged. Prepared check-first-paint-visible.proposed.cjs.

Requested approval: apply/run this bounded native lifecycle/offline/update runner and four visible first-paint cases using the already-passed server-readiness gate. No rebuild or repeat of170tests/6UI/6native-layout/2optional/2static-worker passes. Stop on any real remaining failure with its trace. Close contexts/owned server and remove only the temporary generated update asset.

No product source/dependency change, OS installation, production deployment, real account/API mutation, push, external provider/upload/email/paid action. Task2.13 remains incomplete/unchecked; full goal/quality gates preserved.
