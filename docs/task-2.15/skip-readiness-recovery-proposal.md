# Test-only readiness correction — awaiting approval

The owner-authorized single diagnostic completed. At the first sample49ms after Tab, the skip link held focus and was fully within the1440×900 viewport: top8,bottom60,left16,right173.67. Transform:none; solid2px focus outline; document visible/focused. Enter then focused main. Evidence: `skip-visibility-diagnostic-result.json` and screenshot. No application defect reproduced. This is consistent with readiness/background-page timing, but does not prove the original cause.

Prepared exact diff: `skip-readiness.proposed.diff`; full proposed runner: `check-shell-readiness.proposed.cjs`; before/after SHA256: `skip-readiness-proposal.json`. No change applied.

With approval, apply only this test change: bring the owned page forward; await fixture/fonts/two animation frames; press Tab; wait at most2s for the skip link to hold focus and be fully within viewport; retain those same predicates in the recorded result. This strengthens the previous top-bound check with bottom/left/right bounds. Do not programmatically focus the skip link, change application styles, bypass keyboard behaviour or accept a hidden element.

Run only the previously failing1440px/dark shell case once (use a generated scoped runner with the same unchanged checks). If it passes, finish the remaining rendered text/focus contrast and accessibility baseline documentation; do not repeat the successful native six-case matrix. If it fails, retain failure and stop for a concrete evidence-based correction. No deployment/provider/upload/email/real-account mutation. Existing completion approval gate remains.
