# Task 2.15 — ready for owner completion approval

The current app and shared shell now have a documented, reusable accessibility baseline. The appearance control's accessible name includes its displayed choice. Solid keyboard outlines complement translucent vendor rings; focused shell content has clearance from fixed chrome, and reduced motion also limits repeated animations. Existing layouts, English wording and component behaviour are preserved apart from those intended accessibility improvements.

New source: `apps/web/scripts/audit-accessibility-tokens.mjs`; modified source: `apps/web/package.json`, `src/app/globals.css`, `src/components/theme/ThemeToggle.tsx`, `src/lib/i18n/en.ts`, and generated `public/sw.js`. Full paths and SHA256 for these, documentation, harness, screenshots and receipts are in `files.json`. Task2.14 completion receipt/task list and append-only logs also record the owner's preceding approval.

## Verification

-170 tests/14 files, lint, formatting and strict workspace types passed. Existing seven informational lint suggestions remain, no new warnings/errors. Cloudflare Worker build92463 exited0. No production deployment or new source change after that build; later recovery edits were test-only.
-52 semantic token contrast pairs pass. Rendered audit:246 text samples, minimum ratio4.6967;28 keyboard focus measurements, minimum ratio5.2002; all pass. Inputs/placeholders, navigation, menus, account/deletion text and translucent fills were measured on current representative surfaces in both themes. Computed backgrounds/alpha composition are checked; no pixel/imagery or physical screen-reader certification is claimed.
-Native1440/390/320px × light/dark: labels, help/error IDs, code focus, status, keyboard menus, Cancel-first deletion confirmation, bidirectional focus trap/Escape/return and install-guide trap/return pass. APIs are local mocks only; no real email/account/sign-in/delete/install action.
-Shell1440/390/320px × light/dark: skip navigation, menu keys/return, checkbox/switch keyboard operation, natural tab order, solid focus and forward/backward content clearance pass; no horizontal overflow. Native mobile measured controls meet44px target size. Shell fixtures preserve large targets for product compositions; tiny isolated primitive sizes are not new product controls.

## Recovery evidence and limits

One dark-desktop skip predicate initially failed; the approved diagnostic observed correct focus/geometry and did not reproduce it. Cause remains unproven. Owner-approved test readiness changes retain keyboard operation and strengthen full viewport bounds. Exactly that one shell case was retried and passed; five successful cases were reused.

The first dialog contrast runner used mouse opening before requiring keyboard-only focus styling, giving four `outline:null` results. Owner approved only the trigger's `.click()` → focus/Enter correction. Four dialog-only measurements then passed; the12 base/menu cases were reused. Original results/proposals/hash receipts remain separate. No application workaround or relaxed contrast threshold was introduced.

The baseline is a foundation for the current app, not a complete WCAG audit of future pages. Physical devices remain2.17; actual screen-reader testing remains a practical limitation. New error/404/empty/product screens require their designed implementation and fresh baseline checks in2.18/later work. Shared usage and reproducible checks are in `accessibility-baseline.md`.

Owned servers stopped and isolated browser contexts closed. No dependency, paid/provider/upload/email, real account mutation, deployment, commit or push. Task2.15 remains unchecked until owner approval under dev-prompt stepE; Task2.16 CI/preview automation is next. Full original run-dev-prompt objective, Task1ITERATE and Tasks4–6 gate remain unchanged.
