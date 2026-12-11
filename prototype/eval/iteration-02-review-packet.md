# Lecture development review — ten technical survivors

Ten clips have rendered locally and passed frame, full-decode, audio-duration, geometry and hash verification. This is a separate review set from the earlier section proposal pool. It is **not newly generated sentence-v3 output, a blind benchmark or a replacement for the frozen original scores**. All 33 historical outcomes remain in the [frame audit](iteration-02-frame-results.md).

Please judge each clip as a viewer: is it worth keeping, does it make sense by itself, and does it begin and end cleanly? A short Keep/Remove answer and reason is enough. Any later owner-directed edit remains a separate amendment, not an automatic Keep.

**10 of 10 reviewed: 9 Keep, 1 Remove (90% of this survivor set).** Clip 4 was removed because it ends before the lecturer completes his point. Clip 8 was kept despite having no ending buffer. Clip 3 received positive feedback on tracking and switching to a wide shot. All exact reasons remain in the decision queue. This conditional development result does not replace the frozen benchmark. The [pending queue](iteration-02/development-review-queue.json) binds the exact video bytes. Review order is a stable ordinal, not a fresh model ranking.

| Review | Source interval | Clip |
| --- | --- | --- |
| 1 | 00:20.821–01:19.813 | [Watch clip 1](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-02-lecture/ADDED-10-rank-1-186ce263ad77c29b9361c17fc81d0c29a651d59924a987b645558653610523b0.mp4) |
| 2 | 14:39.479–15:15.916 | [Watch clip 2](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-02-lecture/ADDED-10-rank-2-3f1b3fff770cdf2796a0eef659fd12de91ad07264fe78ebf0fd8e53e71eb7cfd.mp4) |
| 3 | 20:39.840–21:57.050 | [Watch clip 3](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-02-lecture/ADDED-10-rank-3-ea0c868a04639e7b9aeb47ed20f62649eaac14b0f05f38383358d3ae510a940e.mp4) |
| 4 | 22:40.761–23:53.500 | [Watch clip 4](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-02-lecture/ADDED-10-rank-4-8240dd032f01de5c227debd9e8ef5e7bd50b49442408b9d2f4618fa6bce159cb.mp4) |
| 5 | 24:19.126–25:29.129 | [Watch clip 5](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-02-lecture/ADDED-10-rank-5-ddf4b6c48906796da7725ff25ab6e4fb5fe044f1329f7374cbcbd6689ccf4d85.mp4) |
| 6 | 27:19.973–27:57.411 | [Watch clip 6](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-02-lecture/ADDED-10-rank-6-ff9f8dc34fbc743406bffb1013deec223ca9b9d340896e0a326306d5d50e6794.mp4) |
| 7 | 25:57.424–26:29.656 | [Watch clip 7](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-02-lecture/ADDED-10-rank-7-b477ad18327f2710e508f3934fbaadeb95f357db77d6a38fbf1354d688fddd09.mp4) |
| 8 | 29:22.696–30:51.518 | [Watch clip 8](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-02-lecture/ADDED-10-rank-8-ac46badb83b7fa0f779e0d8b4941bbfe684890a028501c9b7ac793814fbc5ac6.mp4) |
| 9 | 37:25.379–37:54.942 | [Watch clip 9](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-02-lecture/ADDED-10-rank-9-3e9341d7ec9108f28aa0367d05da2b068f59fd10fdc190b4ae43d87f786db5f3.mp4) |
| 10 | 37:57.210–38:25.973 | [Watch clip 10](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-02-lecture/ADDED-10-rank-10-a931bf84701987a7b7939511db9e3ccfc2a5ada25d72f7d91014e1b973e8f0ce.mp4) |

## Verification and cost scope

[Render result](/media/dlaminimongi/Storage/devs/clipverti/prototype/outputs/reviews/iteration-02-lecture/renders-199237d5a25ec1d5529c934b418a978263502e0a74cf42c2c9cd75093f449de4.json) has SHA-256 `c351a7a85e323383d7656f5b55ab8e1dcc81c7892c7a12f4c42dac789de9d8b7`. The runner exited 0, its lock is absent and no temporary render remains. All ten have 720 × 1280 H.264 video and AAC audio; each passed the existing full decoder and exact planned frame schedule/audio tolerance checks. Two sampled screenshots (clips 1 and 6) show normal colour and geometry; that sample does not certify every visual frame or editorial quality.

Rendering used the existing sequential local worker, two codec threads and one filter thread. No Groq, transcription, hosted compute, upload or credit purchase was used. Local timing measurements are recorded separately from the frozen production cost ledger; they are not hosted cost or production-margin evidence.

Next: collect ten Keep/Remove decisions for this exposed survivor set, while preserving the original lecture 3/10 and global 33/90 results and the approved iterate gate. A future independent pre-registered benchmark is still required for a go decision.

Completed update: all ten verdicts are recorded. See [review results](iteration-02-review-results.md): nine Keep, one Remove, limited to this post hoc survivor set. The preceding collection instruction is historical; no verdict remains pending.
