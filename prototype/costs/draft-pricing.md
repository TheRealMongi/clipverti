# Task 1.11 draft pricing and trial

**Superseded draft.** The owner requested a market-led revision before approval. The active proposal is now [draft-pricing-v2.md](draft-pricing-v2.md): $15/60 minutes, $35/180 and $65/360, with separate rendering, trial and sensitivity analysis. This original $45 proposal and its original assumptions/output are preserved as historical evidence, not active prices.

Status: prepared for owner review, not launch approved. No checkout products have been created. This is a conditional planning model based on the nine-source pilot, not a claim that production margin is measured or that customers will pay these prices. Task 1.12's competitor recheck and Task 1.13's written quality/cost gate remain separate.

## Calibration and allowances

| Stage | Measured reference | Draft USD/source minute | Basis |
| --- | --- | ---: | --- |
| Transcription | Three full-source Deepgram receipts: $0.663 / 152.9676 audio minutes ≈ $0.00433425/minute | 0.0044 | Round up the observed request ratio. Six local WhisperX transcripts do not establish hosted full-transcription cost. No free provider credits assumed. |
| Analysis | Nine Modal analyses: $0.06877241 / 394.279045 source minutes ≈ $0.00017442/minute | 0.0004 | Pooled measured cost; per-source reserve exceeds the largest individually billed sample ratio. The first four sources remain a shared bill. |
| Selection | Known accepted usage at saved current tariff plus missing-usage reserve; highest source ratio ≈ $0.000620/minute | 0.0020 | Planning allowance above the observed/reference sample; do not assume free fallback will always be available. |
| Rendering | Corrected Modal app: $0.00512384 for two 43-second 720×1280 renders ≈ $0.00357477/output minute | 0.0500 | Extrapolate 10 moments × 90 seconds × six distinct platform variants × two encodes including an edit, per 60 source minutes. This is three encoded output minutes/source minute. Multiply sample cost by 2.25 for pixel area at 1080×1920 and by two for captions/layout: ≈ $0.04826/source minute, rounded up. These scaling factors are unmeasured assumptions. |
| Storage/transfer | Cloudflare R2 Standard public rates; production byte/request usage unmeasured | 0.0030 | Allowance for source seven-day retention, clips thirty-day retention, private staging and operations. Direct R2 egress is free; other services' transfer costs are not assumed free. |
| Orchestration/email | Not measured in prototype | 0.0050 | Explicit planning allowance. Includes a provision for shared API/database/email costs; actual per-minute allocation depends on volume. |
| Startup | Measured readiness and $0.00069897 startup app usage; production per-job overhead unmeasured | 0.0010 | Allowance, not an observed full-job startup invoice. |
| Variable support | Not measured in prototype | 0.0050 | Allowance; no salaried staffing or acquisition-campaign budget assumed covered. |

Stage allowances sum to **$0.0708/source minute**. A **1.5× retry and unmeasured-work provision** gives $0.1062, rounded to **$0.11/source minute**. Failed experiments are retained in historical receipts rather than divided into a production unit rate. Free provider credits, free tiers, unused purchased credits and indefinite free-model availability provide no margin subsidy in this model.

The rendering envelope is a modelling assumption, not a shipped clip-count cap or promise. Multiple platform exports and one re-encode per variant are budgeted; further caption/trim edits remain free to the customer as required, but their cost must be monitored and the model revised if two encodes per variant is insufficient. Shorter sources with the same ten moments, noisy inputs, extra variants, expensive encodes, more edits or higher support load can exceed this budget. The stress scenario uses $0.19/minute and 5% trial conversion to expose that risk. No product requirement is removed to make the margin pass.

Official rates checked 2026-11-23: [Paddle](https://www.paddle.com/pricing) publishes 5% + $0.50 per checkout; this is a fee reference, not Task 6.1's final provider/country decision. [R2 Standard](https://developers.cloudflare.com/r2/pricing/) lists $0.015/GB-month, $4.50/million Class A and $0.36/million Class B operations, with no direct egress charge. No free-tier deduction is taken; rounding, production volume and other services remain to validate. The R2 allowance is not a precise monthly bill forecast.

## Packs and margin

One credit remains one source minute. Packs are prepaid, in USD, with no subscription and no purchased-credit expiry. Same product capabilities across packs; the difference is minutes and unit price. Assume every purchased credit is redeemed, without relying on breakage.

| Draft pack | Source minutes | Price before customer tax | USD/minute | Modelled margin including trial allocation |
| --- | ---: | ---: | ---: | ---: |
| Small | 60 | $45 | $0.7500 | 64.0% |
| Medium | 180 | $100 | $0.5556 | 66.2% |
| Large | 360 | $190 | $0.5278 | 68.0% |

Prices are cost-floor proposals for occasional small-business/marketer use, not willingness-to-pay findings. Customer validation and Task 1.12's competitor review can change the proposed prices before launch.

For the lowest pack: $45 revenue excluding sales tax − $6.60 processing − $3.20 payment fee − $0.90 refund/dispute reserve − $5.50 allocated trial cost = **$28.80**, or **64%**. The payment fee models 5% of a checkout with 20% added tax, plus $0.50. The 20% is a sensitivity assumption, not tax guidance or a universal rate; tax-inclusive display and other jurisdictions need recalculation. The separate 2% revenue reserve is an assumption for refunds/disputes. Fixed fees are applied once per pack purchase.

The measure here is contribution after variable service/payment/support allowances and allocated trial costs. It is a conservative planning proxy for the PRD gross-margin target, not a reviewed accounting gross-profit statement or net-profit forecast. Fixed payroll, marketing acquisition campaigns, legal work, development costs, payout/FX costs and exceptional provider/dispute fees are not established; higher effective fees require recalculation. There is no launch profitability claim.

## Free trial proposal

**Five source minutes, one project, once per verified eligible user; trial credits and watermarked export access expire after seven days from grant.** A trial source must fit within the five-minute allowance; no new partial-source selection feature is presumed. This is a small functional sample, not a full 30–90 minute source run. Paid credits never expire. Seven-day trial export access is distinct from the proposed thirty-day clip deletion schedule: expired trial access is disabled even if an object awaits deletion. Later implementation must enforce watermark/access expiry server-side.

At $0.11/minute, one fully redeemed trial budgets **$0.55** of processing, including the model's retry provision. Assume **10% of trial users buy**: ten fully used trials allocate $5.50 to each payer. This includes the converting user's trial. The model charges that entire acquisition allocation against every pack rather than assuming repeat purchases. Verified email plus device/network controls are required under Req 53; they reduce abuse but do not prove the assumed conversion rate. Trial accounts must not be able to multiply the grant by creating projects.

The lowest pack needs trial conversion of about **7.54% or better**, holding all other base assumptions constant, to retain the 60% target. At 5% conversion alone its margin is about 51.78%. With both $0.19/minute processing and 5% conversion, margins fall to **23.33%, 38.30%, 45.74%** for Small/Medium/Large. Those failures are retained in the report. The minimum tax-exclusive Small price in the base model is $39.375; in the combined stress model it is $96.5625. These are algebraic cost floors, not price recommendations.

Do not advertise a proven 60% production margin or release these packs based on this spreadsheet alone. At the pricing/gate stage, validate real end-to-end jobs and trial conversion, revise the proposed packs/allowance if the envelope fails, and retain the nine-source versus roughly twenty-source sampling limitation. The original quality result remains 33/90 Keep (36.67%); pricing does not resolve that separate quality gap or imply a go decision.

## Reproduction and validation

`draft-pricing-assumptions.json` holds all stage allowances, workload factors, fees, conversion and pack settings. `draft-pricing.ts` validates finite inputs and probabilities, full redemption, budget coverage and the lowest-price pack target; it calculates base/stress costs and conversion/price thresholds. Run from the repository root:

```
node prototype/costs/draft-pricing.ts prototype/costs/draft-pricing-assumptions.json prototype/outputs/costs/draft-pricing.json
```

The immutable report records the assumptions SHA-256. `prototype/outputs/costs/draft-pricing-calibration.json` binds the five calibration evidence files by hash. Strict TypeScript checking and five targeted money/scenario tests pass; initial unchecked-array TypeScript diagnostics were corrected before acceptance. No additional provider call, upload, account change or spending occurred. Task 1.11 remains unchecked pending owner approval.
