import {expect,it} from 'vitest';
import {assertCorpusCoverage,runConfigSchema} from './run.ts';
it('requires exactly the permitted full corpus and unique known overrides before processing',()=>{
  expect(()=>assertCorpusCoverage(['A','B'],['B','A'],['A','B'],['A'])).not.toThrow();
  for(const lists of [
    [['A','B'],['A'],['A','B'],[]],
    [['A','B'],['A','B'],['A','A'],[]],
    [['A','B'],['A','B'],['A','B'],['C']],
    [['A','B'],['A','B'],['A','B'],['A','A']],
    [[],[],[],[]],
  ]) expect(()=>assertCorpusCoverage(lists[0]!,lists[1]!,lists[2]!,lists[3]!)).toThrow();
  expect(()=>runConfigSchema.parse({schemaVersion:1,transcriptIndexPath:'t',analysisIndexPath:'a',approvedSelectionOverrides:[],skipPermission:true})).toThrow();
});
