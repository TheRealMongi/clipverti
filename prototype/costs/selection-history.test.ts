import {describe,expect,it} from 'vitest';
import {groupSelectionHistory} from './selection-history.ts';

const record=(overrides:Record<string,unknown>={})=>({path:'/tmp/attempt-one.json',sha256:'a'.repeat(64),
  responseSha256:'b'.repeat(64),providerRequestId:'chatcmpl-one',requestSha256:'c'.repeat(64),
  inputId:'LOCAL-08',provider:'groq',acceptedChain:true,httpStatus:200,elapsedSeconds:1,
  promptTokens:100,completionTokens:20,reportedBilledUSD:null,requestMetadataSha256:'d'.repeat(64),...overrides});

describe('historical response evidence accounting',()=>{
  it('counts copied provider responses once and keeps accepted attribution',()=>{
    const groups=groupSelectionHistory([record({path:'/tmp/historical.json',acceptedChain:false}),record()]);
    expect(groups).toHaveLength(1);expect(groups[0]!.aliases).toHaveLength(2);
    expect(groups[0]).toMatchObject({acceptedChain:true,canonicalPath:'/tmp/attempt-one.json',promptTokens:100});
  });
  it('deduplicates a provider ID even when transport wrapper metadata differs',()=>{
    const groups=groupSelectionHistory([record(),record({path:'/tmp/alias.json',sha256:'e'.repeat(64),elapsedSeconds:2})]);
    expect(groups).toHaveLength(1);
  });
  it('does not merge different provider requests merely because their bodies match',()=>{
    expect(groupSelectionHistory([record(),record({path:'/tmp/two.json',providerRequestId:'chatcmpl-two'})])).toHaveLength(2);
  });
  it('collapses byte-identical identifier-less evidence while preserving unknown usage',()=>{
    const noId={providerRequestId:null,httpStatus:400,promptTokens:null,completionTokens:null};
    const groups=groupSelectionHistory([record(noId),record({...noId,path:'/tmp/copied-error.json'})]);
    expect(groups).toHaveLength(1);expect(groups[0]!.promptTokens).toBeNull();
    expect(groups[0]!.reportedBilledUSD).toBeNull();
  });
  it('keeps distinct identifier-less observations even with matching response text',()=>{
    const noId={providerRequestId:null,httpStatus:429,promptTokens:null,completionTokens:null};
    expect(groupSelectionHistory([record(noId),record({...noId,path:'/tmp/another-error.json',sha256:'e'.repeat(64)})])).toHaveLength(2);
  });
  it('rejects contradictory payloads or provider names under the same response ID',()=>{
    for(const override of [{responseSha256:'f'.repeat(64)},{provider:'openrouter'},{promptTokens:101}]) {
      expect(()=>groupSelectionHistory([record(),record({path:'/tmp/conflict.json',...override})])).toThrow();
    }
  });
  it('retains explicit zero cost instead of treating it as missing',()=>{
    const groups=groupSelectionHistory([record({provider:'openrouter',reportedBilledUSD:0})]);
    expect(groups[0]!.reportedBilledUSD).toBe(0);
  });
});
