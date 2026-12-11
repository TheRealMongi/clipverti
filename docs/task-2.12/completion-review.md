# Task 2.12 — responsive shells

Owner approved Task2.12 completion on2026-12-11. Implementation and local verification are complete. The Cloudflare Worker build finished successfully with exit0.

Desktop has the approved top navigation, credit display, purchase destination and account/theme menu. Mobile has the approved compact header and four bottom destinations. Both use the new three-segment Clipverti mark, shared semantic tokens and the existing theme controller. One content tree survives layout changes. Safe-area padding, measured contextual actions, keyboard clearance, skip navigation and large targets are implemented.

This delivers the reusable shell foundation. Feature pages supply authenticated data, real internal routes and existing sign-out behaviour; no fictitious balances, unbuilt public routes, checkout or processing service were mounted. The docs-only local fixture is illustrative. Existing public login/account routes and production deployment remain unchanged. See usage-notes.md for consumer contracts and feature integration.

## Verification

- Workspace lint, formatting and strict types pass. Lint retains five pre-existing informational style suggestions; zero warnings/errors.
-147 tests pass in one complete suite, including the existing SQLite schema subprocess and12 new balance/keyboard cases.
-14 layout variants pass across1440,1024,1023,768,390,320 and landscape, each in both themes: no horizontal overflow, loaded mark, correct active route, one content/input instance, targets44px desktop/57px mobile, action/nav separation, and last-content clearance.
-4 desktop/phone interaction variants pass in both themes: first-tab skip link, menu keyboard/radio state, Escape focus return, persistent choice and System following device changes, input state across breakpoint changes, loading/unavailable/zero/singular/normal balance, and sign-out busy/duplicate suppression/failure/retry/success. No external requests or page errors observed.
-6 safe-area/keyboard variants pass in both themes at phone/narrow/landscape sizes: simulated24px top/20px bottom/44px side insets; variable action heights132/204/96px; optional actions removed/re-added and measured; keyboard-size viewport changes hide bars, blur restores them and pinch zoom is ignored; three navigation destinations resolve to the fixture pages.
- Reviewed actual desktop/phone shell and account-menu captures. Native Cloudflare app build passes (exit0); see verification.json/build-output.txt.

Safe-area/keyboard tests are simulations, not physical-device certification. Real iPhone/Android/laptop checks remain Task2.17. Full-screen PWA/icon/install wiring remains Task2.13. No dependency versions changed. No production, account, billing, provider, email or upload mutation occurred.

## Files

New application files:
- apps/web/src/components/shell/DesktopShell.tsx — desktop navigation composition.
- apps/web/src/components/shell/MobileShell.tsx — mobile navigation composition.
- apps/web/src/components/shell/ResponsiveShell.tsx — single content tree, action measurement, keyboard clearance, sign-out error/retry orchestration.
- apps/web/src/components/shell/AccountMenu.tsx — identity/account/theme/sign-out menu.
- apps/web/src/components/shell/Brand.tsx — named home link with approved mark.
- apps/web/src/components/shell/CreditChip.tsx — validated loading/unavailable/ready balance status.
- apps/web/src/components/shell/ShellAccountControls.tsx — account-page preference/sign-out composition.
- apps/web/src/components/shell/ShellContext.ts — shared busy/sign-out action contract.
- apps/web/src/lib/shell.ts — typed shell/balance contracts and pure balance/keyboard helpers.
- apps/web/src/lib/shell.test.ts — meaningful balance validity and viewport timing regression cases.
- apps/web/public/brand/clipverti-mark.svg — approved three-part vector with title metadata.

Modified application files:
- apps/web/src/components/theme/ThemeToggle.tsx — optional compact choice label; existing default preserved.
- apps/web/src/lib/i18n/en.ts — shell interface copy.
- apps/web/src/app/tokens.css — shell sizing/type/shadow tokens.
- apps/web/src/app/globals.css — semantic responsive shell, focus, safe-area and action styles.

Supporting files under docs/task-2.12 include the implementation plan, recovery proposals/prepared runner, usage notes, five harness files, three browser runners, check receipts/logs and captures. files.json contains the exact source/evidence inventory and hashes. tasks/living_log.md and prototype/eval/working-plan.md record approved recoveries and checkpoints. Task-list2.12 is checked complete with owner approval.
