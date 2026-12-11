import {expect, it} from 'vitest';
import {transcriptSchema} from './transcript-schema.ts';
import {analysisResultSchema} from './analysis-schema.ts';
import {buildMessages} from './selection-request.ts';
import {sentenceRows, sentenceMessages, planSentenceWindows, preflightSentenceCandidates,
  sentenceRankingPool, sentenceRankingMessages, sentenceRankingContextMessages} from './selection-sentences.ts';

function fixture(words = [
  {text: 'Complete.', start: 10, end: 11}, {text: 'Point.', start: 30, end: 31},
  {text: 'Payoff.', start: 50, end: 51}, {text: 'Another.', start: 70, end: 71},
]) {
  const transcript = transcriptSchema.parse({schemaVersion: 1, stage: 'transcription', jobId: 'test', inputId: 'TEST',
    inputSha256: 'a'.repeat(64), sourceSha256: 'b'.repeat(64), durationSeconds: 1800, language: 'en',
    config: {provider: 'deepgram', model: 'nova-3', diarizationModel: 'nova-3', modelVersions: {nova: '3'},
      adapterVersion: 1, requestId: '00000000-0000-4000-8000-000000000000', rawResponseSha256: 'd'.repeat(64)},
    segments: [{start: 0, end: 1800, text: words.map(w => w.text).join(' '), words: words.map(w =>
      ({...w, speaker: 'SPEAKER_00', alignment: 'aligned'}))}],
    speakerTurns: [{start: 0, end: 1800, speaker: 'SPEAKER_00'}], qualityStatus: 'complete', runtime: {test: '1'},
    metrics: {sourceMinutes: 30, elapsedSeconds: 1, extractSeconds: null, transcribeSeconds: null, alignSeconds: null,
      diarizeSeconds: null, gpuSeconds: null, wordCount: words.length, unalignedWordCount: 0, unassignedSpeakerCount: 0}});
  const analysis = analysisResultSchema.parse({schemaVersion: 1, stage: 'analysis', jobId: 'test', inputId: 'TEST',
    inputSha256: 'c'.repeat(64), sourceSha256: transcript.sourceSha256, transcriptSha256: 'e'.repeat(64), durationSeconds: 1800,
    config: {workerVersion: 4, chunkSeconds: 60, modelPath: 'model', modelSha256: 'd'.repeat(64), workerSha256: 'e'.repeat(64),
      ffmpegVersion: 'test', opencvVersion: '4.13.0', numpyVersion: '2.2.6', maxDimension: 640, faceSampleFps: 2,
      shotThreshold: 10, silenceNoiseDb: -35, silenceMinSeconds: .35, faceScoreThreshold: .8, faceNmsThreshold: .3, maxFaces: 20, threads: 2},
    media: {width: 640, height: 360, sampleWidth: 640, sampleHeight: 360, audioPresent: true, sourceOriginSeconds: 0, videoEndSeconds: 1800},
    shots: [{start: 0, end: 1800, cutScore: null}], silences: [], faceSamples: Array.from({length: 3600}, (_, i) => ({time: i / 2, faces: [], truncated: false})),
    metrics: {elapsedSeconds: 2, mediaPassSeconds: 1, faceInferenceSeconds: .5, cpuSeconds: 1, gpuSeconds: 0,
      billedUSD: null, sampleCount: 3600, samplesWithFaces: 0}, runtime: {test: '1'}});
  return {transcript, analysis};
}
const proposal = (start = 10, end = 51, rank = 1) => ({start, end, rank, hookLine: 'A complete subpoint.'});

it('labels neighboring speech separately without adding its payoff to candidate content or altering the old prompt', () => {
  const {transcript, analysis} = fixture([
    {text:'Premise.',start:1,end:2}, {text:'Setup.',start:10,end:11},
    {text:'Question?',start:30,end:31}, {text:'Answer.',start:35,end:36},
  ]);
  const clips = [proposal(10,31)];
  const old = sentenceRankingMessages(transcript, analysis, clips, 1);
  const revised = sentenceRankingContextMessages(transcript, analysis, clips, 1, {beforeSeconds:20,afterSeconds:20});
  expect(revised[1]).toEqual(old[1]);
  const extra = JSON.parse(revised[2]!.content);
  expect(extra.purpose).toBe('outside_candidate_context_only');
  expect(extra.candidates[0].beforeSpeech).toEqual([[1,2,'SPEAKER_00','Premise.']]);
  expect(extra.candidates[0].afterSpeech).toEqual([[35,36,'SPEAKER_00','Answer.']]);
  expect(extra.candidates[0].beforeWindow.start).toBe(0);
  expect(revised[0]!.content).toContain('Never credit a candidate');
  expect(sentenceRankingMessages(transcript, analysis, clips, 1)).toEqual(old);
});

it('bounds neighboring evidence at source edges, excludes included and intersecting candidate words, and keeps source timing', () => {
  const {transcript, analysis} = fixture([
    {text:'Crossing.',start:8,end:12}, {text:'Inside.',start:15,end:16},
    {text:'Other.',start:29,end:32}, {text:'Edge.',start:49.5,end:50.5},
  ]);
  const extra = JSON.parse(sentenceRankingContextMessages(transcript,analysis,[proposal(10,30)],1,
    {beforeSeconds:20,afterSeconds:20})[2]!.content);
  expect(extra.candidates[0].beforeSpeech).toEqual([]);
  expect(extra.candidates[0].afterSpeech).toEqual([[49.5,50.5,'SPEAKER_00','Edge.']]);
  const tail = JSON.parse(sentenceRankingContextMessages(transcript,analysis,[proposal(1770,1795)],1,
    {beforeSeconds:20,afterSeconds:20})[2]!.content);
  expect(tail.candidates[0].afterWindow.end).toBe(1800);
});

it('compacts consecutive speaker words without dropping text or merging different speakers', () => {
  const {transcript, analysis} = fixture([
    {text:'First',start:32,end:33},{text:'answer.',start:34,end:35},
    {text:'Reply.',start:36,end:37},{text:'Last.',start:38,end:39},
  ]);
  transcript.segments[0]!.words[2]!.speaker='SPEAKER_01';
  transcript.speakerTurns=[{start:0,end:36,speaker:'SPEAKER_00'},
    {start:36,end:37,speaker:'SPEAKER_01'},{start:37,end:1800,speaker:'SPEAKER_00'}];
  const extra=JSON.parse(sentenceRankingContextMessages(transcript,analysis,[proposal(10,31)],1,
    {beforeSeconds:0,afterSeconds:20})[2]!.content);
  expect(extra.speechRowsFormat).toEqual(['start','end','speaker','text']);
  expect(extra.candidates[0].afterSpeech).toEqual([[32,35,'SPEAKER_00','First answer.'],
    [36,37,'SPEAKER_01','Reply.'],[38,39,'SPEAKER_00','Last.']]);
});

it('rejects invalid context scope and mismatched source identities before constructing a request', () => {
  const {transcript, analysis} = fixture();
  for (const context of [{beforeSeconds:0,afterSeconds:0},{beforeSeconds:-1,afterSeconds:20},
    {beforeSeconds:20,afterSeconds:31},{beforeSeconds:NaN,afterSeconds:20},
    {beforeSeconds:20,afterSeconds:20,extendCandidates:true}]) {
    expect(()=>sentenceRankingContextMessages(transcript,analysis,[proposal()],1,context)).toThrow();
  }
  expect(()=>sentenceRankingContextMessages(transcript,{...analysis,sourceSha256:'f'.repeat(64)},[proposal()],1,
    {beforeSeconds:20,afterSeconds:20})).toThrow('identities');
});

it('uses whole sentence rows beyond fifteen seconds without losing words or inventing timing', () => {
  const {transcript} = fixture([{text: 'A', start: 10, end: 11}, {text: 'complete', start: 25, end: 26},
    {text: 'thought.', start: 40, end: 41}, {text: 'Unfinished', start: 50, end: 51}]);
  expect(sentenceRows(transcript)).toEqual([
    {start: 10, end: 41, speaker: 'SPEAKER_00', text: 'A complete thought.', canStart: true, canEnd: true, wordIndexes: [0, 1, 2]},
    {start: 50, end: 51, speaker: 'SPEAKER_00', text: 'Unfinished', canStart: true, canEnd: false, wordIndexes: [3]},
  ]);
});
it('marks clipped context edges explicitly while retaining intersecting words', () => {
  const {transcript} = fixture([{text: 'A', start: 1, end: 2}, {text: 'long', start: 10, end: 12},
    {text: 'sentence.', start: 20, end: 21}]);
  expect(sentenceRows(transcript, {start: 11, end: 20.5})).toEqual([
    {start: 10, end: 21, speaker: 'SPEAKER_00', text: 'long sentence.', canStart: false, canEnd: false, wordIndexes: [1, 2]},
  ]);
  expect(() => sentenceRows(transcript, {start: 20, end: 10})).toThrow('Invalid');
});
it('keeps speaker sentences separate and does not treat abbreviations as terminal', () => {
  const {transcript} = fixture([{text: 'Dr.', start: 1, end: 2}, {text: 'Hello.', start: 3, end: 4},
    {text: 'Auroux', start: 5, end: 6}, {text: 'explains.', start: 20, end: 21}]);
  transcript.segments[0]!.words[1]!.speaker = 'SPEAKER_01';
  expect(sentenceRows(transcript).map(r => r.text)).toEqual(['Dr. Auroux explains.', 'Hello.']);
  expect(sentenceRows(transcript).flatMap(r => r.wordIndexes).sort((a,b) => a-b)).toEqual([0,1,2,3]);
});
it('leaves old prompts unchanged and tells the new model to use complete row edges', () => {
  const {transcript, analysis} = fixture();
  const old = JSON.stringify(buildMessages(transcript, analysis, 3, undefined, 'context-v2'));
  const revised = sentenceMessages(transcript, analysis, 3);
  expect(revised[0]!.content).toContain('Sentence-v3');
  expect(revised[0]!.content).toContain('canStart=true');
  const data = JSON.parse(revised[1]!.content);
  expect(data.transcriptRowsFormat).toEqual(['start','end','speaker','text','canStart','canEnd']);
  expect(data.transcriptRows.map((r: unknown[]) => r[3])).toEqual(['Complete.','Point.','Payoff.','Another.']);
  expect(JSON.stringify(buildMessages(transcript, analysis, 3, undefined, 'context-v2'))).toBe(old);
});
it('adapts token-bounded windows with full word coverage and ninety seconds overlap', async () => {
  const {transcript, analysis} = fixture([{text: 'Crossing.', start: 299.9, end: 300.2}, {text: 'End.', start: 1799, end: 1800}]);
  const windows = await planSentenceWindows(transcript, analysis, async bodies => bodies.map(body => {
    const d = JSON.parse((body as {messages: {content: string}[]}).messages[1]!.content);
    return Math.ceil((d.window.end - d.window.start) * 16);
  }));
  expect(windows[0]!.end).toBe(240); expect(windows.at(-1)!.end).toBe(1800);
  for (let i=1; i<windows.length; i++) expect(windows[i-1]!.end-windows[i]!.start).toBeGreaterThanOrEqual(90);
  for (const word of transcript.segments[0]!.words) expect(windows.some(w => w.start <= word.start! && w.end >= word.end!)).toBe(true);
  await expect(planSentenceWindows(transcript, analysis, async () => [NaN])).rejects.toThrow('Invalid tokenizer');
  await expect(planSentenceWindows(transcript, analysis, async () => [5000])).rejects.toThrow('No words were dropped');
});
it('preflights actual passages and preserves every overlapping rejection before ranking', () => {
  const {transcript, analysis} = fixture();
  const report = preflightSentenceCandidates(transcript, analysis,
    [{key: 'one', proposal: proposal()}, {key: 'two', proposal: proposal(10, 51, 2)}]);
  expect(report).toHaveLength(2); expect(report[0]!.status).toBe('eligible');
  expect(report[0]!.actualPassage).toBe('Complete. Point. Payoff.');
  expect(report[1]!.reason).toBe('substantially_overlapping_after_preflight');
  expect(sentenceRankingPool(report)).toMatchObject({status:'insufficient_candidates', proposedCount:2, eligibleCount:1, flaggedCount:1});
});
it('never trims away requested context merely to manufacture a safe short result', () => {
  const {transcript, analysis} = fixture([{text:'A',start:1,end:2},{text:'very',start:30,end:31},
    {text:'long',start:70,end:71},{text:'explanation.',start:120,end:121}]);
  const report = preflightSentenceCandidates(transcript, analysis, [{key:'one',proposal:proposal(30,71)}]);
  expect(report[0]!.status).toBe('needs_review'); expect(report[0]!.actualPassage).toBeNull();
  expect(sentenceRankingPool(report).clips).toEqual([]);
});
it('opts into frame-room preference without changing default cuts or removing requested context', () => {
  const f=fixture([{text:'Team.',start:138.185,end:138.485},{text:'On',start:138.565,end:138.685},
    {text:'table.',start:139,end:139.365},{text:"I'll",start:139.365,end:139.605},
    {text:'remember.',start:148.4,end:148.6399},{text:'The',start:178,end:178.2},
    {text:'innocent.',start:183,end:183.25},{text:'Players.',start:183.89,end:184.13}]);
  const speakers=['SPEAKER_00','SPEAKER_02','SPEAKER_02','SPEAKER_17','SPEAKER_17','SPEAKER_17','SPEAKER_17','SPEAKER_20'];
  f.transcript.segments[0]!.words.forEach((w,i)=>{w.speaker=speakers[i]!;});
  f.transcript.speakerTurns=f.transcript.segments.flatMap(s=>s.words).map(w=>({start:w.start!,end:w.end!,speaker:w.speaker!}));
  const candidates=[{key:'saved',proposal:proposal(140,183.25)}];
  const ordinary=preflightSentenceCandidates(f.transcript,f.analysis,candidates);
  const revised=preflightSentenceCandidates(f.transcript,f.analysis,candidates,
    {boundaryPreference:'measured_frame_room',preferredFrameGapSeconds:.04});
  const a=ordinary[0]!.decision,b=revised[0]!.decision;
  if(a.status!=='snapped'||b.status!=='snapped')throw Error('Expected enclosing cuts');
  expect(a.start).toBe(139.365);expect(a.startBoundary.allowedInterval.min).toBe(a.startBoundary.allowedInterval.max);
  expect(b.start).toBe(138.565);expect(b.startBoundary.allowedInterval.max-b.startBoundary.allowedInterval.min).toBeGreaterThan(.04);
  expect(b.start).toBeLessThanOrEqual(140);expect(b.end).toBeGreaterThanOrEqual(183.25);
  expect(b.end-b.start).toBeGreaterThanOrEqual(20);expect(b.end-b.start).toBeLessThanOrEqual(90);
  expect(preflightSentenceCandidates(f.transcript,f.analysis,candidates)).toEqual(ordinary);
  expect(sentenceRankingPool(revised)).toMatchObject({status:'insufficient_candidates',eligibleCount:1});
});
it('rejects incomplete, widened or invalid frame-room policy before checking proposals',()=>{
  const f=fixture();
  for(const policy of [{boundaryPreference:'measured_frame_room'},
    {boundaryPreference:'measured_frame_room',preferredFrameGapSeconds:0},
    {boundaryPreference:'measured_frame_room',preferredFrameGapSeconds:.04,maxShiftSeconds:100}]){
    expect(()=>preflightSentenceCandidates(f.transcript,f.analysis,[],policy)).toThrow();
  }
});
it('rejects mixed source identities, duplicate provenance, unreviewed timing and invalid durations', () => {
  const {transcript, analysis} = fixture();
  expect(() => preflightSentenceCandidates(transcript,{...analysis,inputId:'OTHER'},[])).toThrow('identities');
  expect(() => preflightSentenceCandidates(transcript,analysis,[{key:'x',proposal:proposal()},{key:'x',proposal:proposal()}])).toThrow('unique');
  expect(() => preflightSentenceCandidates(transcript,analysis,[{key:'x',proposal:proposal(0,100)}])).toThrow('20–90');
  transcript.segments[0]!.words[0]!.start = null;
  expect(() => sentenceRows(transcript)).toThrow('reviewed');
});
it('ranks supplied post-snap speech, renumbers local pools and refuses a fabricated target', () => {
  const {transcript, analysis} = fixture();
  const report = preflightSentenceCandidates(transcript,analysis,[{key:'x',proposal:proposal(10,50.5,3)}]);
  const pool = sentenceRankingPool(report,1);expect(pool.status).toBe('eligible_pool');
  const messages = sentenceRankingMessages(transcript,analysis,pool.clips,1);
  const data = JSON.parse(messages[1]!.content);
  expect(data.candidates[0]).toMatchObject({rank:1,start:10,end:51,excerpt:'Complete. Point. Payoff.'});
  expect(messages[0]!.content).toContain('Native-frame checks');
  expect(() => sentenceRankingMessages(transcript,analysis,pool.clips,2)).toThrow('count exceeds');
});
