# Focused-margin measurement correction — awaiting approval

Strict checks now pass, including180 tests. The actual focused button clears the fixed bar in Light/Dark at600px and900px heights. Resize, taller action bar, already-clear stability, stale-target/unmount and mobile geometry checks pass, with no browser errors. Two overall case results remain false solely because the expected-minimum-scroll calculation read the CSS margin before focus.

The stylesheet scopes scroll margins to `:focus-visible`: before focus the test sees0; after focus the real margin is72px and header57px, giving15px clearance. The app scrolls88px to put button bottom486.5 above bar top502; the faulty expectation omits the15px clearance and expects72.5. This result does not establish an app over-scroll defect. Original receipt remains`browser-initial-result.json`.

Prepared test-only diff`focused-margin.proposed.diff`, snapshot`check-focus-margin.proposed.cjs` and SHA256`focused-margin-proposal.json`. Add measured headerHeight to the focused snapshot and compute expected scroll from that focused margin, rather than the pre-focus value. Keep all visibility checks,1px rounding allowance, cleanup/no-extra-scroll guards and application code unchanged. Nothing applied or retried.

With approval, apply the exact test-only correction and run only the two1366×600 Light/Dark cases once. Reuse900px/mobile passes and strict180-test result; no app rebuild, dependency/Firefox install, push or deployment. If successful, collect the already-started native build result and ask owner to repeat the real Firefox Skip/Enter/Tab check. Stop if a new failure occurs. Dev-prompt Error Recovery requires owner input before this correction/retry.
