# Task 2.12 — menu interaction test recovery

All147 unit tests, workspace types/format/lint and14 shell layout variants pass. The SVG metadata-only correction was approved and applied. No application browser error was reported in the successful layout checks.

The first account-menu interaction runner timed out in a waitForFunction after saving account-menu-desktop-light.png. It lacked stage reporting. Its source sends repeated ArrowDown events immediately after Home, and ArrowUp immediately after End, before Radix's asynchronous roving focus is confirmed. This can leave focus on an earlier item and make the subsequent exact-name wait time out. The current evidence does not prove an application defect.

Prepared file: check-interactions.proposed.cjs. Changes only the local test:
- Wait for the first/last menu target after Home/End and for the expected item after each ArrowDown/ArrowUp.
- Use the actual localized unavailable-balance label, “Credits balance unavailable”; the original test omitted its plural s.
- Record the failing stage, actual focus/menu/theme, completed variants and a screenshot if any assertion fails.

After approval, replace the runner with this prepared test-only revision, rerun the unfinished interaction checks, then continue safe-area/keyboard checks and one app build. Preserve all14 successful layout checks; no repeat of them is needed. No application controls, dependencies, APIs, uploads, billing, production or provider requests change. Task2.12 remains unchecked pending completion approval.
