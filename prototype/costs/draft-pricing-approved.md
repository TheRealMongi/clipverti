# Task 1.11 approved planning figures

Owner selected the recommended $19 safer entry pack and approved Task 1.11 completion on 2026-11-23. This approves draft planning figures, not launch, checkout activation or proof of realised production margins.

| Pack | Source minutes | USD before customer tax | Base first-purchase contribution margin | At 5% trial conversion, same base costs |
| --- | ---: | ---: | ---: | ---: |
| Small | 60 | **$19** | **70.42%** | **62.53%** |
| Medium | 180 | **$35** | **68.29%** | **64.00%** |
| Large | 360 | **$65** | **69.54%** | **67.23%** |

One credit equals one source minute. Purchased credits do not expire; no subscription. Trial proposal adopted for subsequent implementation: five source minutes, one project, up to three watermarked 720×1280 moments, one shared master/download per moment, seven-day trial-credit and export-access expiry. Paid platform exports and free caption/trim re-renders remain as specified in the PRD.

The unit-cost budget stays **$0.035/source minute**, and the separate trial budget stays **$0.15/trial**. All rendering, failure, fee, tax-uplift, support and low-touch service assumptions are unchanged from [the detailed revision](draft-pricing-v2.md). The only pack change from that revision is Small $15 → $19. Its original $15 discussion and sensitivity remain historical, not active prices.

For a fully used Small pack, base costs are $2.10 paid processing + $1.64 payment fees + $0.38 refund/dispute reserve + $1.50 trial acquisition at 10% conversion. **$13.38 contribution remains from $19 revenue (70.42%)**. At 5% conversion, trial allocation becomes $3 and contribution is **$11.88 (62.53%)**. These are contributions before fixed overhead and other excluded costs, not net profit. Base-cost trial conversion needs to be at least about **4.31%** for the entry pack's 60% target; paid cost can be at most $0.043/source minute at 5% conversion. The combined heavy-processing/heavy-trial stress margin is only 4.11%, so this is no guarantee across every workload.

Active settings: `draft-pricing-assumptions-v3.json`. Active immutable report: `prototype/outputs/costs/draft-pricing-v3-approved.json`. The preceding calibration remains applicable to unchanged cost/workload inputs in `prototype/outputs/costs/draft-pricing-calibration-v2-final.json`; its assumptions hash intentionally identifies the earlier $15 revision. The new report binds the active $19 settings by their own hash. Original $45 and $15 drafts are retained without overwriting their evidence.

Strict TypeScript checking and fourteen pricing tests pass, including the selected price, unchanged cost/trial assumptions, contribution arithmetic and base/5%-conversion outcomes for all three packs. No provider calls, media upload, checkout mutation or spend occurred. Task 1.11 is complete by owner approval. Production rendering/trial features, Task 1.12 competitor review and Task 1.13 quality/cost gate remain separate; no launch or go decision follows from this acceptance.
