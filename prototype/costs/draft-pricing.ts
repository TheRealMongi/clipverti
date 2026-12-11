import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {publishTranscript} from '../stages/transcript-corpus.ts';

const nonnegative=z.number().finite().nonnegative();
const positive=nonnegative.positive();
const probability=positive.max(1);
const rate=nonnegative.lt(1);
const packSchema=z.object({name:z.string().min(1),sourceMinutes:positive.int(),priceUSD:positive}).strict();
const renderWorkloadSchema=z.object({sourceMinutes:positive,moments:positive.int(),keptMoments:nonnegative.int(),secondsPerMoment:positive,
  platformVariants:positive.min(1),encodesPerVariantIncludingEdits:positive.min(1),
  previewResolutionCostMultiplier:positive,resolutionCostMultiplier:positive,captionAndLayoutCostMultiplier:positive,
  sampleUSDPerOutputMinute:positive}).strict().refine(value=>value.keptMoments<=value.moments,'Kept count exceeds proposed moments.');
const configSchema=z.object({schemaVersion:z.union([z.literal(1),z.literal(2)]),status:z.literal('draft_not_launch_approved'),
  currency:z.literal('USD'),creditSourceMinutes:z.literal(1),paidCreditsExpire:z.literal(false),
  targetMargin:rate,stageUSDPerSourceMinute:z.record(z.string(),nonnegative),
  retryAndUnmeasuredMultiplier:positive.min(1),budgetUSDPerSourceMinute:positive,
  paymentFeeRate:rate,paymentFixedUSD:nonnegative,checkoutTaxRateAssumption:nonnegative,
  refundAndDisputeReserveRate:rate,
  trial:z.object({sourceMinutes:positive.int(),maximumProjects:z.literal(1),expiryDays:positive.int(),
    watermarkedExports:z.literal(true),assumedTrialToPayerConversion:probability,
    maximumMoments:positive.int().optional(),exportHeight:positive.int().optional(),
    budgetUSD:positive.optional(),stressBudgetUSD:positive.optional()}).strict(),
  packs:z.array(packSchema).min(1),stressUSDPerSourceMinute:positive,stressTrialToPayerConversion:probability
}).passthrough();
type Config=z.infer<typeof configSchema>;
type Pack=z.infer<typeof packSchema>;
const rounded=(value:number)=>Number(value.toFixed(9));

/** Economic scenario only. Tax is excluded from revenue, but included in assumed payment fees. */
function packScenario(config:Config,pack:Pack,unitCost:number,conversion:number,trialCostUSD:number) {
  const paidProcessingUSD=pack.sourceMinutes*unitCost;
  // First purchase bears the full cohort acquisition cost. Repeat-purchase contribution is shown separately.
  const trialSubsidyUSD=trialCostUSD/conversion;
  const paymentFeeUSD=pack.priceUSD*(1+config.checkoutTaxRateAssumption)*config.paymentFeeRate+config.paymentFixedUSD;
  const refundReserveUSD=pack.priceUSD*config.refundAndDisputeReserveRate;
  const totalCostUSD=paidProcessingUSD+trialSubsidyUSD+paymentFeeUSD+refundReserveUSD;
  const margin=(pack.priceUSD-totalCostUSD)/pack.priceUSD;
  const serviceContributionUSD=pack.priceUSD-paidProcessingUSD-paymentFeeUSD-refundReserveUSD;
  const availableForTrialsUSD=pack.priceUSD*(1-config.targetMargin)-paidProcessingUSD-paymentFeeUSD-refundReserveUSD;
  const minimumConversion=availableForTrialsUSD>0?trialCostUSD/availableForTrialsUSD:null;
  const denominator=1-config.targetMargin-config.paymentFeeRate*(1+config.checkoutTaxRateAssumption)-config.refundAndDisputeReserveRate;
  const minimumPriceUSD=denominator>0?(paidProcessingUSD+trialSubsidyUSD+config.paymentFixedUSD)/denominator:null;
  return {paidProcessingUSD:rounded(paidProcessingUSD),trialCostUSD:rounded(trialCostUSD),trialSubsidyUSD:rounded(trialSubsidyUSD),
    serviceContributionUSD:rounded(serviceContributionUSD),serviceMargin:rounded(serviceContributionUSD/pack.priceUSD),
    paymentFeeUSD:rounded(paymentFeeUSD),refundReserveUSD:rounded(refundReserveUSD),
    totalCostUSD:rounded(totalCostUSD),margin:rounded(margin),meetsTarget:margin+1e-12>=config.targetMargin,
    minimumTrialConversionForTarget:minimumConversion===null?null:rounded(minimumConversion),
    maximumUnitCostForTarget:rounded((pack.priceUSD*(1-config.targetMargin)-paymentFeeUSD-refundReserveUSD-trialSubsidyUSD)/pack.sourceMinutes),
    minimumPriceUSD:minimumPriceUSD===null?null:rounded(minimumPriceUSD)};
}

export function renderingReferenceCost(value:unknown) {
  const workload=renderWorkloadSchema.parse(value);
  const previewMinutes=workload.moments*(workload.secondsPerMoment/60)*workload.previewResolutionCostMultiplier;
  const exportMinutes=workload.keptMoments*(workload.secondsPerMoment/60)*workload.platformVariants*workload.resolutionCostMultiplier;
  return (previewMinutes+exportMinutes)*workload.encodesPerVariantIncludingEdits/workload.sourceMinutes
    *workload.sampleUSDPerOutputMinute*workload.captionAndLayoutCostMultiplier;
}

export function calculateDraftPricing(value:unknown) {
  const config=configSchema.parse(value);
  let renderReferenceUSD:number|null=null;
  if(config.schemaVersion===2) {
    renderReferenceUSD=renderingReferenceCost(config.renderWorkloadAssumptions);
    if(config.stageUSDPerSourceMinute.rendering===undefined||config.stageUSDPerSourceMinute.rendering+1e-12<renderReferenceUSD)
      throw new Error('Rendering allowance is below the configured workload reference.');
    if(config.trial.budgetUSD===undefined||config.trial.stressBudgetUSD===undefined)
      throw new Error('Revised trial needs separate base and stress budgets.');
  }
  if(new Set(config.packs.map(pack=>pack.name)).size!==config.packs.length)throw new Error('Duplicate pack name.');
  const stageValues=Object.values(config.stageUSDPerSourceMinute);
  if(!stageValues.length)throw new Error('No stage costs supplied.');
  const paddedStageCost=stageValues.reduce((sum,cost)=>sum+cost,0)*config.retryAndUnmeasuredMultiplier;
  if(config.budgetUSDPerSourceMinute+1e-12<paddedStageCost)throw new Error('Budget is below padded stage costs.');
  const packs=config.packs.map(pack=>({...pack,priceUSDPerSourceMinute:rounded(pack.priceUSD/pack.sourceMinutes),
    base:packScenario(config,pack,config.budgetUSDPerSourceMinute,config.trial.assumedTrialToPayerConversion,
      config.trial.budgetUSD??config.trial.sourceMinutes*config.budgetUSDPerSourceMinute),
    lowConversion:packScenario(config,pack,config.budgetUSDPerSourceMinute,config.stressTrialToPayerConversion,
      config.trial.budgetUSD??config.trial.sourceMinutes*config.budgetUSDPerSourceMinute),
    stress:packScenario(config,pack,config.stressUSDPerSourceMinute,config.stressTrialToPayerConversion,
      config.trial.stressBudgetUSD??config.trial.sourceMinutes*config.stressUSDPerSourceMinute)}));
  const lowest=[...packs].sort((a,b)=>a.priceUSD-b.priceUSD)[0];
  if(!lowest)throw new Error('No packs supplied.');
  return {schemaVersion:2,status:'draft_not_launch_approved',currency:'USD',
    scope:'Conditional planning model, not measured production margin, willingness-to-pay evidence, provider selection or a go decision.',
    paddedStageUSDPerSourceMinute:rounded(paddedStageCost),budgetUSDPerSourceMinute:config.budgetUSDPerSourceMinute,
    renderingReferenceUSDPerSourceMinute:renderReferenceUSD===null?null:rounded(renderReferenceUSD),
    trialProcessingBudgetUSD:rounded(config.trial.budgetUSD??config.trial.sourceMinutes*config.budgetUSDPerSourceMinute),
    lowestPricePackMeetsTarget:lowest.base.meetsTarget,targetMargin:config.targetMargin,packs};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [configPath,output]=process.argv.slice(2);
  if(!configPath||!output||process.argv.length!==4)throw new Error('Usage: node costs/draft-pricing.ts CONFIG.json OUTPUT.json');
  const bytes=await readFile(configPath);
  const result={...calculateDraftPricing(JSON.parse(bytes.toString())),
    assumptionsPath:resolve(configPath),assumptionsSha256:createHash('sha256').update(bytes).digest('hex')};
  await publishTranscript(output,result);
  console.log(JSON.stringify(result));
}
