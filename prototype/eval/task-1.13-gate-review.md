# Task 1.13 gate decision — iterate on clip selection

**Owner-approved decision, 2026-11-23: ITERATE ON CLIP SELECTION.** This is not a go decision or an instruction to stop the product. Task 1.13 and the original Task 1.0 evidence/decision checklist are complete by owner approval; the product-quality gate has not passed. The written decision is also recorded in `prototype/README.md`, as the task requires. The evidence snapshot's approval-pending field preserves its pre-approval state; this document and the task list record the subsequent acceptance.

## Evidence and assessment

| Gate consideration | Authoritative evidence | Assessment |
| --- | --- | --- |
| Original automatic quality | Task 1.9 original audit: nine sources, 90 proposals, 33 Keep, 57 Remove | **36.67%**, below proposed 60%. At the same denominator, 54 Keep are needed: 21 more than the frozen result. |
| Original technical delivery | Full-corpus execution audit: 37 original renders plus one owner amendment; 53 original proposals unrendered; `completeCorpus:false` | Selection/review completion does not establish that every original candidate could become a safe finished clip. Raw boundary and frame flags remain evidence. |
| Guided repair feasibility | Separate 35/35 owner-amended clips rendered/verified and explicitly kept | Encouraging evidence that context/boundary repair can work. It includes owner-provided timecodes and content decisions, so it is not independent model performance. |
| Costs and draft prices | Owner-approved Task 1.11 settings: $0.035/source minute and $0.15/trial; $19/60, $35/180, $65/360 | Conditional first-purchase margins 70.42%, 68.29%, 69.54%; at 5% trial conversion and base costs, 62.53%, 64.00%, 67.23%. These are forecasts, not net profit or proven production margins. |
| Heavy cost case | Same approved pricing report | Combined heavy processing/trials and 5% conversion fail the margin target for every pack. Critical rendering, edit, overhead and conversion assumptions remain unmeasured. |
| Competitive position | Owner-approved Task 1.12 review | Incumbent offers clean paid exports and subscription-context top-ups. Prepaid non-expiring access and simplicity remain hypotheses; willingness to pay is unproven. |

Quality is the decisive reason to iterate. The cost model provides a plausible planning path, not sufficient evidence to override a failed quality gate. Nor does the available evidence justify abandoning the product: owner-directed corrections show useful material can be recovered, although they do not prove the app can do it autonomously.

## What the rejection reasons suggest

The sealed original decisions repeatedly identify incomplete thoughts, missing setup/payoff, introductory or low-value passages, duplicated topics, question-only extracts and cuts that end too early. The lecture needs complete explanations; narrative sources need enough story/action context. Technical colour/audio/frame issues also affected some original verdicts, with separate repair evidence retained.

These are qualitative observations from the saved reviews, not a newly labelled statistical cause breakdown. They support testing context-aware selection and boundary decisions before experimenting with more features. Sentence, word, shot and frame checks are necessary but cannot alone establish that a clip makes sense by itself.

## Recommended next iteration

1. **Keep evidence frozen.** Preserve the original 33/90 result, all responses, flags and owner amendments. Use the reviewed corpus and 35 repairs as exposed development/regression material. Never relabel it unseen data or add amended Keeps to the original score.
2. **Improve complete-moment selection.** Test explicit setup → point/action → payoff selection, removal of question-only/introduction/duplicate proposals, and endings that finish the selected thought. Keep ten ranked 20–90-second candidates per source for comparable regression accounting; do not silently extend the duration limit or drop difficult sources.
3. **Retain technical safeguards.** Keep schema, source identity, timestamp, speech/shot, frame, colour/audio and decode checks. A refused unsafe render is an explicit unsuccessful candidate, not permission to loosen guards or hide it from the denominator. Report semantic quality and technical deliverability separately.
4. **Plan a bounded trial before submitting it.** There is already a context-v2 development request plan with 19 prepared requests and zero submissions. It is preparation only, based on exposed material, not a new quality result. Review prompt/version scope and exact requests/tokens/provider spend before any live submission. This gate review starts no new trial or cost commitment.
5. **Retest development improvements, then independent generalisation.** Compare changed automatic outputs with the frozen baseline on the same development sources. Before a future go decision, pre-register a fresh blind review: independent top-five picks before reviewers see new app picks, fixed inclusion/denominator rules and preserved failures. Use held-out permitted material for an independent result; existing exposed data only supports regression, even if its score rises. Agree corpus size/scope before running, with about ten varied long videos remaining the PRD quality-test recommendation.
6. **Validate costs alongside quality.** Record real per-stage end-to-end usage on representative sources, including requested exports and edit/failure costs. Test the one-preview/on-demand-export design rather than treating it as implemented savings. Maintain the PRD's approximately twenty-video pricing-sample recommendation and the owner-deferred second GPU-provider limitation. Do not require a real production trial-conversion result before an app exists; retain conservative acquisition scenarios until later beta cohorts can measure it.

## Evidence required to reconsider “go”

- At least 60% kept in the pre-agreed independent automatic-output evaluation, without owner-directed edits being counted as automatic success. Unrenderable/rejected candidates stay in the fixed proposal denominator. Assess actual finished render safety/context; a source-passage-only Keep cannot prove a delivered clip is usable.
- No regression in source identity, safe cuts, timing, audio/colour or output verification. Existing development fixtures, including guided repairs, remain separate diagnostics.
- End-to-end cost measurements support a defensible production cost model for the approved packs. The lowest pack's model must still meet the proposed 60% target after fees/reserves and the chosen conservative trial scenario. At 5% conversion and $0.15/trial, the current $19 pack permits paid cost up to $0.043/source minute. Do not claim actual customer conversion, support cost or realised margin from planning assumptions.
- Document the remaining competitor, sample-size and provider-comparison limitations. A changed quality target, trial, price or evaluation protocol requires an explicit recorded owner decision rather than moving the target after results arrive.

## Scope of acceptance

Approval would complete the Task 1.13 evidence/decision deliverable with an **iterate** outcome. It would not constitute a written **go**, authorise Tasks 4.0–6.0, or approve external calls/spend. Foundation/design parallelism remains governed by `dev-prompt.md`; no such work is started by this review. The recommended next activity is a bounded prototype iteration, with concrete scope/request budget prepared for review. Approval of this decision alone is not acceptance of a new model benchmark result.

## Verification

Read-only reconciliation re-counted all nine original review files against the sealed audit, verified eighteen original review/comparison hashes, thirty-five owner-decision hashes and thirty-five current owner render-receipt hashes: **88 child references** in total. This is receipt verification, not a fresh media decode. The approved pricing report and settings hash match the saved model. The gate evidence snapshot records primary evidence hashes, source counts, score separation, technical scope, cost scenarios and the zero-submission prepared trial: `task-1.13-gate-evidence-2026-11-23.json`.

No code/selection/media changed, no proposal was resubmitted, no provider was charged and no new editorial review was inferred. No new software tests were needed for this documentary decision. The current evidence supports iterate; it does not prove the full development goal complete.
