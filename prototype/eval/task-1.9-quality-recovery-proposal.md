# Task 1.9 quality recovery proposal

Status: owner approved; recovery is in progress. Historical preparation and approval details below are retained.

## Evidence

All nine source reviews have been sealed and re-evaluated against their exact blind picks and saved selections. The original cohort kept 33/90 proposals (36.67%), below the proposed 60% target. This combines finished-render reviews and explicitly identified source-passage reviews; it is not approval of all media.

There are 35 requested owner amendments. A diagnostic using unchanged production snapping rules finds 10 safe boundary candidates, 23 requests with no safe candidate, one 90.57-second multipart request outside the 90-second limit, and one relative one-second trim requiring reference resolution. A safe candidate is not a finished or content-approved revised clip.

The existing snapper minimizes distance to the requested boundaries, protects punctuation-derived per-speaker sentence spans, permits up to 30 seconds of movement and requires only half the original interval to remain. It does not validate that the snapped passage still tells the complete story or explanation promised by the hook. This is a code observation, not proof that every rejection has the same cause.

Examples from the owner-amendment diagnostic show why automatic substitution would be wrong:

- LOCAL-04 rank 5: requested end 08:39 would snap back by 18.388 seconds, effectively undoing the requested extension.
- LOCAL-11 rank 6: requested start 22:30 would move forward by 19.9451 seconds, losing the requested setup.
- LOCAL-10 rank 9: requested ending would move back by 29.51 seconds.
- LOCAL-04 rank 3 has unchanged safe boundaries, but still needs frame planning and actual rendering.

## Proposed bounded recovery

1. Audit the 23 blocked amendment cases against the complete timed transcript, speaker turns and local source evidence. Determine whether punctuation/speaker grouping protects an incorrect span, the requested cut crosses genuine unfinished speech, or no compliant frame/shot boundary exists. Do not infer sentence completion from a pause or diarization change alone.
2. Implement only evidence-supported sentence/context handling, with regression tests for real reduced cases. Preserve the 20–90-second limit, word/sentence protection, shot guards and actual frame verification. A requested edit that cannot satisfy these rules remains flagged; do not silently truncate away its setup or payoff.
3. Prepare a separately versioned selection trial that asks for complete setup, point/action and payoff, and checks the actual passage after snapping. Include sufficient neighbouring transcript context. Retain ten original proposals per source in the historical denominator; do not improve the score by discarding failures or relabelling owner edits as model picks.
4. Render compliant, explicitly requested owner edits as a separate cohort; retain their original rejected files for evidence. Resolve the one relative trim from its checksum-bound reference, and request a concrete duration revision for the over-limit multipart edit. Show resulting clips before claiming revised rendered acceptance.
5. Use existing reviewed sources as development feedback, with revised reviews clearly labelled as exposed follow-up reviews. Do not call them new blind tests. Agree a fresh independent evaluation before claiming generalised model-quality improvement.

## Scope and limits

The already approved saved-output technical corpus verification continues independently. It uses saved model selections and no new inference calls. Latest older checkpoint covered only three sources; current run has a durable log and exit file. Neither review completion nor running verification proves a complete renderable corpus.

This proposal authorizes no paid-model routing, new key, purchase, threshold reduction, task completion or later task. Revised external inference calls will need a concrete provider/request plan before submission. No new API calls have been made for this proposal.

## Approval requested

Approve the bounded quality recovery above, beginning with the blocked-boundary audit and regression-backed repair. This is a new recovery cycle after the observed quality-target failure; dev-prompt.md Error Recovery says “Wait for user input”.


## Technical verification addendum — 2026-11-07T17:24:31.473635+00:00

The independently authorized saved-output verification has now exited 0 and attempted all nine sources. It produced 38 current-renderer clips, including one pre-existing owner amendment, with 46 original boundary flags and 7 frame flags retained. Post-run checksum/frame-plan linkage audit: prototype/outputs/pipeline/full-corpus-execution-audit-9b613a44e79cabdd29b221a298b3eeacd466e49eb1d4ac2d2081536789071185.json. The quality-recovery proposal remains pending and unchanged in scope. No new inference calls or revised selection/snapping implementation were applied.
