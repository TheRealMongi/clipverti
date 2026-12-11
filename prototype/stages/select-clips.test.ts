import { mkdtemp, readFile, rm, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { buildMessages, importSelectionResponse, selectClips, type Transport } from './select-clips.ts';
import { validateCandidates } from './selection-schema.ts';
import { transcriptSchema } from './transcript-schema.ts';
import { analysisResultSchema } from './analysis-schema.ts';
import { completeWordWindowEnd, completeWordWindowStart, planWindows, rankingMessages, selectSections, deduplicateCandidates } from './selection-sections.ts';
import { nextAllowedAt, reserveSelectionRequest, reserveFreeRequest,verifyUnknownOutcomeRetry } from './selection-rate.ts';
import {prepareRejectedSelectionRetry} from './selection-recovery.ts';

const folders: string[] = [];
afterEach(async () => {for (const folder of folders.splice(0)) await rm(folder, {recursive: true, force: true});});
const digest = (text: string) => createHash('sha256').update(text).digest('hex');
const clips = () => Array.from({length: 5}, (_, i) => ({start: i * 60, end: i * 60 + 30, hookLine: `Moment ${i + 1}`, rank: i + 1}));
const response = (value: unknown = {clips: clips()}, finish = 'stop') => ({status: 200, text: JSON.stringify({
  id: 'test-request', model: 'openai/gpt-oss-120b', choices: [{finish_reason: finish, message: {content: typeof value === 'string' ? value : JSON.stringify(value)}}],
  usage: {prompt_tokens: 100, completion_tokens: 20, total_tokens: 120},
})});
it('adopts an explicit successful retry without overwriting the rejection or submitting again', async () => {
  const f = await fixture();
  const prepared = await selectClips({...f.options, dryRun: true});
  if (prepared.status !== 'prepared') throw Error('Expected preparation');
  await expect(selectClips({...f.options, disableFallback: true, transport: async () => ({status: 429,
    text: JSON.stringify({error: {code: 'rate_limit_exceeded'}})})})).rejects.toThrow('HTTP 429');
  const originalPath = join(prepared.folder, 'attempt-1-response.json');
  const original = await readFile(originalPath, 'utf8');
  const rejected = JSON.parse(original);
  // Custom transports do not reserve real account tokens; register this fixture's evidence.
  await reserveSelectionRequest(rejected.requestSha256, 2660, originalPath, f.options.rateFolder, rejected.receivedAt);
  const headers = join(f.folder, 'headers.txt');
  await writeFile(headers, `HTTP/2 429\r\ndate: ${new Date(rejected.receivedAt).toUTCString()}\r\nretry-after: 0\r\n`);
  const retry = await prepareRejectedSelectionRetry(prepared.folder, 1, headers,
    {...f.options, now: rejected.receivedAt + 100_000});
  if (retry.status !== 'awaiting_external_response') throw Error('Expected retry export');
  const raw = join(f.folder, 'accepted.json');await writeFile(raw, response().text);
  await importSelectionResponse(retry.folder, 1, raw, 200, .5);
  const done = await selectClips({...f.options, exportRequest: true, disableFallback: true});
  expect(done.status).toBe('complete');
  expect(await readFile(originalPath, 'utf8')).toBe(original);
  if (done.status !== 'complete') throw Error('Expected cached success');
  const saved = JSON.parse(await readFile(done.path, 'utf8'));
  expect(saved.attempts[0].path).toContain('recovered-');
  expect(await selectClips({...f.options, exportRequest: true, disableFallback: true})).toEqual(done);
});
async function fixture() {
  const folder = await mkdtemp(join(tmpdir(), 'clipverti-selection-')); folders.push(folder);
  const transcript = transcriptSchema.parse({schemaVersion: 1, stage: 'transcription', jobId: 'test', inputId: 'TEST',
    inputSha256: 'a'.repeat(64), sourceSha256: 'b'.repeat(64), durationSeconds: 1800, language: 'en',
    config: {provider: 'deepgram', model: 'nova-3', diarizationModel: 'nova-3', modelVersions: {nova: '3'},
      adapterVersion: 1, requestId: '00000000-0000-4000-8000-000000000000', rawResponseSha256: 'd'.repeat(64)},
    segments: [{start: 0, end: 1800, text: 'Start. Middle. End.', words: [
      {text: 'Start.', start: 0, end: 1, speaker: 'SPEAKER_00', alignment: 'aligned'},
      {text: 'Middle.', start: 900, end: 901, speaker: 'SPEAKER_00', alignment: 'aligned'},
      {text: 'End.', start: 1799, end: 1800, speaker: 'SPEAKER_00', alignment: 'aligned'},
    ]}], speakerTurns: [{start: 0, end: 1800, speaker: 'SPEAKER_00'}], qualityStatus: 'complete', runtime: {test: '1'},
    metrics: {sourceMinutes: 30, elapsedSeconds: 1, extractSeconds: null, transcribeSeconds: null, alignSeconds: null,
      diarizeSeconds: null, gpuSeconds: null, wordCount: 3, unalignedWordCount: 0, unassignedSpeakerCount: 0}});
  const transcriptPath = join(folder, 'transcript.json'); const transcriptText = JSON.stringify(transcript);
  await writeFile(transcriptPath, transcriptText);
  const analysis = analysisResultSchema.parse({schemaVersion: 1, stage: 'analysis', jobId: 'test', inputId: 'TEST',
    inputSha256: 'c'.repeat(64), sourceSha256: transcript.sourceSha256, transcriptSha256: digest(transcriptText), durationSeconds: 1800,
    config: {workerVersion: 4, chunkSeconds: 60, modelPath: 'model', modelSha256: 'd'.repeat(64), workerSha256: 'e'.repeat(64),
      ffmpegVersion: 'test', opencvVersion: '4.13.0', numpyVersion: '2.2.6', maxDimension: 640, faceSampleFps: 2,
      shotThreshold: 10, silenceNoiseDb: -35, silenceMinSeconds: .35, faceScoreThreshold: .8, faceNmsThreshold: .3, maxFaces: 20, threads: 2},
    media: {width: 640, height: 360, sampleWidth: 640, sampleHeight: 360, audioPresent: true, sourceOriginSeconds: 0, videoEndSeconds: 1800},
    shots: [{start: 0, end: 900, cutScore: null}, {start: 900, end: 1800, cutScore: 20}], silences: [{start: 100, end: 101}],
    faceSamples: Array.from({length: 3600}, (_, i) => ({time: i / 2, faces: [], truncated: false})),
    metrics: {elapsedSeconds: 2, mediaPassSeconds: 1, faceInferenceSeconds: .5, cpuSeconds: 1, gpuSeconds: 0,
      billedUSD: null, sampleCount: 3600, samplesWithFaces: 0}, runtime: {test: '1'}});
  const analysisPath = join(folder, 'analysis.json'); await writeFile(analysisPath, JSON.stringify(analysis));
  return {folder, transcript, analysis, options: {transcriptPath, analysisPath, outputDir: folder, count: 5,
    rateFolder: join(folder, 'rate'), tokenCounter: async (bodies: unknown[]) => bodies.map(() => 100)}};
}
it('replays one expressly approved unknown outcome into separate evidence without overwriting it',async()=>{
  const f=await fixture();let calls=0;
  const failure:Transport=async()=>{calls++;throw new TypeError('fetch failed',{cause:{code:'UND_ERR_SOCKET'}});};
  await expect(selectClips({...f.options,transport:failure})).rejects.toThrow('did not yield');
  const old=await selectClips({...f.options,dryRun:true});if(old.status!=='prepared')throw Error('Expected preparation');
  const intentPath=join(old.folder,'attempt-1-intent.json'),originalResponsePath=join(old.folder,'attempt-1-response.json');
  const intentBytes=await readFile(intentPath,'utf8'),intent=JSON.parse(intentBytes);
  const approvalPath=join(f.folder,'owner-replay.json');
  const approval={schemaVersion:1,stage:'authorised_unknown_outcome_replay',approved:true,approvedBy:'owner',
    approvedAt:'2026-11-23T00:00:00Z',requestSha256:intent.requestSha256,originalIntentPath:intentPath,
    originalIntentSha256:digest(intentBytes),originalResponsePath,originalManifestSha256:'a'.repeat(64),
    maxReplays:1,cumulativeMaxCalls:32,cumulativeCeilingNanodollars:750_000_000};
  const approvalBytes=JSON.stringify(approval);await writeFile(approvalPath,approvalBytes);
  const proof={requestSha256:intent.requestSha256,intentPath,intentSha256:digest(intentBytes),originalResponsePath,
    approvalPath,approvalSha256:digest(approvalBytes)};
  await expect(verifyUnknownOutcomeRetry(proof,proof.requestSha256,originalResponsePath)).rejects.toThrow('overwrite');
  await expect(verifyUnknownOutcomeRetry({...proof,approvalSha256:'0'.repeat(64)},proof.requestSha256,join(f.folder,'new.json'))).rejects.toThrow('checksum');
  const now=Date.now(),separatePath=join(f.folder,'separate-rate-response.json');
  await reserveSelectionRequest(proof.requestSha256,2660,originalResponsePath,f.options.rateFolder,now-120_000);
  expect((await reserveSelectionRequest(proof.requestSha256,2660,separatePath,f.options.rateFolder,now,false,undefined,proof)).ready).toBe(true);
  await expect(reserveSelectionRequest(proof.requestSha256,2660,join(f.folder,'another.json'),f.options.rateFolder,now+1000,false,undefined,proof)).rejects.toThrow('replay rate reservation');
  const replayOptions={...f.options,unknownOutcomeRetry:proof,disableFallback:true,transport:async()=>{calls++;return response();}};
  const done=await selectClips(replayOptions);expect(done.status).toBe('complete');
  if(done.status!=='complete')throw Error('Expected recovered selection');
  expect(JSON.parse(await readFile(done.path,'utf8')).attempts[0].path).toContain('owner-replay-');
  expect(await readFile(intentPath,'utf8')).toBe(intentBytes);
  await expect(readFile(originalResponsePath)).rejects.toThrow();
  expect((await selectClips(replayOptions)).status).toBe('complete');expect(calls).toBe(2);
  expect(JSON.parse(await readFile(join(old.folder,'attempt-1-transport-error.json'),'utf8')).causeCode).toBe('UND_ERR_SOCKET');
});
it('checks pilot authority before submission and does not charge cached results again',async()=>{
  const f=await fixture();let calls=0,reservations=0;
  const transport:Transport=async()=>{calls++;return response();};
  await expect(selectClips({...f.options,transport,beforeSubmit:async()=>{throw Error('Pilot limit exhausted');}})).rejects.toThrow('Pilot limit exhausted');
  expect(calls).toBe(0);
  const prepared=await selectClips({...f.options,dryRun:true});
  if(prepared.status!=='prepared')throw Error('Expected preparation');
  expect((await readdir(prepared.folder)).some(name=>name.endsWith('-intent.json'))).toBe(false);
  const options={...f.options,transport,beforeSubmit:async()=>{reservations++;}};
  expect((await selectClips(options)).status).toBe('complete');
  expect((await selectClips(options)).status).toBe('complete');
  expect(calls).toBe(1);expect(reservations).toBe(1);
});
it('repairs one provider JSON-generation error while preserving the rejection and unknown usage',async()=>{
  const f=await fixture();let calls=0;
  const failure={status:400,text:JSON.stringify({error:{code:'json_validate_failed',type:'invalid_request_error',failed_generation:'Never use this as candidates'}})};
  const done=await selectClips({...f.options,transport:async body=>{
    calls++;
    if(calls===1)return failure;
    expect(body.model).toBe('openai/gpt-oss-120b');
    expect(JSON.stringify(body)).toContain('The previous response was invalid.');
    expect(JSON.stringify(body)).not.toContain('Never use this as candidates');
    return response();
  }});
  expect(calls).toBe(2);if(done.status!=='complete')throw Error('Expected repaired result');
  const result=JSON.parse(await readFile(done.path,'utf8'));
  expect(result.attempts).toHaveLength(2);expect(result.attempts[0].usage).toBeNull();
  expect(result.metrics).toMatchObject({promptTokens:null,completionTokens:null,billedUSD:null});
  expect(JSON.parse(await readFile(result.attempts[0].path,'utf8'))).toMatchObject(failure);
  expect(await selectClips({...f.options,transport:async()=>{throw Error('Unexpected resubmission');}})).toEqual(done);
});
it('does not repair generic HTTP 400 errors or use fallback after a failed JSON correction',async()=>{
  const failure={status:400,text:JSON.stringify({error:{code:'json_validate_failed',type:'invalid_request_error'}})};
  for(const outcome of ['generic','json_twice','malformed_correction','unknown_correction'] as const){
    const f=await fixture();let calls=0,fallbackCalls=0;
    await expect(selectClips({...f.options,fallbackTransport:async()=>{fallbackCalls++;return response();},transport:async()=>{
      calls++;
      if(outcome==='generic')return {status:400,text:JSON.stringify({error:{code:'invalid_request',type:'invalid_request_error'}})};
      if(calls===1||outcome==='json_twice')return failure;
      if(outcome==='unknown_correction')throw Error('No known outcome');
      return response('{invalid');
    }})).rejects.toThrow();
    expect(calls).toBe(outcome==='generic'?1:2);expect(fallbackCalls).toBe(0);
  }
});
it('validates count, duration, source bounds, hooks, ranks, duplicate ranges and extra fields', () => {
  expect(validateCandidates({clips: clips()}, 1800, 5).clips).toHaveLength(5);
  for (const patch of [{start: -1}, {end: 19}, {end: 91}, {end: 1801}, {hookLine: ' '}, {rank: 2}, {extra: true}]) {
    const changed = clips(); changed[0] = {...changed[0]!, ...patch};
    expect(() => validateCandidates({clips: changed}, 1800, 5)).toThrow();
  }
  const duplicate = clips(); duplicate[1] = {...duplicate[0]!, rank: 2};
  expect(() => validateCandidates({clips: duplicate}, 1800, 5)).toThrow();
  expect(() => validateCandidates({clips: clips()}, 1800, 6)).toThrow();
});
it('sends the whole transcript and compact shot, silence and face signals', async () => {
  const f = await fixture(); const messages = buildMessages(f.transcript, f.analysis, 5);
  const data = JSON.parse(messages[1]!.content);
  expect(data.transcriptRows.map((r: unknown[]) => r[3])).toEqual(['Start.', 'Middle.', 'End.']);
  expect(data.shotStarts).toEqual([0, 900]); expect(data.silences).toEqual([[100, 101]]);
  expect(data.faceBins).toHaveLength(180);
});
it('retries exactly once for malformed content, then reuses both saved responses without another charge', async () => {
  const f = await fixture(); let calls = 0;
  const transport: Transport = async () => ++calls === 1 ? response('{bad') : response();
  const first = await selectClips({...f.options, transport}); expect(calls).toBe(2); expect(first.status).toBe('complete');
  if (first.status !== 'complete') throw new Error('Expected completed selection');
  const result = JSON.parse(await readFile(first.path!, 'utf8'));
  expect(result.attempts).toHaveLength(2); expect(result.metrics.promptTokens).toBe(200);
  expect(result.cutsStatus).toBe('proposed_requires_snapping'); expect(result.metrics.billedUSD).toBeNull();
  expect(await selectClips({...f.options, transport})).toEqual(first); expect(calls).toBe(2);
});
it('does not retry a third malformed or truncated completion', async () => {
  const f = await fixture(); let calls = 0;
  const transport: Transport = async () => {calls++; return response({clips: clips()}, 'length');};
  await expect(selectClips({...f.options, transport})).rejects.toThrow('twice'); expect(calls).toBe(2);
  await expect(selectClips({...f.options, transport})).rejects.toThrow('twice'); expect(calls).toBe(2);
});
it('does not automatically resubmit after an unknown network outcome', async () => {
  const f = await fixture(); let calls = 0;
  const transport: Transport = async () => {calls++; throw new Error('network');};
  await expect(selectClips({...f.options, transport})).rejects.toThrow('No automatic retry');
  await expect(selectClips({...f.options, transport})).rejects.toThrow('billing/outcome is unknown'); expect(calls).toBe(1);
});
it('retains a provider error without an automatic paid retry', async () => {
  const f = await fixture(); let calls = 0;
  const transport: Transport = async () => {calls++; return {status: 429, text: 'rate limit'};};
  await expect(selectClips({...f.options, transport})).rejects.toThrow('HTTP 429');
  await expect(selectClips({...f.options, transport})).rejects.toThrow('HTTP 429'); expect(calls).toBe(1);
});
it('rejects changed analysis/transcript identity before any submission', async () => {
  const f = await fixture(); await writeFile(f.options.analysisPath, JSON.stringify({...f.analysis, transcriptSha256: 'f'.repeat(64)}));
  let calls = 0; await expect(selectClips({...f.options, transport: async () => {calls++; return response();}})).rejects.toThrow('different transcript');
  expect(calls).toBe(0);
});
it('supports an explicit external submission and immutable response import without resubmitting', async () => {
  const f = await fixture(); const pending = await selectClips({...f.options, exportRequest: true});
  expect(pending.status).toBe('awaiting_external_response');
  if (pending.status !== 'awaiting_external_response') throw new Error('Expected external request');
  await expect(selectClips({...f.options, exportRequest: true})).rejects.toThrow('billing/outcome is unknown');
  const raw = join(f.folder, 'raw.json'); await writeFile(raw, response().text);
  await importSelectionResponse(pending.folder!, pending.attempt!, raw, 200, 1);
  let calls = 0; const done = await selectClips({...f.options, transport: async () => {calls++; return response();}});
  expect(done.status).toBe('complete'); expect(calls).toBe(0);
  await writeFile(raw, 'changed');
  await expect(importSelectionResponse(pending.folder!, pending.attempt!, raw, 200, 1)).rejects.toThrow();
});
it('rejects concurrent submissions and corrupted saved provider evidence', async () => {
  const f = await fixture(); let release!: () => void;
  const gate = new Promise<void>(resolve => {release = resolve;});
  let started!: () => void; const ready = new Promise<void>(resolve => {started = resolve;});
  const running = selectClips({...f.options, transport: async () => {started(); await gate; return response();}});
  await ready;
  await expect(selectClips({...f.options, transport: async () => response()})).rejects.toThrow('locked');
  release(); const done = await running;
  if (done.status !== 'complete') throw new Error('Expected completed selection');
  const responsePath = join(done.path!.replace(/\/result.json$/, ''), 'attempt-1-response.json');
  const saved = JSON.parse(await readFile(responsePath, 'utf8')); saved.text = '{}'; await writeFile(responsePath, JSON.stringify(saved));
  await expect(selectClips({...f.options, transport: async () => response()})).rejects.toThrow('checksum differs');
  expect((await readdir(f.folder)).some(p => p.endsWith('.lock'))).toBe(false);
});

it('adapts section size without losing full coverage or a 90-second moment crossing a boundary', async () => {
  const f = await fixture();
  const windows = await planWindows(f.transcript, f.analysis, async bodies => bodies.map(body => {
    const data = JSON.parse((body as {messages: {content: string}[]}).messages[1]!.content);
    return (data.window.end - data.window.start) * 20;
  }));
  expect(windows[0]!.start).toBe(0); expect(windows.at(-1)!.end).toBe(1800);
  expect(windows.every(w => w.end - w.start <= 240)).toBe(true);
  for (let i = 1; i < windows.length; i++) expect(windows[i - 1]!.end - windows[i]!.start).toBe(90);
  for (let start = 0; start <= 1710; start++) expect(windows.some(w => w.start <= start && w.end >= start + 90)).toBe(true);
  const text = windows.flatMap(window => JSON.parse(buildMessages(f.transcript, f.analysis, 3, window)[1]!.content).transcriptRows.map((r: unknown[]) => r[3]));
  for (const word of ['Start.', 'Middle.', 'End.']) expect(text).toContain(word);
});
it('deduplicates overlapping section proposals and supplies grounded ranking context', async () => {
  const f = await fixture();
  const pool = deduplicateCandidates([...clips(), {...clips()[0]!, start: 1, end: 31, rank: 3}]);
  expect(pool).toHaveLength(5);
  const data = JSON.parse(rankingMessages(f.transcript, f.analysis, pool, 5)[1]!.content);
  expect(data.candidates[0].excerpt).toContain('Start.');
});
it('isolates the context-v2 prompt without dropping timed source words', async () => {
  const f = await fixture();
  const baseline = buildMessages(f.transcript, f.analysis, 3, {start: 0, end: 300});
  const revised = buildMessages(f.transcript, f.analysis, 3, {start: 0, end: 300}, 'context-v2');
  expect(revised[1]).toEqual(baseline[1]);
  expect(revised[0]!.content).toContain('necessary setup, complete point or action, and payoff');
  expect(revised[0]!.content).toContain('a useful complete overview is eligible');
  expect(revised[0]!.content).toContain('one complete subpoint');
  expect(baseline[0]!.content).not.toContain('Context-v2');
  await planWindows(f.transcript, f.analysis, async bodies => bodies.map(body => {
    expect((body as {messages: {content: string}[]}).messages[0]!.content).toContain('Context-v2'); return 100;
  }), 'context-v2');
});
it('expands both development window boundaries through overlapping words while preserving baseline windows',async()=>{
  const f=await fixture(),base=f.transcript.segments[0]!.words[0]!;
  f.transcript.segments[0]!.words=[
    {...base,start:0,end:1,text:'Start.'},
    {...base,start:209.7,end:210.1,text:'overlapping'},
    {...base,start:209.9,end:210.3,text:'voices'},
    {...base,start:299.8,end:300.2,text:'cross'},
    {...base,start:300.1,end:300.4,text:'end'},
    {...base,start:1799,end:1800,text:'Finish.'},
  ];
  const counter=async(bodies:unknown[])=>bodies.map(()=>100);
  const baseline=await planWindows(f.transcript,f.analysis,counter);
  const revised=await planWindows(f.transcript,f.analysis,counter,'context-v2');
  expect(baseline.slice(0,2).map(({start,end})=>({start,end}))).toEqual([{start:0,end:300},{start:210,end:510}]);
  expect(revised[0]!.end).toBe(300.4);expect(revised[1]!.start).toBe(209.7);
  expect(completeWordWindowStart(f.transcript,210,510)).toBe(209.7);
  expect(revised.at(-1)!.end).toBe(1800);
  for(let i=1;i<revised.length;i++)expect(revised[i-1]!.end-revised[i]!.start).toBeGreaterThanOrEqual(90);
  for(const window of revised)for(const word of f.transcript.segments[0]!.words){
    if(word.start!<window.end&&word.end!>window.start){expect(word.start!).toBeGreaterThanOrEqual(window.start);expect(word.end!).toBeLessThanOrEqual(window.end);}
  }
});
it('recounts expanded context and shrinks nominal windows without dropping words',async()=>{
  const f=await fixture(),base=f.transcript.segments[0]!.words[0]!;
  f.transcript.segments[0]!.words=[{...base,start:299.9,end:300.2,text:'Intersecting.'},{...base,start:1799,end:1800,text:'End.'}];
  const revised=await planWindows(f.transcript,f.analysis,async bodies=>bodies.map(body=>{
    const data=JSON.parse((body as {messages:{content:string}[]}).messages[1]!.content);
    return (data.window.end-data.window.start)*16;
  }),'context-v2');
  expect(revised[0]!.end).toBe(240);expect(revised.every(w=>w.inputTokens<=4800)).toBe(true);
  expect(revised.some(w=>w.start<=299.9&&w.end>=300.2)).toBe(true);
  expect(()=>completeWordWindowStart(f.transcript,-1,300)).toThrow('Invalid context');
});
it('ranks full candidate speech in context-v2 while retaining the baseline excerpt format', async () => {
  const f = await fixture(); const long = 'A full explanation with its setup and payoff. '.repeat(30);
  const transcript = {...f.transcript, segments: [{...f.transcript.segments[0]!, words: [
    {...f.transcript.segments[0]!.words[0]!, start: 1, end: 2, text: long}]}]};
  const pool = [clips()[0]!];
  const baseline = JSON.parse(rankingMessages(transcript, f.analysis, pool, 1)[1]!.content);
  const revised = JSON.parse(rankingMessages(transcript, f.analysis, pool, 1, 'context-v2')[1]!.content);
  expect(baseline.candidates[0].excerpt).toContain(' […] ');
  expect(revised.candidates[0].excerpt).toBe(long);
});
it('processes a full source, ranks candidates across sections, aggregates usage and resumes without paid resubmission', async () => {
  const f = await fixture(); let calls = 0;
  const transport: Transport = async body => {
    calls++;
    const data = JSON.parse(body.messages[1]!.content);
    if (data.window) {
      const span = data.window.end - data.window.start;
      return response({clips: Array.from({length: 3}, (_, i) => ({start: data.window.start + i * (span - 20) / 3,
        end: data.window.start + i * (span - 20) / 3 + 20, hookLine: `Grounded ${data.window.start}-${i}`, rank: i + 1}))});
    }
    const count = Number(/best (\d+)/.exec(body.messages[0]!.content)![1]);
    return response({clips: [...data.candidates].sort((a, b) => b.start - a.start).slice(0, count)
      .map(({start, end, hookLine}, i) => ({start, end, hookLine, rank: i + 1}))});
  };
  const options = {...f.options, transport, counter: async (bodies: unknown[]) => bodies.map(() => 500)};
  const done = await selectSections(options); expect(done.status).toBe('complete');
  if (done.status !== 'complete') throw new Error('Expected completed selection');
  const saved = JSON.parse(await readFile(done.path, 'utf8'));
  expect(saved.clips).toHaveLength(10); expect(saved.clips[0].start).toBeGreaterThan(1500);
  expect(saved.children.some((c: {kind: string}) => c.kind.startsWith('ranking-'))).toBe(true);
  expect(saved.metrics.promptTokens).toBe(calls * 100);
  const previousCalls = calls; expect(await selectSections(options)).toEqual(done); expect(calls).toBe(previousCalls);
});
it('paces Groq per minute without inventing a daily reset, and separately paces free requests', () => {
  const now = 100_000_000;
  expect(nextAllowedAt([{time: now - 1000, tokens: 3000}], 6000, now)).toBe(now + 60_000);
  expect(nextAllowedAt([{time: now - 1000, tokens: 1000}], 6000, now)).toBe(now);
  expect(nextAllowedAt(Array.from({length: 30}, () => ({time: now - 1000, tokens: 1})), 1, now)).toBe(now + 60_000);
  expect(nextAllowedAt([{time: now - 100_000, tokens: 199_000}], 2000, now)).toBe(now);
  expect(() => nextAllowedAt([], 8001, now)).toThrow();
});
it('repairs candidates outside the section and rejects ranking candidates absent from the pool', async () => {
  const f = await fixture(); let calls = 0;
  const valid = [{start: 10, end: 30, hookLine: 'Within section', rank: 1}];
  const transport: Transport = async () => response({clips: ++calls === 1 ? [{...valid[0], end: 100.1}] : valid});
  const done = await selectClips({...f.options, count: 1, window: {start: 0, end: 100}, transport});
  expect(done.status).toBe('complete'); expect(calls).toBe(2);
  if (done.status !== 'complete') throw new Error('Expected repaired candidates');
  expect(JSON.parse(await readFile(done.path, 'utf8')).clips).toEqual(valid);
  const pool = [{start: 50, end: 80, hookLine: 'Only allowed candidate', rank: 1}]; calls = 0;
  await expect(selectClips({...f.options, count: 1, messages: [{role: 'user', content: 'Rank only this pool'}], pool,
    transport: async () => {calls++; return response({clips: valid});}})).rejects.toThrow('twice');
  expect(calls).toBe(2);
});
it('persists conservative rate reservations and only reduces them using matching saved usage', async () => {
  const f = await fixture(); const rateFolder = join(f.folder, 'rate'); const now = Date.now();
  const responsePath = join(f.folder, 'response.json'), hash = 'a'.repeat(64);
  expect((await reserveSelectionRequest(hash, 7000, responsePath, rateFolder, now)).ready).toBe(true);
  expect((await reserveSelectionRequest('b'.repeat(64), 6000, join(f.folder, 'other.json'), rateFolder, now)).ready).toBe(false);
  const text = response().text;
  await writeFile(responsePath, JSON.stringify({requestSha256: hash, text, responseSha256: digest(text), receivedAt: now}));
  expect((await reserveSelectionRequest('b'.repeat(64), 6000, join(f.folder, 'other.json'), rateFolder, now)).ready).toBe(true);
});

it('falls back on a saved Groq 429 and pins reuse to the free result without resubmission', async () => {
  const f = await fixture(); let primaryCalls = 0, freeCalls = 0;
  const primary: Transport = async () => {primaryCalls++; return {status: 429, text: 'rate limit'};};
  const free: Transport = async body => {
    freeCalls++;
    expect(body.model).toBe('nvidia/nemotron-3.5-super-vl:free');
    expect(body).toMatchObject({models: ['nvidia/nemotron-3.5-super-vl:free','nvidia/nemotron-3-super-120b-a12b:free'],reasoning:{enabled:false}});
    expect(body).toMatchObject({provider: {require_parameters: true, max_price: {prompt: 0, completion: 0}}});
    expect(body).not.toHaveProperty('reasoning_effort');
    const raw = JSON.parse(response().text); raw.model = 'test/free-model'; raw.provider = 'Test Provider';
    return {status: 200, text: JSON.stringify(raw)};
  };
  const options = {...f.options, transport: primary, fallbackTransport: free};
  const done = await selectClips(options);
  if (done.status !== 'complete') throw new Error('Expected completed fallback');
  const saved = JSON.parse(await readFile(done.path, 'utf8'));
  expect(saved.provider).toBe('openrouter'); expect(saved.model).toBe('test/free-model');
  expect(saved.requestedModel).toBe('nvidia/nemotron-3.5-super-vl:free');
  expect(await selectClips(options)).toEqual(done);
  expect(primaryCalls).toBe(1); expect(freeCalls).toBe(1);
});
it('falls back on a LOCAL Groq deferral without submitting a Groq request', async () => {
  const f = await fixture(); const now = Date.now();
  await reserveSelectionRequest('a'.repeat(64), 7800, join(f.folder, 'unknown-response.json'), f.options.rateFolder, now);
  let calls = 0;
  const done = await selectClips({...f.options, fallbackTransport: async () => {calls++; return response();}});
  expect(done.status).toBe('complete'); expect(calls).toBe(1);
  const names = await readdir(f.folder);
  const groqFolder = names.find(n=>n.startsWith('TEST-selection-') && n !== (done.status === 'complete' ? done.path.split('/').at(-2) : ''))!;
  const route = JSON.parse(await readFile(join(f.folder, groqFolder, 'fallback.json'), 'utf8'));
  expect(route.reason).toBe('local_groq_budget_deferral');
  expect(await readdir(join(f.folder, groqFolder))).not.toContain('attempt-1-intent.json');
});
it('preserves unknown primary outcomes and uses free fallback once without replaying Groq', async () => {
  const f = await fixture(); let groq = 0, free = 0;
  const options = {...f.options, transport: async () => {groq++; throw new Error('network');},
    fallbackTransport: async () => {free++; return response();}};
  const done = await selectClips(options); expect(done.status).toBe('complete');
  expect(await selectClips(options)).toEqual(done); expect(groq).toBe(1); expect(free).toBe(1);
});
it('never falls back for bad credentials or corrupt saved evidence', async () => {
  const f = await fixture(); let calls = 0;
  const options = {...f.options, transport: async () => ({status: 401, text: 'bad key'}),
    fallbackTransport: async () => {calls++; return response();}};
  await expect(selectClips(options)).rejects.toThrow('HTTP 401'); expect(calls).toBe(0);
});
it('does not loop across providers when OpenRouter is unavailable', async () => {
  const f = await fixture(); let calls = 0;
  const options = {...f.options, transport: async () => ({status: 503, text: 'down'}),
    fallbackTransport: async () => {calls++; return {status: 429, text: 'free limit'};}};
  await expect(selectClips(options)).rejects.toThrow('openrouter returned HTTP 429');
  await expect(selectClips(options)).rejects.toThrow('openrouter returned HTTP 429'); expect(calls).toBe(1);
});
it('accounts for free requests across models independently of Groq token usage', async () => {
  const f = await fixture(); const now = Date.now(), folder = join(f.folder, 'free-rate');
  for (let i=0;i<20;i++) expect((await reserveFreeRequest(digest(String(i)), join(f.folder, `free-${i}.json`), folder, now)).ready).toBe(true);
  expect((await reserveFreeRequest(digest('extra'), join(f.folder,'extra.json'), folder, now)).ready).toBe(false);
  expect(nextAllowedAt(Array.from({length:50},()=>({time:now-120000,tokens:1})),1,now,true)).toBe(now-120000+86401000);
});

it('validates free-model JSON and retries malformed output only once', async () => {
  const f = await fixture(); let calls = 0;
  const options = {...f.options, provider: 'openrouter' as const, transport: async () => {
    calls++; const raw = JSON.parse(response(calls===1 ? '{bad' : {clips: clips()}).text);
    raw.model = 'nvidia/nemotron-3-super-120b-a12b:free'; raw.provider = 'Nvidia'; raw.usage.cost = 0;
    return {status:200,text:JSON.stringify(raw)};
  }};
  const done = await selectClips(options);
  if(done.status!=='complete') throw new Error('Expected validated free output');
  const value=JSON.parse(await readFile(done.path,'utf8'));
  expect(value.attempts).toHaveLength(2); expect(value.metrics.billedUSD).toBe(0);
  expect(value.attempts[1].inferenceProvider).toBe('Nvidia');
  expect(await selectClips(options)).toEqual(done); expect(calls).toBe(2);
});
it('stops if free-only routing unexpectedly reports a nonzero cost', async () => {
  const f=await fixture(); let calls=0;
  const options={...f.options,provider:'openrouter' as const,transport:async()=>{
    calls++;const raw=JSON.parse(response().text);raw.usage.cost=.01;
    return {status:200,text:JSON.stringify(raw)};
  }};
  await expect(selectClips(options)).rejects.toThrow('nonzero charge');
  await expect(selectClips(options)).rejects.toThrow('nonzero charge'); expect(calls).toBe(1);
});
it('exports the correct endpoint and key name for a free fallback without making a request', async () => {
  const f=await fixture(); const done=await selectClips({...f.options,provider:'openrouter',exportRequest:true});
  if(done.status!=='awaiting_external_response') throw new Error('Expected exported free request');
  expect(done.endpoint).toBe('https://openrouter.ai/api/v1/chat/completions');
  expect(done.keyEnv).toBe('OPENROUTER_API_KEY');
  const body=JSON.parse(await readFile(done.bodyPath,'utf8'));
  expect(body.models.every((m:string)=>m.endsWith(':free'))).toBe(true);
  expect(body.provider.max_price).toEqual({prompt:0,completion:0});
});
it('falls back after two invalid Groq responses without weakening candidate validation', async()=>{
  const f=await fixture();let primary=0,free=0;
  const done=await selectClips({...f.options,transport:async()=>{primary++;return response('{bad');},
    fallbackTransport:async()=>{free++;return response();}});
  expect(done.status).toBe('complete');expect(primary).toBe(2);expect(free).toBe(1);
});

it('finds the complete word endpoint including connected overlapping speech', async () => {
  const f = await fixture();
  f.transcript.segments[0]!.words.splice(1,0,
    {text:'Boundary',start:299.9,end:300.083,speaker:'SPEAKER_00',alignment:'aligned'},
    {text:'Overlap',start:300.05,end:300.2,speaker:'SPEAKER_01',alignment:'aligned'});
  expect(completeWordWindowEnd(f.transcript,0,300)).toBe(300.2);
  expect(completeWordWindowEnd(f.transcript,0,301)).toBe(301);
  expect(() => completeWordWindowEnd(f.transcript,0,1801)).toThrow('Invalid context window');
});
it('prepares an explicit complete-word revision without changing later windows or submitting inference', async () => {
  const f=await fixture();
  f.transcript.segments[0]!.words.splice(1,0,{text:'Boundary',start:299.9,end:300.083,speaker:'SPEAKER_00',alignment:'aligned'});
  f.transcript.metrics.wordCount=4;
  const bytes=JSON.stringify(f.transcript);
  await writeFile(f.options.transcriptPath,bytes);
  await writeFile(f.options.analysisPath,JSON.stringify({...f.analysis,transcriptSha256:digest(bytes)}));
  const options={...f.options,dryRun:true,counter:async(bodies:unknown[])=>bodies.map(()=>100)};
  const original=await selectSections(options);
  const revised=await selectSections({...options,firstWindowEnd:300.083});
  if(original.status!=='prepared'||revised.status!=='prepared')throw new Error('Expected prepared plans only');
  const a=JSON.parse(await readFile(original.path,'utf8')),b=JSON.parse(await readFile(revised.path,'utf8'));
  expect(a).not.toHaveProperty('windowRevision');
  expect(b.windowRevision).toEqual({kind:'first_window_complete_word_extension',originalEnd:300,revisedEnd:300.083});
  expect(b.windows[0].end).toBe(300.083);expect(b.windows.slice(1)).toEqual(a.windows.slice(1));
  expect(b.transcriptSha256).toBe(a.transcriptSha256);expect(revised.path).not.toBe(original.path);
  await expect(selectSections({...options,firstWindowEnd:300.1})).rejects.toThrow('exactly include');
  await expect(selectSections({...options,firstWindowEnd:300})).rejects.toThrow('exactly include');
  const oversized=async(bodies:unknown[])=>bodies.map(body=>JSON.parse((body as {messages:{content:string}[]}).messages[1]!.content).window.end===300.083?5000:100);
  await expect(selectSections({...options,firstWindowEnd:300.083,counter:oversized})).rejects.toThrow('token budget');
});
