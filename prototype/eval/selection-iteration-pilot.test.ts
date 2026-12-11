import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {validatePilotApproval,pilotIndexPaths} from './selection-iteration-pilot.ts';
const sha='a'.repeat(64);
const approval={approved:true,approvedBy:'owner',approvedAt:'2026-11-23T00:00:00Z',manifestSha256:sha,
  provider:'groq',maxCalls:32,ceilingNanodollars:750_000_000};
it('requires explicit approval bound to the exact reviewed manifest and ceiling',()=>{
  expect(validatePilotApproval(approval,sha)).toEqual(approval);
  for(const patch of [{approved:false},{manifestSha256:'b'.repeat(64)},{maxCalls:33},{ceilingNanodollars:800_000_000},{provider:'openrouter'}])
    expect(()=>validatePilotApproval({...approval,...patch},sha)).toThrow();
});
it('cannot infer authority from a prepared manifest or an empty approval object',()=>{
  expect(()=>validatePilotApproval({},sha)).toThrow();
  expect(()=>validatePilotApproval({approvalRequired:true},sha)).toThrow();
});
it('uses the approved run-config index binding rather than a copied historical filename',()=>{
  const config=JSON.parse(readFileSync(new URL('../run-config.json',import.meta.url),'utf8'));
  const paths=pilotIndexPaths(config);
  const transcript=readFileSync(paths.transcriptIndex);
  const analysis=JSON.parse(readFileSync(paths.analysisIndex,'utf8'));
  expect(analysis.transcriptIndexSha256).toBe(createHash('sha256').update(transcript).digest('hex'));
  expect(paths.transcriptIndex).toContain('corpus-c5ca501c');
});
it('loads only index paths and never applies owner selection overrides',()=>{
  const value={schemaVersion:1,transcriptIndexPath:'outputs/transcripts/accepted.json',
    analysisIndexPath:'outputs/transcripts/analysis.json',approvedSelectionOverrides:[{path:'never-consumed'}]};
  expect(pilotIndexPaths(value,'/tmp/prototype')).toEqual({transcriptIndex:resolve('/tmp/prototype',value.transcriptIndexPath),
    analysisIndex:resolve('/tmp/prototype',value.analysisIndexPath)});
  for(const path of ['/tmp/outside.json','../outside.json','outputs/transcripts/../../../outside.json','outputs/transcripts/index.txt'])
    expect(()=>pilotIndexPaths({...value,transcriptIndexPath:path},'/tmp/prototype')).toThrow('indexes must');
});
