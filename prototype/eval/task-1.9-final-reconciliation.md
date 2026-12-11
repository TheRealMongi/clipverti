# Task 1.9 final reconciliation

## Scope

This closes the evidence-collection and evaluation work for Task 1.9. It does **not** make the Task 1.13 go/iterate/stop decision, and it does not alter the frozen original benchmark.

## Original-model benchmark

`prototype/run.ts` completed a saved-selection run across all nine permitted sources. The original-model review audit contains an independent top-five comparison and a Keep/Remove decision for every original proposal:

- 9/9 sources reviewed
- 90/90 original proposals evaluated
- 33 kept, 57 removed
- **36.67% kept**, below the proposed 60% target

The source-level Keep counts are LOCAL-04 6/10, LOCAL-05 6/10, LOCAL-07 4/10, LOCAL-09 3/10, LOCAL-08 5/10, ADDED-06 3/10, LOCAL-10 1/10, LOCAL-11 2/10, and ADDED-10 3/10. The independent-top-five comparison uses one-to-one temporal overlap at IoU >= 0.5 as a secondary metric; it is not substituted for the Keep rate.

Evidence: `prototype/outputs/pipeline/editor-audit-dc90f112f0332a8643ea53b16a70a0833bd49da7392ef12e7deb535cd814188e.json` and `prototype/eval/picks-comparison.md`.

## Execution and render evidence

The complete-corpus execution audit records all nine sources, 90 original proposals, 38 rendered clips, and 40,291 verified frame schedules. It also records 46 raw boundary flags and 7 frame flags, so `completeCorpus` is correctly `false`: technical render coverage is not being claimed as complete merely because selection and editorial evaluation completed.

Evidence: `prototype/outputs/pipeline/full-corpus-execution-audit-9b613a44e79cabdd29b221a298b3eeacd466e49eb1d4ac2d2081536789071185.json`.

## Separate owner-amendment cohort

After the original score was frozen, the owner requested 35 revisions. Each has a separately bound render receipt and an explicit owner Keep verdict:

- 35/35 rendered and technically verified
- 35/35 owner-kept
- 0 remaining owner-amendment reviews

This is useful development evidence for the repair work, but it is **not pooled with the 33/90 original-model score**. It includes owner-directed timing/content changes, and pooling it would invalidate the blind original comparison.

Evidence: `prototype/eval/recovery/owner-amendment-accounting-742448944dd6d40facaefea7beeca87edde2103fa1a4d26428b50f22eeed8deb.json`, `prototype/eval/recovery/followup-review-queue.json`, and `prototype/eval/recovery/current-owner-cohort-audit-39a7f19c51f01fbd7ad14b67eb532e8326bd2fd57df1a815b1ed62347527b4cb.json`.

## Task 1.9 conclusion

Task 1.9's required run, independent comparison, and recorded app-clip Keep share are complete. Its proposed quality target was **not met**. That failure is evidence for Task 1.13 to decide whether to iterate on clip selection; it is not a reason to recalculate, hide, or mark the benchmark as passing.

