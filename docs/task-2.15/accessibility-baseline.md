# Accessibility baseline for current and future Clipverti screens

Keep the approved desktop/mobile layouts, semantic tokens and shadcn/Radix components. The baseline targets the PRD's proposed WCAG2.2AA requirements; it is not a conformance certification.

## Copy and structure

Use the typed `lib/i18n` helper for visible copy, accessible names and descriptions. Accessible names must include the displayed label/selected value: the appearance trigger now announces `Appearance: System`, `Appearance: Light` or `Appearance: Dark`. Label every input explicitly, connect help/error text by real IDs, expose invalid state, and announce asynchronous status without moving focus unnecessarily. Decorative icons should be hidden from assistive technology. Give each page one main landmark, meaningful headings and named navigation; hide inactive responsive chrome with CSS rather than exposing duplicate controls.

Shared controls require meaningful catalog-derived caller labels. Keep native checkbox/switch state, `aria-current` on navigation/steps and status text; colour alone must never carry meaning. The six-case native audit checks email/code labels, error relationships and live status, deletion confirmation descriptions and install-guide labels. Browser accessibility snapshots are evidence about exposed structure, not a substitute for listening with a screen reader.

## Keyboard and focus

Keep the shell skip link first in tab order, focus the main destination when activated, and preserve a single content instance across responsive changes. Use natural DOM order without positive tabindex. Menus must support Enter, arrows/Home/End, Escape and focus return. Checkbox/switch controls must respond to Space. Modal content must trap both forward and backward Tab, have a title/description, close appropriately with Escape and return focus to its trigger. Deletion starts on Cancel; never autofocus destructive confirmation.

The global solid2px token outline supplements vendor rings. Its3px offset preserves separation on filled buttons; forced-colour mode uses the system Highlight colour. Keep the outline and test its actual settled computed style, not an in-progress CSS transition. Shell focus scroll margins protect controls from fixed headers, tabs and action bars. Preserve these when adding new navigation or contextual actions.

For browser fixtures: foreground the owned page, await application/fonts/frame readiness, then send real keys. Test skip focus and complete viewport bounds together, without forcing focus onto the skip link. Open a modal with the keyboard when measuring `:focus-visible`; pointer input may correctly suppress this indicator. Wait for actual focus and animation completion rather than a fixed delay. Reuse successful cases, scope retries to the failed concern, and preserve failed receipts.

## Contrast, motion and device checks

Run `pnpm --dir apps/web run audit:accessibility` for the52 enabled semantic token pairs and `audit:copy` for copy placement. Text normally needs4.5:1; large text3:1; focus/control indicators3:1. Evaluate rendered/composited colours too: tokens alone do not cover alpha fills, overlays, hover/error states or imagery. Disabled controls and decorative content are handled separately. Do not round ratios up to pass a threshold.

Provide at least44px mobile touch targets in product compositions, readable essential text and reflow at320px. Verify both themes and keyboard focus after scroll. Reduced-motion CSS limits transition/animation duration and animation iteration count and disables smooth scrolling; new media/caption animations need their own preference handling. Physical device checks remain Task2.17; new error/empty/product screens remain Task2.18 and later tasks and must repeat this baseline for their actual content. Actual screen-reader, zoom, imagery and complete WCAG review are not certified by these local measurements.

## Reproduce without external side effects

Use the existing local Worker build and a tracked `wrangler dev --local --port8787` session; wait for real readiness before navigation. API handlers in these browser checks intercept every request and abort unapproved non-GETs. Use the isolated Vite harness on8788 only for shared shell composition. Never point the fixture at production, send an email, delete a real account or open an OS installation flow. Close owned contexts/servers afterwards.

`check-native.cjs` is the six-case keyboard/label matrix; `check-shell.cjs` is the synchronized shell matrix. The completed evidence combines five original shell passes with the one approved dark-desktop retry. `check-rendered-contrast.cjs` now uses keyboard modal opening; `check-dialog-contrast-only.cjs` ran only the four approved replacement measurements. `final-validation-summary.json` reconciles the final results without replacing historical failures. Do not rerun completed matrices without a code change or unresolved concern.

Sources consulted2026-12-11: [W3C contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [focus not obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html), [label in name](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html).
