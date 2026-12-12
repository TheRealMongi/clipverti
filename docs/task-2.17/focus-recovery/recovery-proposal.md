# Desktop focused-control visibility — awaiting owner approval

Physical Firefox laptop report: “Not necessarily, unless I scroll, it hides under the horizontal \"choose a video to continue\" component.” This confirms an accessibility defect: a focused control can remain behind fixed page actions. Earlier physical pass covered the visible focus outline/transfer only; that evidence is not rewritten as an unobscured-control pass.

Natural Chromium Tab navigation was clear at1366px widths and900/700/600/500px heights, so earlier Chromium checks missed this browser-dependent behaviour. A bounded baseline probe using keyboard modality and `focus({preventScroll:true})` reproduces the missing-scroll condition at1366×600: focused button526.5..574.5, action bar starts502, scrollY0. This is a simulated regression condition, not a claim to have reproduced native Firefox in automation. The owner's physical Firefox report is authoritative. Receipts: `../focus-overlap-diagnostic.json` and `prevent-scroll-baseline.json`.

## Concrete prepared fix

- `ResponsiveShell.tsx`: one content ref and a cleaned-up desktop focus/resize listener. After native focus handling has had a frame to run, verify the current element is connected, inside main, and visibly focused. Measure the actual desktop header and optional action bar; reuse the existing token-derived focus margin. If a control is covered, scroll the page only the minimum distance needed. No jump when already clear, no forced centring, no focus movement and no navigation/form activation. Cancel scheduled work/listeners on cleanup and ignore stale targets.
- Keep the mobile keyboard/bar handling unchanged by requiring visible desktop chrome. Dynamic action-bar height changes trigger the existing measurement-driven recheck. No CSS/layout/copy/header/control-size change; the accepted compact navbar remains intact.
- `shell.ts`: pure finite-geometry helper computes minimal upward/downward scroll; already-visible controls return0, oversized controls align their leading edge where full visibility is impossible, invalid/collapsed bounds do nothing.
- `shell.test.ts`: ten regression cases cover the reported overlap geometry, header overlap, clear/exact bounds, optional-footer bounds, oversized targets and invalid values.

Formatted complete proposed files, exact before/after hashes and unified diff are in `proposal.json` and `proposed.diff`. No application change or new test execution has been applied. No different Firefox bundle will be installed; no permission/dependency/backend/credential change is proposed.

## Approved execution scope requested

Apply only these three hash-bound files, run targeted geometry tests and strict checks, rebuild the isolated fixture, then test normal Tab and the no-native-scroll regression in both themes at short desktop heights. Include focus after window/action-bar resizing, stale-target/unmount cleanup and a mobile-geometry guard. Run the appropriate native build if source checks pass. Preserve baseline failures; stop on a new failure under dev-prompt recovery. No push/deployment or repetition of the full Android sequence.

Exit: local regression must prove the previously covered button becomes fully clear whenever the viewport can fit it, while already-clear controls stay put. Then the owner repeats Skip/Enter/Tab on the actual Firefox laptop to verify no manual scroll is needed. Task2.17 stays open for remaining laptop/iPhone checks. This is a functional correction to existing behaviour, not a new design/screen. Dev-prompt Error Recovery says “Wait for user input,” so the concrete patch is prepared but unapplied.
