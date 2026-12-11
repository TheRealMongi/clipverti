# Historical lecture pool — native frame preflight

Completion update: **all ten local review renders finished and passed verification**. See the [review packet](iteration-02-review-packet.md) and [verification receipt](iteration-02/render-verification.json). The render runner exited 0; its lock and partial outputs are absent. The original scope and in-progress checkpoint below are retained as history. Editorial review remains pending.

The local probe completed successfully: of **33 historical section proposals**, fourteen pass the new context-preserving sentence/word preflight and **ten** have native source frames inside their safe boundary intervals. Nineteen sentence/preflight flags and four additional native-frame flags are retained.

These ten are a post hoc technical survivor set from the earlier context-v2 pool. They are not newly generated sentence-v3 proposals, a new blind benchmark or an editorial Keep score. The previous ten-candidate result with only four frame-safe cuts remains unchanged. The original 3/10 source and 33/90 global Keep results also remain frozen.

## Evidence

[Immutable audit](iteration-02/frame-preflight/audit-76aee45a7505d1fc989506d8ce557c03a2ec45615838716d2f7d5a21a13d7259.json) has SHA-256 `c742f120a96669219f89080edc5be85ce54b3e9c12d33652a853586d5b38bc1c`. Existing strict native-frame validation checked every input cut and outcome. Source bytes were checked before and after the probe. Native boundaries were also checked against transcript words. No API call, upload or provider charge occurred.

The four frame flags are `no_source_frame_in_safe_interval`; source frames were not invented or safe intervals widened. All ten frame-safe candidates can be assessed without another generation or ranking call. Since exactly ten survive, a ranking call could only change their order.

## Outcomes

| Candidate provenance | Word/sentence result | Native-frame result |
| --- | --- | --- |
| section-1-rank-1 | eligible | safe |
| section-1-rank-2 | needs_review | not_eligible |
| section-1-rank-3 | needs_review | not_eligible |
| section-2-rank-1 | needs_review | not_eligible |
| section-2-rank-2 | needs_review | not_eligible |
| section-2-rank-3 | needs_review | not_eligible |
| section-3-rank-1 | needs_review | not_eligible |
| section-3-rank-2 | needs_review | not_eligible |
| section-3-rank-3 | needs_review | not_eligible |
| section-4-rank-1 | needs_review | not_eligible |
| section-4-rank-2 | needs_review | not_eligible |
| section-4-rank-3 | eligible | safe |
| section-5-rank-1 | eligible | needs_review |
| section-5-rank-2 | eligible | needs_review |
| section-5-rank-3 | needs_review | not_eligible |
| section-6-rank-1 | needs_review | not_eligible |
| section-6-rank-2 | eligible | needs_review |
| section-6-rank-3 | eligible | safe |
| section-7-rank-1 | needs_review | not_eligible |
| section-7-rank-2 | eligible | safe |
| section-7-rank-3 | eligible | safe |
| section-8-rank-1 | eligible | safe |
| section-8-rank-2 | eligible | safe |
| section-8-rank-3 | eligible | needs_review |
| section-9-rank-1 | eligible | safe |
| section-9-rank-2 | needs_review | not_eligible |
| section-9-rank-3 | needs_review | not_eligible |
| section-10-rank-1 | needs_review | not_eligible |
| section-10-rank-2 | needs_review | not_eligible |
| section-10-rank-3 | needs_review | not_eligible |
| section-11-rank-1 | needs_review | not_eligible |
| section-11-rank-2 | eligible | safe |
| section-11-rank-3 | eligible | safe |

## Local review-render scope

Prepared ten sequential local renders at the existing 720 × 1280 preset, using the existing worker with two codec threads, one filter thread and lower process priority. The set totals **532.199 seconds** of source content. Existing reframing, source-hash, frame-schedule, full-decode and audio-duration checks remain in force. No hosted service is involved. The run is idempotent and refuses to overwrite incomplete or invalid outputs.

[Render plan](../outputs/reviews/iteration-02-lecture/render-plan-38e45d3cf27e8b726a32004919bbdcae0d02badd9b9533b91f6078c07f78e4a3.json) binds the native audit, subset/provenance map, reframing result, source and implementation hashes. `snappingSha256` in the reframing request binds the explicit native-frame subset artifact carrying the cuts. Ordinals 1–10 are review order, not a fresh model ranking. Rendering is underway; completion and review verdicts must be recorded separately.

Semantic risks remain even where punctuation is complete. For example, some law-of-cosines passages stop before the full formula or derivation promised by their hooks. These are risks to assess, not fabricated owner verdicts. A later review of this survivor set must remain separate from the failed original output and any future pre-registered independent benchmark.
