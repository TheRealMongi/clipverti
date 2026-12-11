# Task 2.9 host-context browser retry

The approved diagnostic ran once and exited -5 before a DOM receipt. Captured stderr: `ERROR:third_party/crashpad/crashpad/util/linux/socket.cc:45] setsockopt: Operation not permitted (1)`. This demonstrates a denied Chrome startup operation; no page rendering result was obtained. The full cause beyond that denial has not been established. No application defect is inferred.

Prepared helper-only change: browser-check.py now accepts --context restricted|host (restricted default), with separate exclusive diagnostic/claim names. The original failed claim and outputs remain intact; the restricted launch cannot be repeated. No application code changes.

Proposed execution: `python3 docs/task-2.9/browser-check.py first --context host` using exec_command require_escalated to permit Chrome startup outside the restricted execution sandbox. Exactly one first-variant launch, temporary empty profile, local file only,35-second timeout; capture outputs before checks. If successful, run `python3 docs/task-2.9/browser-check.py remaining --context host` once with the same execution permission for the other three variants. Stop on any failure; no automatic retry or claim removal. No authenticated profile, provider API, upload, deployment, installation or paid usage. Existing38 contrast-pair/CSS/Biome results remain intact.

Await owner input under dev-prompt.md Error Recovery before this changed execution. Task2.9 remains unchecked; Task2.8 is approved complete.

## Resolved through owner-directed Playwright fallback

Owner instructed always to use Playwright as Chrome DevTools fallback. Installed CLI0.1.22 succeeded in an isolated host-context session: four token variants pass. Session closed; raw Chrome retry superseded, not executed. No application defect inferred from the denied raw-launch socket operation.
