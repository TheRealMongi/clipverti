import {describe,expect,it} from 'vitest';
import {summarizeRenderObservations,verifyRenderReuse} from './render-history.ts';

const row=(override:Record<string,unknown>={})=>({inputId:'LOCAL-04',receiptSha256:'a'.repeat(64),
  outputSha256:'b'.repeat(64),kind:'encode',elapsedSeconds:10,cpuSeconds:20,
  reuseVerificationSeconds:0,indexReferenceCount:1,...override});
const original=()=>({identity:{adapterSha256:'a'.repeat(64),workerSha256:'c'.repeat(64),inputId:'LOCAL-04'},
  output:{sha256:'b'.repeat(64),frameScheduleSha256:'d'.repeat(64),metadata:{frameCount:1,videoDuration:1,fullDecode:true},
    layoutFrames:{crop:1,blurred_background:0},metrics:{elapsedSeconds:10,cpuSeconds:20,gpuSeconds:0,billedUSD:0}}});

describe('local render cost history',()=>{
  it('counts separate encodes even when their output video hashes match',()=>{
    const s=summarizeRenderObservations([row(),row({receiptSha256:'c'.repeat(64),elapsedSeconds:12})])[0]!;
    expect(s).toMatchObject({encodeObservations:2,uniqueEncodedMediaHashes:1,recordedEncodeSeconds:22,recordedEncodeCpuSeconds:40});
  });
  it('does not charge copied encoding metrics again for reuse',()=>{
    const s=summarizeRenderObservations([row(),row({receiptSha256:'c'.repeat(64),kind:'verified_reuse',reuseVerificationSeconds:2})])[0]!;
    expect(s).toMatchObject({encodeObservations:1,reuseObservations:1,recordedEncodeSeconds:10,recordedEncodeCpuSeconds:20,recordedReuseVerificationSeconds:2});
  });
  it('rejects duplicate receipt bytes',()=>{
    expect(()=>summarizeRenderObservations([row(),row()])).toThrow('counted twice');
  });
  it('validates direct reuse provenance while allowing a changed adapter',()=>{
    const origin=original(),reuse={...original(),identity:{...origin.identity,adapterSha256:'e'.repeat(64)},
      reuseSource:{receiptPath:'/tmp/origin.json',receiptSha256:'f'.repeat(64),adapterSha256:'a'.repeat(64),verificationSeconds:2}};
    expect(verifyRenderReuse(reuse,origin,'f'.repeat(64))).toBe(2);
    expect(()=>verifyRenderReuse(reuse,origin,'0'.repeat(64))).toThrow('checksum');
  });
  it('rejects changed encoding payload or nested reuse as an origin',()=>{
    const origin=original(),reuse={...original(),reuseSource:{receiptPath:'/tmp/origin.json',receiptSha256:'f'.repeat(64),adapterSha256:'a'.repeat(64),verificationSeconds:2}};
    expect(()=>verifyRenderReuse({...reuse,output:{...reuse.output,metrics:{...reuse.output.metrics,cpuSeconds:99}}},origin,'f'.repeat(64))).toThrow('output');
    expect(()=>verifyRenderReuse(reuse,reuse,'f'.repeat(64))).toThrow('original encode');
  });
});
