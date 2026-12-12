# Intentional layout-trigger annotation — awaiting approval

The approved focus fix is applied. All22 targeted shell/geometry tests pass and the isolated fixture rebuilt. Strict validation stopped at Biome `lint/correctness/useExhaustiveDependencies`: “This hook specifies more dependencies than necessary: actionHeight.” Remaining type/full-suite/browser/native checks have not been continued after that failure.

The dependency intentionally retriggers after `actionHeight` writes the shell's layout CSS variable/padding. The effect reads the resulting live geometry rather than the state number; static lint cannot see that DOM dependency. Removing it would discard the promised dynamic-action-bar recheck. No new runtime defect has been observed, and the missing physical Firefox scroll correction is not yet declared verified.

Prepared exact one-comment scoped exception in `layout-trigger.proposed.diff`, complete snapshot `ResponsiveShell.layout-trigger.proposed.tsx`, and before/after hashes in `layout-trigger-proposal.json`. It documents only this effect's indirect layout dependency. Runtime code, geometry tests, thresholds and global lint rules are unchanged. Nothing applied or rerun for this proposal.

With approval, apply this annotation, rerun strict checks, then continue the already-approved focused normal/no-native-scroll, resize/action-height, stale-target/unmount and mobile-geometry checks and native build. Preserve the failed receipt and stop on any further failure; no broad Android retest, Firefox installation, push or deployment. Then ask owner to repeat the actual Firefox Skip/Enter/Tab check. Dev-prompt Error Recovery says “Wait for user input,” so this narrow correction remains prepared but unapplied.
