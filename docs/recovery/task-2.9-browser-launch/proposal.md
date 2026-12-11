# Task 2.9 local browser verification recovery

The first isolated headless Chrome launch exited nonzero before producing a DOM receipt. The inline helper raised `AssertionError: Headless browser failed`, discarding captured stderr. No browser variant has passed; no hosted deployment, API request, email or customer-data mutation was attempted. The launch cause is unknown; it must not be labelled a product rendering failure without evidence.

Proposed bounded recovery: move the existing four-variant local-file check into a durable helper; capture the exit code and stdout/stderr to a private local diagnostic directory before asserting. Run only the first 1440/light variant once to diagnose launch, using the normal permission mechanism if the host requires a sandbox escalation. Stop on failure and review the recorded error; do not automatically retry. If it succeeds, run the other three variants once. Each uses a new temporary Chrome profile, the local compiled stylesheet/token artifact, a 35-second timeout and no authenticated browser session. No application changes, dependency installation, deployment, uploads, paid services or live-account actions.

The completed token changes are limited to status foreground colours and Tailwind mappings, removal of forbidden unused sidebar/chart mappings, and a slightly darker light input border.38 contrast pairs and the application CSS compilation already pass; preserve these results. Option B was explicitly confirmed by the owner. Task2.8 remains approved complete; Task2.9 remains unchecked.

Approval is required before executing this revised diagnostic under dev-prompt.md Error Recovery: “Wait for user input.”

## Resolved through owner-directed Playwright fallback

Owner instructed always to use Playwright as Chrome DevTools fallback. Installed CLI0.1.22 succeeded in an isolated host-context session: four token variants pass. Session closed; raw Chrome retry superseded, not executed. No application defect inferred from the denied raw-launch socket operation.
