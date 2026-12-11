# Task2.10 initial-paint theme bootstrap correction

Approved first-load-only test initializer applied/hash checked. Actual native local Worker login/account screens pass all6viewport/theme cases (1440,390,320; light/dark). Menu gutters/focus and changed choice after reload pass. Browser API mutations0, no destructive confirmation opened. The successful build remains85339.

The separate no-flash check is a genuine rendering failure: saved Dark with device Light, Next JS files delayed600ms, first contentful paint160ms recorded dark=false. Theme is correct after hydration, but the initial surface flashes the device/default appearance. Existing Next Script beforeInteractive queues the bootstrap for Next's runtime rather than executing its body immediately as the HTML head is parsed.

Prepared layout-only correction replaces Next Script with native inline `<script id="appearance">{INITIAL_THEME_SCRIPT}</script>` in the existing head and removes its unused import. The existing audited constant has no user data or interpolation; its theme logic is unchanged. React19.3.1 renderToStaticMarkup inspection confirms the native script serializes the exact code directly, without Next's bootstrap queue or HTML entity substitution. No dangerouslySetInnerHTML, new theme package, style/design change or weakened check. Existing suppressHydrationWarning is retained because the bootstrap adjusts the root class before hydration.

After owner approval verify hash/apply snapshot, format/lint and run the10theme unit cases, rebuild once with existing pinned toolchain/memory ceiling. Repeat the delayed-script first-paint regression for saved Dark/deviceLight, saved Light/deviceDark and System/deviceDark on login, plus saved Dark on account. Require correct root theme at first contentful paint; observe body colour too. Then verify login/account integration against the corrected build without repeating unrelated component/database suites. Stop on failure.

All execution remains local with GET-only API mocks; no real login/deletion/email/upload/provider/paid call or deployment. Preserve all passing4component variants/theme behaviour/44contrasts/135unit/strict results. Task2.10 remains unchecked; original full objective/ITERATE gate retained. Owned local Worker stopped while waiting. Await owner input under dev-prompt.md Error Recovery.

## Final status

Owner-approved recovery applied. Relevant strict/unit/component/theme/native screen and first-paint verification now passes. Final task review: docs/task-2.10/completion-review.md. Task checkbox awaits separate owner completion approval.
