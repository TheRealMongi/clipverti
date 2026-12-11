# Task2.5 font scope and temporary runtime recovery

Approved input/payload test snapshot was applied exactly. No diagnostic browser run occurred: temporary launcher92846 reached readiness but exited143 (SIGTERM), and a read-only loopback probe confirms it is no longer reachable. Why the launcher received SIGTERM is not established; do not treat this as an application failure or silently restart repeatedly.

While reviewing the preserved desktop screenshot, observed serif fallback instead of approved Inter. Source places the next/font CSS variable on body while the font-family rule is applied on html, where the descendant variable is unavailable. Prepared one-file correction: move the existing Inter variable class from body to html, retaining the existing theme script/hydration handling. Font files are already locally bundled; no alternate font, theme or design change.

Proposed bounded recovery after approval:
1. Apply hash-bound layout snapshot; run formatting/strict/test checks and one Workers build.
2. Start one loopback-only local runtime using a PTY so its lifecycle can be tracked; verify it remains reachable before browser work. Stop/preserve evidence if it exits again. No background restarts.
3. Run the already-approved test-only input/payload diagnostic once, stopping at first failure. Preserve actual input/submitted fixture evidence; inspect font after hydration/loaded fonts. No success claims until proven.
4. Stop the temporary runtime after checks.

No email/key/remote migration/deployment or paid change. Task2.5 remains incomplete. Wait for owner input under dev-prompt.md Error Recovery.
