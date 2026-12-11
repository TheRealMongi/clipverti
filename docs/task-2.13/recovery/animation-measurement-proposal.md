# Task 2.13 — settle dialog animation before measurement

Approved helper rename applied; focused check, whole-workspace lint/format, strict types and169 tests pass. All six icon PNG exports rendered; corrected maskable safe-zone check remains passed. Service-worker/offline-shell generation passes without its earlier configuration warning.

First actual install UI runner stopped at desktop/light instruction target measurement: heights47.52658/47.52655 were sampled while the shadcn dialog's scale-in animation was running. The app CSS sets min-height48px. The test waited for focus inside the dialog but did not wait for its visual animation to finish before reading transformed bounding boxes. No application CSS change or reduced threshold is proposed.

Prepared test-only file recovery/check-install-ui.proposed.cjs adds two animation frames for styles to start, then awaits the dialog element's current animation completion before measuring its buttons. Preserve the48px criterion and initial diagnostic receipt. After approval, replace the runner, retry the unfinished install interaction matrix, then continue compiled-worker/offline integration and the final app build. No completed unit/type/lint/layout check needs repeating without a source change.

All browser work remains in isolated localhost contexts. No native OS app installation, production deployment, real account/API/upload/provider/email/paid action. Task2.13 remains incomplete/unchecked. Full dev-prompt goal and existing quality gates remain.
