# Task2.6 provider creation and brand rendering recovery

## Observed

Workspace lint/format/all typechecks pass. All72 tests pass (Python subprocess permission needed for existing schema test). Workers build succeeds. Next emits nonfatal Google Sans font-fallback metadata warnings; actual font assets load in browser.

Browser functional checks pass on1440/390/320 widths, both themes: entry/email fallback, code-screen choice suppression, explicit link/status/signout, callback messages, rate response and rejection of external authorization redirects. All responses mocked, zero real emails/OAuth calls. Computed fills and screenshots reveal Google button's layered component CSS loses to shadcn outline utilities; dark text on translucent dark fill is unsuitable.

Google production web client create returned: Create failed — The attempted action failed. Please try again. Tracking number c398705310331236. No successful creation observed, no secret captured. Preview replacement remains privately saved. No deployment or migrations applied.

## Proposed bounded recovery

1. Move only Google-specific button brand CSS out of the components cascade layer into an unlayered scoped block so official white fill, dark text and border override outline utilities in normal/hover/focus states. Preserve shadcn behavior and existing app tokens. Add browser assertions for actual fill/text/border/font readiness and repeat visual checks after one build. No redesign.
2. Inspect Google client list after closing error. If production client exists, inspect its safe configuration rather than duplicate. If absent, make one retry for Clipverti production with origin https://app.clipverti.com and callback https://app.clipverti.com/api/auth/google/callback. If it fails again stop/report; do not loop.
3. Successful production credentials go through existing owner-run hidden helper, not raw DOM/clipboard/download. Then continue preview-first integration validation within existing task authority. No billing, paid APIs, public OAuth publishing or extra emails.

Resolved2026-12-10 with owner approval. Scoped CSS fix/build and six browser functional/brand variants pass. Guarded client list confirmed preview only; exactly one retry created production OAuth client successfully. Owner private entry requested. No deployment performed by this recovery.
