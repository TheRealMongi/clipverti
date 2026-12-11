import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {publishTranscript} from '../stages/transcript-corpus.ts';
import {inspectSelectionResponse} from './selection-usage.ts';

const count=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const tariffSchema=z.object({schemaVersion:z.literal(1),provider:z.literal('groq'),
  model:z.literal('openai/gpt-oss-120b'),inputNanodollarsPerToken:count,
  outputNanodollarsPerToken:count,contextWindowTokens:count.positive(),maximumOutputTokens:count.positive()}).passthrough();
type Tariff=z.infer<typeof tariffSchema>;
const attemptSchema=z.object({provider:z.enum(['groq','openrouter']),model:z.string(),
  promptTokens:count.nullable(),completionTokens:count.nullable(),
  reportedBilledUSD:z.number().finite().nonnegative().nullable()}).passthrough();
function usd(nano:bigint) {
  const value=nano.toString().padStart(10,'0');return value.slice(0,-9)+'.'+value.slice(-9);
}

export function verifiedOutputCap(requestValue:unknown,responseValue:unknown,tariffValue:unknown) {
  const tariff=tariffSchema.parse(tariffValue);
  const request=z.object({body:z.record(z.string(),z.unknown())}).passthrough().parse(requestValue);
  const response=inspectSelectionResponse(responseValue);
  if(createHash('sha256').update(JSON.stringify(request.body)).digest('hex')!==response.requestSha256)
    throw new Error('Saved request body does not match the response request checksum.');
  return z.object({model:z.literal(tariff.model),
    max_completion_tokens:count.positive().max(tariff.maximumOutputTokens).optional()}).passthrough()
    .parse(request.body).max_completion_tokens;
}

/** Exact current-tariff valuation; missing actual bills are never changed into observed charges. */
export function priceSelectionReference(attemptValue:unknown,tariffValue:unknown,requestedOutputCap?:number) {
  const attempt=attemptSchema.parse(attemptValue),tariff=tariffSchema.parse(tariffValue);
  if(attempt.provider==='openrouter') {
    if(!attempt.model.endsWith(':free')||attempt.reportedBilledUSD!==0)throw new Error('Free fallback has no explicit zero-cost evidence.');
    return {knownNanodollars:0n,reserveNanodollars:0n,basis:'Explicit saved zero-cost free response'};
  }
  if(attempt.model!==tariff.model)throw new Error('No reference tariff for this model.');
  const maxOutput=requestedOutputCap===undefined?tariff.maximumOutputTokens:count.positive().max(tariff.maximumOutputTokens).parse(requestedOutputCap);
  const known=(BigInt(attempt.promptTokens??0)*BigInt(tariff.inputNanodollarsPerToken))
    +(BigInt(attempt.completionTokens??0)*BigInt(tariff.outputNanodollarsPerToken));
  const reserve=(attempt.promptTokens===null?BigInt(tariff.contextWindowTokens)*BigInt(tariff.inputNanodollarsPerToken):0n)
    +(attempt.completionTokens===null?BigInt(maxOutput)*BigInt(tariff.outputNanodollarsPerToken):0n);
  return {knownNanodollars:known,reserveNanodollars:reserve,
    basis:reserve>0n?'Known usage at public uncached tariff plus model-capacity reserve for missing usage':'Known usage at public uncached tariff; account discounts not assumed'};
}

export async function buildSelectionReferenceCosts(summaryPath:string,tariffPath:string) {
  const summary=z.object({evidencePath:z.string(),evidenceSha256:hash}).passthrough()
    .parse(JSON.parse(await readFile(summaryPath,'utf8')));
  const bytes=await readFile(summary.evidencePath);
  if(createHash('sha256').update(bytes).digest('hex')!==summary.evidenceSha256)throw new Error('Selection usage evidence changed.');
  const audit=z.object({sources:z.array(z.object({inputId:z.string(),attempts:z.array(attemptSchema.extend({
    path:z.string(),sha256:hash})).min(1)}).passthrough()).min(1)}).passthrough().parse(JSON.parse(bytes.toString()));
  const tariffBytes=await readFile(tariffPath),tariff:Tariff=tariffSchema.parse(JSON.parse(tariffBytes.toString()));
  let totalKnown=0n,totalReserve=0n;
  const sources=[];
  for(const source of audit.sources) {
    let known=0n,reserve=0n;
    const attempts=[];
    for(const attempt of source.attempts) {
      const raw=await readFile(attempt.path);
      if(createHash('sha256').update(raw).digest('hex')!==attempt.sha256)throw new Error('Referenced selection attempt changed.');
      let cap:number|undefined;
      if(attempt.provider==='groq'&&(attempt.promptTokens===null||attempt.completionTokens===null)) {
        const requestBytes=await readFile(join(dirname(attempt.path),'request.json'));
        cap=verifiedOutputCap(JSON.parse(requestBytes.toString()),JSON.parse(raw.toString()),tariff);
      }
      const priced=priceSelectionReference(attempt,tariff,cap);
      known+=priced.knownNanodollars;reserve+=priced.reserveNanodollars;
      attempts.push({path:attempt.path,sha256:attempt.sha256,provider:attempt.provider,model:attempt.model,
        reportedBilledUSD:attempt.reportedBilledUSD,knownUsageReferenceUSD:usd(priced.knownNanodollars),
        missingUsageReserveUSD:usd(priced.reserveNanodollars),requestedOutputCap:cap??null,basis:priced.basis});
    }
    totalKnown+=known;totalReserve+=reserve;
    sources.push({inputId:source.inputId,knownUsageReferenceUSD:usd(known),missingUsageReserveUSD:usd(reserve),
      referenceWithReserveUSD:usd(known+reserve),attempts});
  }
  return {schemaVersion:1,stage:'selection_reference_costs',
    scope:'Current public-tariff valuation of accepted-chain usage, not an observed historical bill or future spending guarantee. Missing-use reserve uses provider context capacity and saved output cap. Free fallback requires explicit zero-cost evidence. No inference calls.',
    evidencePath:summary.evidencePath,evidenceSha256:summary.evidenceSha256,tariffPath:resolve(tariffPath),
    tariffSha256:createHash('sha256').update(tariffBytes).digest('hex'),
    knownUsageReferenceUSD:usd(totalKnown),missingUsageReserveUSD:usd(totalReserve),
    referenceWithReserveUSD:usd(totalKnown+totalReserve),sources};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [summary,tariff,output]=process.argv.slice(2);
  if(!summary||!tariff||!output||process.argv.length!==5)throw new Error('Usage: node costs/selection-reference-costs.ts SUMMARY.json TARIFF.json OUTPUT.json');
  const report=await buildSelectionReferenceCosts(summary,tariff);
  await publishTranscript(output,report);
  console.log(JSON.stringify({path:resolve(output),sources:report.sources.length,
    knownReferenceUSD:report.knownUsageReferenceUSD,reserveUSD:report.missingUsageReserveUSD}));
}
