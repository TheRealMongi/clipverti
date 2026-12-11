# Task 1.11 revised draft — market-led entry price

**Superseded price selection:** owner subsequently chose the $19/60-minute alternative and approved Task 1.11 completion. See [the approved figures](draft-pricing-approved.md). The detailed workload/trial assumptions below are retained and unchanged; the $15 recommendation is historical.

Status: prepared for owner review, not launch approved. Replaces the unapproved $45/60-minute proposal. No provider processing, spending, checkout product or production feature was created by this revision.

## Revised recommendation

| Prepaid pack | Source minutes | USD before customer tax | USD/source minute | Service contribution margin | First-purchase contribution after trial allocation |
| --- | ---: | ---: | ---: | ---: | ---: |
| Small | 60 | **$15** | 0.2500 | 74.67% | **64.67%** |
| Medium | 180 | **$35** | 0.1944 | 72.57% | **68.29%** |
| Large | 360 | **$65** | 0.1806 | 71.85% | **69.54%** |

One credit remains one source minute; paid credits do not expire. Same paid capabilities across packs, no subscription or surcharge for caption/trim re-renders. Assume full credit redemption, no free cloud credits, no permanent free-model availability and no revenue from unused balances.

The entry ticket falls from $45 to $15 without increasing processing minutes to mask the price. The smaller pack matches a competitor's monthly entry payment but gives fewer minutes: [OpusClip Starter](https://www.opus.pro/pricing) is $15/month for 150 credits, and [its credit rules](https://help.opus.pro/docs/article/how-are-credits-consumed) define processing credits per source minute. Checked 2026-11-23. Clipverti's $0.25/minute remains 2.5× that fully used Starter rate. The intended value is occasional use with non-expiring credits and no renewal, not a claim of being cheapest or demonstrably better. Frequent users may still prefer subscriptions. No willingness-to-pay evidence exists yet.

## What was wrong with the original cost model

The old render forecast assumed ten 90-second moments, all six platform variants distinct and encoded twice, for every source hour. That is 180 encoded output minutes per source hour, even if most suggestions are discarded. It then added pixel/caption multipliers and a 50% general provision. It treated a heavy workload as the normal workload and multiplied that high paid-unit budget into every trial. Control-plane/support allowances also had no measured basis sufficient to justify presenting them as established costs.

The revised forecast follows PRD Req 32's one-preview-per-moment flow: produce a shared review preview, then create requested platform exports for kept moments. It still budgets **six distinct final variants**, rather than assuming platform-specific layouts/captions are identical. Native receipt reuse exists, but cross-platform sharing is not proven and earns no discount in the active model. An early exploration of a 1.5-variant average is explicitly abandoned; its output/assumptions remain saved separately.

On-demand exports, cache-safe reuse and efficient caption updates must be implemented/verified in later production tasks; they are an intended execution design, not a new feature claimed complete by this costing work. All selected platform exports must remain available. If production eagerly renders every variant for every suggestion, this cheaper forecast does not apply. No paid clip-count or edit cap is introduced to force the margin to pass.

## Revised rendering calculation

The corrected Modal app cost $0.00512384 for two 43-second 720×1280 native renders. That is **$0.003574772/output minute**, including its measured app overhead. The new calibration retains that receipt rather than replacing it with a hoped-for GPU rate.

Planning workload per **45-minute source**:

- Ten one-minute review previews at 720×1280, one preview per moment.
- Six kept one-minute moments, each exported to all six selected platform versions at 1080×1920.
- A 1.25× encode allowance for edits, applied to both preview and export work. Additional edits remain free; 1.25 is an unmeasured average, not an enforced quota.
- 2.25× estimated pixel-cost scaling for final 1080 renders, plus 2× estimated caption/layout overhead on all renders. These are retained assumptions, not measured 1080/caption benchmarks.

Formula: `(10 + 6 × 6 × 2.25) × 1.25 × $0.003574772 × 2 / 45` = **$0.018072459/source minute**, rounded to $0.0181. The six-kept assumption is the 60% quality target, not the current lower Keep result used as a cost discount.

Nine corpus sources average 43.81 minutes. The historical 128 encode observations average 49.62 output seconds (median 46.82), supporting examination of a 60-second base duration rather than using the maximum 90 seconds for every moment. Repeated edits/history are not independent customer jobs, and technically blocked suggestions are missing from those renders; this is limited calibration, not a distribution guarantee. Short sources, longer clips, more kept moments and frequent edits must be tested separately. Better quality must never be suppressed to meet this cost envelope.

## Per-source-minute budget

| Component | Revised USD/minute | Evidence or assumption |
| --- | ---: | --- |
| Deepgram transcription | 0.0044 | Rounded up from observed $0.00433425/minute for three full-source requests; diarization included in those requests. |
| Modal analysis | 0.0004 | Above pooled $0.00017443/minute and the largest individually attributed sample ratio. |
| Selection | 0.0008 | Above the highest accepted-chain current-tariff reference including missing-usage reserve, about $0.000620/minute. Historical actual bills remain unknown. |
| Preview and final rendering | 0.0181 | Workload calculation above. |
| Storage/transfer | 0.0010 | Planning allowance, not a measured production bill. |
| Orchestration/email | 0.0010 | Low-touch variable allowance, not proof of fixed monthly service-fee recovery. |
| Startup | 0.0003 | Per-minute allowance with batched work; do not start a GPU app for every tiny edit. |
| Variable support | 0.0010 | Low-touch assumption; manual editing/support cannot be financed at this allowance. |
| **Stage total** | **0.0270** | Measured references plus explicit assumptions. |
| **After 1.25× retry/unmeasured provision** | **0.03375** | Failure reserve is additional to planned edits. |
| **Rounded planning budget** | **0.0350** | **$2.10 per 60 source minutes.** |

At a hypothetical 10 Mbit/s output, six one-minute kept moments × six versions store 2.7 GB. Thirty days at the [R2 Standard](https://developers.cloudflare.com/r2/pricing/) $0.015/GB-month rate is $0.0405. A maximum 5 GB source retained seven days adds $0.0175; combined $0.058/45 minutes ≈ $0.001289/minute before operations. This illustrative large-file case exceeds the bare $0.001 storage line and must use part of the general provision; it is not quietly assigned zero. Higher output bitrates, staging duration, billing rounding and duplicated intermediates require remeasurement. Direct R2 egress does not establish every service's transfer cost as free. No free-tier deduction is used.

The lower orchestration/support/startup lines are service-design budgets, not newly measured savings. They require low-touch support, short-lived staging, batching and sensible allocation of shared services. Fixed hosting, salaries and acquisition marketing remain outside this variable contribution calculation and must be covered from contribution. If production cannot meet the budgets, optimise the work or revise the draft; do not claim those costs disappeared.

## Trial revised separately

Propose **five source minutes, one project, up to three moments, one watermarked 720×1280 download per moment**, with seven-day trial-credit/export access expiry. A trial is a limited sample, not six distinct platform-specific downloads for each moment. Paid packs retain all selected platforms. This is a proposed change to the earlier uncapped trial, requiring owner acceptance; no implementation is claimed. Purchased credits never expire. Trial sources must fit the five-minute allowance; no new partial-source editing feature is presumed.

One shared 720p master per trial moment, up to three 90-second moments, and two encodes/master including edit allowance: `3 × 1.5 × 2 × $0.003574772 × 2` ≈ **$0.064346 rendering**. Other stage allowances for five source minutes total $0.0445. With 1.25× failure/unmeasured provision, the trial reference is **$0.136057**, rounded to a **$0.15/trial** budget. A combined heavy-trial scenario retains **$0.60/trial**. These are workload estimates, not new hosted trial measurements or a claim that watermarking itself cuts costs.

At 10% trial-to-payer conversion, ten fully redeemed trials allocate **$1.50 to the first purchase**, including the converting customer's own trial. At 5% conversion that becomes **$3.00**. The original model allocated $5.50 under its inflated $0.55/trial forecast. Trial costs are not removed from profitability: service contribution is shown before acquisition, first-purchase contribution after acquisition. Repeat purchases do not acquire the same customer again; no repeat purchases are assumed to make the first purchase pass.

Verified email/device/network controls are still required by Req 53. They do not guarantee conversion or stop all abuse. Monitor trial redemption costs and conversion as a cohort; an unbounded stream of free users is not sustainable at any fixed entry price. Additional support, abuse and marketing spend can consume the apparent margin.

## Entry-pack economics and failure boundaries

For **$15 / 60 minutes**, the base case is $15 − $2.10 paid processing − $1.40 payment fee − $0.30 refund/dispute reserve − $1.50 trial acquisition = **$9.70 contribution, 64.67%**. This is not net profit. The fee assumption remains [Paddle's](https://www.paddle.com/pricing) published 5% + $0.50 applied to a checkout with hypothetical 20% added tax; revenue excludes customer tax. A separate 2% revenue reserve remains. Provider choice, country and actual tax/FX/payout fees are still Task 6.1 matters.

| Small-pack sensitivity | Contribution margin | Meets 60%? |
| --- | ---: | --- |
| $0.035/minute paid cost; $0.15 trial; 10% conversion | 64.67% | Yes |
| Same costs; 5% conversion | 54.67% | **No** |
| $0.05/minute paid cost; $0.15 trial; 10% conversion | 58.67% | **No** |
| $0.07/minute paid cost; $0.60 trial; 5% conversion | −19.33% | **No** |
| Alternative $19/60-minute price; base cost; 5% conversion | 62.53% | Yes |

The $15 pack needs **at least 6.82% conversion**, with $0.15/trial and other base assumptions fixed. At 10% conversion it can tolerate paid cost up to about **$0.04667/minute** before missing the target. If conversion settles near 5%, the same model's entry floor is $17.50: **$19/60 minutes is a safer fallback**, subject to a new owner decision, not an automatic price change. It is still much lower than the original $45, but is not as attractive an entry ticket as $15.

The $15 proposal is therefore a **conditional market-test price**, not launch sign-off or proof of sustainable realised gross margin. Retain a no-go on claiming the margin until end-to-end jobs, output counts, edit rates, support and cohort trial costs/conversion support it. The 33/90 original Keep result remains unchanged and is a separate quality gate. Task 1.12's full competitor/top-up review remains unchecked; these market facts inform the owner-requested revision, not a retroactive approval of that task.

## Artifacts and verification

Active inputs: `draft-pricing-assumptions-v2.json`. Calculator: `draft-pricing.ts`. Active output: `prototype/outputs/costs/draft-pricing-v2-final.json`. Render/trial calibration and hashes: `draft-pricing-calibration-v2-final.json` in that directory. Sensitivity output: `draft-pricing-sensitivity-v2.json`, covering 45 price/cost/conversion combinations and retaining failed options.

Reproduce the main report from the repository root:

```
node prototype/costs/draft-pricing.ts prototype/costs/draft-pricing-assumptions-v2.json prototype/outputs/costs/draft-pricing-v2-final.json
```

The calculator now reports failed margin scenarios instead of throwing them away. Version-one settings/output remain intact and their economics have regression coverage. The intermediate 1.5-variant exploration is not the active proposal; its exact original assumptions were archived and checked against its saved response hash. Type checking and thirteen pricing tests cover the old figures, revised rendering formula, scenario failures, budget validation, separate trial costs, service/acquisition distinction, trial render workload, safer-price alternative and threshold calculations. Task 1.11 remains unchecked pending owner review.
