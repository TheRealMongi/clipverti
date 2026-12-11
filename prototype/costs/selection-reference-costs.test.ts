import {describe,expect,it} from 'vitest';
import {createHash} from 'node:crypto';
import {priceSelectionReference,verifiedOutputCap} from './selection-reference-costs.ts';

const tariff={schemaVersion:1,provider:'groq',model:'openai/gpt-oss-120b',
  inputNanodollarsPerToken:150,outputNanodollarsPerToken:600,contextWindowTokens:131072,maximumOutputTokens:65536};
const attempt={provider:'groq',model:'openai/gpt-oss-120b',promptTokens:1000,completionTokens:500,reportedBilledUSD:null};

describe('reference selection costs, distinct from observed bills',()=>{
  it('binds the output reserve cap to the request actually answered',()=>{
    const body={messages:[],max_completion_tokens:2048,model:tariff.model};
    const text='{}';
    const sha=(value:string)=>createHash('sha256').update(value).digest('hex');
    const response={status:400,text,responseSha256:sha(text),requestSha256:sha(JSON.stringify(body))};
    expect(verifiedOutputCap({body},response,tariff)).toBe(2048);
    expect(()=>verifiedOutputCap({body:{...body,max_completion_tokens:1}},response,tariff)).toThrow('checksum');
  });
  it('prices measured tokens with exact integer nanodollars',()=>{
    expect(priceSelectionReference(attempt,tariff)).toMatchObject({knownNanodollars:450000n,reserveNanodollars:0n});
    expect(attempt.reportedBilledUSD).toBeNull();
  });
  it('reserves capacity for missing usage using the saved completion cap',()=>{
    expect(priceSelectionReference({...attempt,promptTokens:null,completionTokens:null},tariff,2048))
      .toMatchObject({knownNanodollars:0n,reserveNanodollars:20889600n});
  });
  it('does not reserve already-measured input tokens again',()=>{
    expect(priceSelectionReference({...attempt,completionTokens:null},tariff,2048))
      .toMatchObject({knownNanodollars:150000n,reserveNanodollars:1228800n});
  });
  it('requires explicit zero-cost evidence for free fallback',()=>{
    const free={...attempt,provider:'openrouter',model:'example/model:free',reportedBilledUSD:0};
    expect(priceSelectionReference(free,tariff)).toMatchObject({knownNanodollars:0n,reserveNanodollars:0n});
    expect(()=>priceSelectionReference({...free,reportedBilledUSD:null},tariff)).toThrow('zero-cost');
  });
  it('rejects unknown models and completion caps beyond provider limits',()=>{
    expect(()=>priceSelectionReference({...attempt,model:'another-model'},tariff)).toThrow('tariff');
    expect(()=>priceSelectionReference(attempt,tariff,1000000)).toThrow();
  });
});
