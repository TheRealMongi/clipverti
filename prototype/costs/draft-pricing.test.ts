import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {calculateDraftPricing,renderingReferenceCost} from './draft-pricing.ts';

const config=JSON.parse(readFileSync(new URL('./draft-pricing-assumptions.json',import.meta.url),'utf8'));
const revised=JSON.parse(readFileSync(new URL('./draft-pricing-assumptions-v2.json',import.meta.url),'utf8'));
const approved=JSON.parse(readFileSync(new URL('./draft-pricing-assumptions-v3.json',import.meta.url),'utf8'));
describe('conditional draft pricing economics',()=>{
  it('uses the owner-approved safer price and retains the trial and cost assumptions',()=>{
    const report=calculateDraftPricing(approved),small=report.packs[0]!;
    expect(small.priceUSD).toBe(19);
    expect(small.sourceMinutes).toBe(60);
    expect(report.packs.map(pack=>pack.priceUSD)).toEqual([19,35,65]);
    expect(small.base.margin).toBeCloseTo(0.704210526);
    expect(small.lowConversion.margin).toBeCloseTo(0.625263158);
    expect(small.base.serviceContributionUSD-small.base.trialSubsidyUSD).toBeCloseTo(13.38);
    expect(report.packs.every(pack=>pack.base.meetsTarget&&pack.lowConversion.meetsTarget)).toBe(true);
    expect(report.packs.every(pack=>!pack.stress.meetsTarget)).toBe(true);
    expect(approved.trial).toEqual(revised.trial);
    expect(approved.stageUSDPerSourceMinute).toEqual(revised.stageUSDPerSourceMinute);
  });
  it('charges full credit redemption, checkout fees, reserves and all trial users',()=>{
    const report=calculateDraftPricing(config),small=report.packs[0]!;
    expect(report.budgetUSDPerSourceMinute).toBe(0.11);
    expect(report.paddedStageUSDPerSourceMinute).toBe(0.1062);
    expect(small.base.paidProcessingUSD).toBe(6.6);
    expect(small.base.trialSubsidyUSD).toBe(5.5);
    expect(small.base.paymentFeeUSD).toBe(3.2);
    expect(small.base.refundReserveUSD).toBe(0.9);
    expect(small.base.margin).toBe(0.64);
    expect(report.packs.every(pack=>pack.base.meetsTarget)).toBe(true);
  });
  it('exposes margin failure under heavy usage and low conversion',()=>{
    const small=calculateDraftPricing(config).packs[0]!;
    expect(small.stress.meetsTarget).toBe(false);
    expect(small.stress.margin).toBeCloseTo(0.233333333);
    expect(small.base.minimumTrialConversionForTarget).toBeCloseTo(0.075342466);
  });
  it('reports an unviable market price instead of hiding the failed scenario',()=>{
    const report=calculateDraftPricing({...config,packs:[{name:'Too cheap',sourceMinutes:60,priceUSD:5}]});
    expect(report.lowestPricePackMeetsTarget).toBe(false);
    expect(report.packs[0]!.base.meetsTarget).toBe(false);
  });
  it('rejects zero conversion, invalid money, and an underfunded budget',()=>{
    expect(()=>calculateDraftPricing({...config,trial:{...config.trial,assumedTrialToPayerConversion:0}})).toThrow();
    expect(()=>calculateDraftPricing({...config,budgetUSDPerSourceMinute:0.01})).toThrow('padded');
    expect(()=>calculateDraftPricing({...config,paymentFixedUSD:-1})).toThrow();
  });
  it('finds the lowest checkout price independently of array order',()=>{
    expect(calculateDraftPricing({...config,packs:[config.packs[2],{name:'Too cheap',sourceMinutes:60,priceUSD:5}]}).lowestPricePackMeetsTarget).toBe(false);
  });
  it('derives revised rendering allowance from workload, without dropping captions or resolution',()=>{
    expect(renderingReferenceCost(revised.renderWorkloadAssumptions)).toBeCloseTo(0.0180724589147,12);
    expect(()=>calculateDraftPricing({...revised,renderWorkloadAssumptions:{...revised.renderWorkloadAssumptions,keptMoments:10}})).toThrow('Rendering allowance');
    const workload={...revised.renderWorkloadAssumptions};
    expect(renderingReferenceCost({...workload,platformVariants:3})).toBeLessThan(renderingReferenceCost(workload));
    expect(renderingReferenceCost({...workload,keptMoments:0})).toBeGreaterThan(0);
  });
  it('keeps first-purchase acquisition cost separate from service contribution',()=>{
    const report=calculateDraftPricing(revised),small=report.packs[0]!;
    expect(report.paddedStageUSDPerSourceMinute).toBe(0.03375);
    expect(small.base.paidProcessingUSD).toBe(2.1);
    expect(small.base.trialSubsidyUSD).toBe(1.5);
    expect(small.base.serviceContributionUSD).toBe(11.2);
    expect(small.base.serviceContributionUSD-small.base.trialSubsidyUSD).toBeCloseTo(9.7);
    expect(small.base.margin).toBeCloseTo(0.646666667);
    expect(report.packs.every(pack=>pack.base.meetsTarget)).toBe(true);
    expect(small.lowConversion.meetsTarget).toBe(false);
  });
  it('uses the explicit trial budget independently from paid unit cost',()=>{
    const report=calculateDraftPricing(revised);
    expect(report.trialProcessingBudgetUSD).toBe(0.15);
    expect(report.packs[0]!.lowConversion.trialSubsidyUSD).toBe(3);
    expect(report.packs[0]!.base.minimumTrialConversionForTarget).toBeCloseTo(0.068181818);
    expect(report.packs[0]!.base.maximumUnitCostForTarget).toBeCloseTo(0.046666667);
  });
  it('does not solve high costs merely by lowering the price',()=>{
    const unchangedCosts=calculateDraftPricing({...config,packs:revised.packs});
    expect(unchangedCosts.lowestPricePackMeetsTarget).toBe(false);
    expect(calculateDraftPricing(revised).packs.every(pack=>!pack.stress.meetsTarget)).toBe(true);
  });
  it('rejects invalid workload and missing revised trial costs',()=>{
    expect(()=>renderingReferenceCost({...revised.renderWorkloadAssumptions,platformVariants:0})).toThrow();
    expect(()=>calculateDraftPricing({...revised,trial:{...revised.trial,budgetUSD:undefined}})).toThrow('separate');
  });
  it('keeps trial master/edit work within its separate reference budget',()=>{
    const rates=revised.stageUSDPerSourceMinute as Record<string,number>;
    const workload=revised.renderWorkloadAssumptions;
    const trialRender=revised.trial.maximumMoments*1.5*2*workload.sampleUSDPerOutputMinute*workload.captionAndLayoutCostMultiplier;
    const other=Object.entries(rates).filter(([stage])=>stage!=='rendering').reduce((sum,[,cost])=>sum+cost,0)*revised.trial.sourceMinutes;
    expect((trialRender+other)*revised.retryAndUnmeasuredMultiplier).toBeCloseTo(0.136057372093);
    expect((trialRender+other)*revised.retryAndUnmeasuredMultiplier).toBeLessThan(revised.trial.budgetUSD);
  });
  it('shows the safer entry alternative without making it the active price',()=>{
    const alternative=calculateDraftPricing({...revised,packs:[{name:'Small',sourceMinutes:60,priceUSD:19}]}).packs[0]!;
    expect(alternative.lowConversion.margin).toBeCloseTo(0.625263158);
    expect(calculateDraftPricing(revised).packs[0]!.priceUSD).toBe(15);
  });
  it('retains the cost of reviewing suggestions even if no moments are exported',()=>{
    const workload=revised.renderWorkloadAssumptions;
    const previewOnly=renderingReferenceCost({...workload,keptMoments:0});
    expect(previewOnly).toBeCloseTo(workload.moments*workload.secondsPerMoment/60*workload.previewResolutionCostMultiplier
      *workload.encodesPerVariantIncludingEdits/workload.sourceMinutes*workload.sampleUSDPerOutputMinute*workload.captionAndLayoutCostMultiplier);
    expect(()=>renderingReferenceCost({...workload,keptMoments:11})).toThrow();
  });
});
