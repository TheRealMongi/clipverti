# HELDOUT-02 sentence-selection trial outcome

The approved free-tier trial ended normally with **insufficient_candidates**, not a completed ten-clip selection. Session 65517 exited 0. No process from this trial should be restarted automatically.

[Exact saved result](iteration-03/heldout-02/selection-scope/provider-82e60d7aae306c312ab706beedae5205d0bf913b258ddcea8a4130a8addec2c5/trial-result.json), SHA-256 `ede6d9829a2c516b9dda9ada64b3fe8441aa955c10b939ff4cf7abb19bfe7b40`. [Independent outcome verification](iteration-03/heldout-02/selection-scope/outcome-verification.json) recomputes preflight, validates actual native outcomes, checks provenance hashes and confirms unchanged frozen picks.

| Stage | Outcome |
| --- | --- |
| Generation | All 15 sections validated; 45 proposals retained |
| Sentence/word preflight | 18 eligible; 22 without a safe cut within the existing shift limit; 5 substantially overlapping |
| Native frames | 7 eligible; 11 without a source frame in the safe interval |
| Native overlap | 0 further exclusions |
| Ranking | 0 calls; fewer than 10 eligible candidates |
| Final clips/renders/review | No ten-clip set, no renders, no Keep score |

The native scan measured 60,614 timestamped source frames and zero untimed-tail frames. Every native rejection has at least one zero-width protected interval; all eleven rejected ends have zero width. Those exact transcript-boundary instants do not coincide with an actual native frame. Strict checks correctly refused them. This is evidence about technical yield, not proof that the seven survivors are editorially good.

All seventeen provider responses and their reservations were reconciled, including successful single corrections for sections 2 and 11. Generation usage: 68,918 input tokens, 10,803 output tokens, 57.537240 seconds summed provider-request time. Published-rate reference arithmetic is $0.03041307; conservative reserved reference capacity is $0.76003328. Actual account billing remains null. The observed account is Free, and no billing settings, purchase or plan upgrade occurred. No inference is authorised beyond the existing free-tier scope. Local native-probe runtime/CPU was not persisted as a complete stage measurement; observed process counters must not be substituted for a complete cost record.

Original 33/90 Keep, post-hoc development 9/10, and this failed independent trial remain separate. The seven survivors are not used as a smaller passing denominator. No unused allowance is treated as permission to silently change and replay the trial. The quality gate remains iterate.

## Proposed next action — offline cut-planning comparison

The existing snapper already implements `boundaryPreference: measured_frame_room`. The sentence-selection helper and native adapter currently use its ordinary nearest-safe-boundary mode. Prepare an explicitly separate, hash-bound diagnostic that compares the ordinary mode with frame-room preference on these same 45 saved proposals. Keep the current defaults and original result unchanged. Both preflight and native reconstruction must use identical scoped options; inconsistent protected intervals must still be rejected.

Prefer a safe interval with enough room for an actual frame within the existing shift, shot, complete-sentence, context-preservation and 20–90-second rules. The preference is advisory: final validation must still use measured native timestamps. Never widen a zero-width interval through speech, interpolate missing source timestamps, relax word/shot checks or pad the candidate count. Reuse saved media evidence only where its identity and coverage genuinely match; changed plans still require actual native validation.

Add regression checks for zero-width endpoints, alternative safe gaps, context preservation, unchanged default behaviour, scoped native reconstruction and insufficient-candidate reporting. Preserve every old/new proposal outcome and all cost limitations. This is a **post-hoc development diagnostic**, not a replacement independent result. It may establish that a frame-valid sentence-boundary catalog is needed before generation; do not promise ten survivors or another model success in advance. A further independently tested model trial and any new provider requests need separate concrete scope.

No implementation change, alternative recheck or new provider request has run. Await owner input before this recovery experiment under `dev-prompt.md` Error Recovery. The terminal outcome was an expected structured status, but the intended ten-candidate trial failed; this proposal treats that as a failed trial requiring review rather than silently changing its frozen rules.

Owner subsequently approved “offline cut-planning comparison approved”. Archived original helper/native-adapter bytes and added optional, strictly validated frame-room policy through preflight and native reconstruction; defaults and original trial outputs remain unchanged. Strict TypeScript passes, but the new regression suite is not yet green: 65 pass and two newly added fixtures fail because synthetic word speakers are absent from the fixture's speaker-turn list. Prepared a [fixture-only recovery](heldout-02-cut-comparison-recovery.md), unapplied, and stopped under the development prompt's error-recovery rule. No real-source comparison, changed native probe or new API request occurred. Production validation is not being loosened.
