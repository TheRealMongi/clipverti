# Desktop navbar sizing revision — owner review required

Physical report: Firefox on the Linux laptop shows oversized desktop navbar controls. Owner separately confirms the same appearance in Chrome on the current computer, which is distinct from that laptop. Android Chrome is the Redmi device; do not merge those hardware records.

Current implementation matches the previously approved design dimensions but now needs owner-requested refinement: header56px, controls44px and navigation group50px, giving the group only3px vertical clearance. Chromium measurements reproduce those values; no Firefox-only cause is claimed.

## Prepared styling

Keep header56px and all text sizes; reduce New project/Projects/Buy credits/account controls to36px, navigation group42px, account inner avatar28px/icon20px. This gives controls10px and group7px vertical clearance. Existing token spacing is used throughout. Only private desktop navbar classes change; phone/header tabs/action/menu-row sizes and behaviour remain intact. Desktop controls remain above WCAG2.2AA's24px minimum; the product's44px mobile targets are unchanged.

Exact application snapshot/hash/diff: `proposal.json`, `globals.proposed.css`, `proposed.diff`. No application CSS has been applied. Before/proposed Light/Dark screenshots are available at http://192.168.18.32:8788/navbar-review/ while the owned fixture server runs. These are design previews, not a claim that the revision passed physical testing.

## Prepared validation recovery

The auxiliary Firefox CLI could not launch: installed CLI expects Firefox1553, while the available cached bundle is1572. No browser installed/updated and no user's profile touched; no Firefox automation pass claimed. Owner has confirmed Chrome is affected too, so the connected Chromium tool is sufficient for the design preview; the corrected layout still needs owner Firefox review on the laptop.

The first preview runner returned false because it sampled a transitioning Light control at36.046875px and mistakenly expected visible desktop dimensions on mobile, where desktop elements correctly have zero dimensions. Its mobile measurements are unchanged in all cases; Dark desktop reached the exact proposed dimensions. Preserve `render-initial-result.json`, do not rewrite it as passing.

Prepared test-only correction: `render-proposal-readiness.proposed.cjs`/`test-readiness.proposed.diff` waits actual animation completion and checks desktop dimensions only at desktop width; mobile still requires its own dimensions unchanged and no overflow. No threshold loosened or visibility hidden. This correction has not been applied/run.

## Approval and bounded exit

With approval, apply the hash-bound CSS revision and the test-only correction, rebuild only the isolated fixture, then run focused navbar sizing/focus/menu/both-theme checks and appropriate strict/build checks for the app stylesheet. Refresh the owner's fixture and ask them to confirm the compact navbar in Firefox on the laptop and Chrome on the current computer. Do not repeat the whole successful Android flow; check mobile geometry remains unchanged. Do not install a different Firefox bundle, push/deploy, widen scope or claim Task2.17 complete. iPhone and remaining laptop steps stay pending. If a real check fails, preserve evidence and stop under dev-prompt recovery.

This is a revision to an approved UI design; dev-prompt requires owner review before implementation, and its Error Recovery says “Wait for user input.” Both are why the concrete patch is prepared but unapplied.
