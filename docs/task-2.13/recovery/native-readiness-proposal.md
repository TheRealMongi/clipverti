# Task 2.13 — wait for local server readiness before final browser checks

Approved canonical source correction/regression applied.170 tests, strict types, lint/format and both changed compiled-worker light/dark cases pass. Final native rebuild48211exit0, worker revisionf81ee8f6f1c8195c. No further app changes are indicated.

The native runner was launched before Wrangler finished startup and returned ERR_CONNECTION_REFUSED on its first navigation. No native assertion ran. The server log subsequently reported Ready on localhost:8787. This is a test startup-sequencing error, not evidence that the canonical fix failed.

Prepared test-only helper wait-native-ready.py polls only the local /manifest.webmanifest GET, verifies HTTP200/name Clipverti and stops after45s. Run fixture creation and server startup separately as already approved, then this helper; only after success run the unchanged bounded native canonical/offline/update runner and four first-paint cases. No rebuild, source/policy changes, threshold reduction or repeat of completed170tests/6UI/6nativelayout/2static checks. If readiness or a real assertion fails, preserve its exact stage and stop.

Temporary server/context/update asset cleanup remains required. No OS installation, deployment, account/API mutation, push, external provider/upload/email/paid action. Task2.13 remains incomplete; full objective/quality gates preserved.
