import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { afterEach, expect, it } from 'vitest';
import { snapCuts, snapFiles, defaultSnapConfig, isSentenceEnd } from './snap-cuts.ts';
import { analysisResultSchema } from './analysis-schema.ts';
import { transcriptSchema } from './transcript-schema.ts';

const word = (text: string, start: number, end: number, speaker = 'SPEAKER_00') => ({text, start, end, speaker, alignment: 'aligned' as const});
const words = () => [word('Hello', 0, 2), word('there.', 4, 5), word('This', 10, 12), word('is', 13, 14),
  word('complete.', 28, 30), word('Another', 32, 33), word('good', 38, 39), word('ending.', 55, 56),
  word('Last', 80, 82), word('statement.', 100, 102)];
const clip = (start = 11, end = 50, rank = 1) => ({start, end, rank, hookLine: 'An honest hook'});
const request = () => ({inputId: 'TEST', durationSeconds: 120, words: words(), cutTimes: [] as number[],
  clips: [clip()], config: defaultSnapConfig});

it('moves cuts out of words and to complete sentence boundaries', () => {
  const result = snapCuts(request()); expect(result.readyCount).toBe(1);
  const d = result.decisions[0]!; expect(d.status).toBe('snapped');
  if (d.status !== 'snapped') throw new Error('Expected safe cuts');
  expect(d.start).toBe(10); expect(d.end).toBe(56);
  for (const t of [d.start, d.end]) expect(words().some(w => w.start < t && t < w.end)).toBe(false);
  expect(d.proposal).toEqual(clip());
});
it('preserves requested setup and payoff in the explicit context-preserving trial', () => {
  const r = {...request(), clips: [clip(11, 81)]};
  const nearest = snapCuts(r).decisions[0]!;
  expect(nearest.status).toBe('snapped');
  if (nearest.status !== 'snapped') throw new Error('Expected nearest boundary');
  expect(nearest.end).toBeLessThan(81);
  // No complete outer ending fits the unchanged movement limit; do not erase the payoff.
  expect(snapCuts({...r, contextPolicy: 'preserve_requested_interval'}).readyCount).toBe(0);
  const outer = snapCuts({...request(), contextPolicy: 'preserve_requested_interval'}).decisions[0]!;
  if (outer.status !== 'snapped') throw new Error('Expected a complete enclosing interval');
  expect(outer.start).toBeLessThanOrEqual(11); expect(outer.end).toBeGreaterThanOrEqual(50);
});
it('bounds later frame quantization so it cannot remove requested padding or action', () => {
  const d = snapCuts({...request(), clips: [clip(8.5, 57.01)], contextPolicy: 'preserve_requested_interval'}).decisions[0]!;
  if (d.status !== 'snapped') throw new Error('Expected a safe enclosing interval');
  expect(d.startBoundary.allowedInterval.max).toBeLessThanOrEqual(8.5);
  expect(d.endBoundary.allowedInterval.min).toBeGreaterThanOrEqual(57.01);
});
it('does not let floating-point tolerance move an enclosing cut into a protected word', () => {
  const start = 10 - 5e-10;
  const r = {...request(), words: [word('Hello', 0, 1), word('there.', 9, 10),
    word('Next', 10, 11), word('end.', 39, 40)], clips: [clip(start, 45)],
    contextPolicy: 'preserve_requested_interval' as const};
  const d = snapCuts(r).decisions[0]!;
  if (d.status !== 'snapped') throw new Error('Expected a complete enclosing alternative');
  expect(d.start).toBeLessThanOrEqual(start);
  expect(d.start).toBeGreaterThanOrEqual(d.startBoundary.allowedInterval.min);
  expect(d.start).toBeLessThanOrEqual(d.startBoundary.allowedInterval.max);
});
it('uses a nearby shot only when it is inside a safe sentence gap', () => {
  const r = request(); r.cutTimes = [9.8]; r.clips = [clip(9.9, 50)];
  const d = snapCuts(r).decisions[0]!;
  if (d.status !== 'snapped') throw new Error('Expected safe cuts');
  expect(d.start).toBe(9.8); expect(d.startBoundary.kind).toBe('shot');
  expect(d.startBoundary.allowedInterval.min).toBe(9.8); expect(d.startBoundary.allowedInterval.max).toBe(9.8);
});
it('can prefer a real speech gap over the zero-width Traitors-style start without weakening any cut rule', () => {
  const r = {...request(), durationSeconds: 2000, clips: [clip(1840, 1883.25)],
    words: [word('Team.', 1838.185, 1838.485), word('On', 1838.565, 1838.685, 'SPEAKER_02'),
      word('table.', 1839, 1839.365, 'SPEAKER_02'), word("I'll", 1839.365, 1839.605, 'SPEAKER_17'),
      word('remember.', 1848.4, 1848.6399, 'SPEAKER_17'), word('The', 1878, 1878.2, 'SPEAKER_17'),
      word('innocent.', 1883, 1883.25, 'SPEAKER_17'), word('Players.', 1883.89, 1884.13, 'SPEAKER_20')],
    contextPolicy: 'preserve_requested_interval' as const};
  const ordinary = snapCuts(r).decisions[0]!;
  if (ordinary.status !== 'snapped') throw new Error('Expected ordinary safe sentence boundary');
  expect(ordinary.start).toBe(1839.365);
  expect(ordinary.startBoundary.allowedInterval.min).toBe(ordinary.startBoundary.allowedInterval.max);
  const revised = snapCuts({...r, boundaryPreference: 'measured_frame_room', preferredFrameGapSeconds: .04}).decisions[0]!;
  if (revised.status !== 'snapped') throw new Error('Expected safe-gap alternative');
  expect(revised.start).toBe(1838.565);
  expect(revised.startBoundary.allowedInterval.max).toBeGreaterThan(revised.startBoundary.allowedInterval.min);
  expect(revised.start).toBeLessThanOrEqual(1840); expect(revised.end).toBeGreaterThanOrEqual(1883.25);
  for (const cut of [revised.start, revised.end]) expect(r.words.some(w => w.start < cut && cut < w.end)).toBe(false);
  expect(() => snapCuts({...r, boundaryPreference: 'measured_frame_room'})).toThrow('measured frame interval');
});
it('never moves a boundary into a word to match a shot change', () => {
  const r = request(); r.cutTimes = [10.1];
  const d = snapCuts(r).decisions[0]!;
  if (d.status !== 'snapped') throw new Error('Expected safe cuts');
  expect(d.start).toBeCloseTo(9.98, 10);
  expect(d.startBoundary.kind).toBe('shot_guard_edge');
  expect(Math.abs(d.start - 10.1)).toBeCloseTo(defaultSnapConfig.shotGuardSeconds, 10);
});
it('does not treat abbreviations, initials, decimal numbers or ellipses as confirmed sentence ends', () => {
  for (const text of ['Dr.', 'Mr.', 'Mrs.', 'J.', 'U.S.', 'e.g.', '1.', 'Wait...', 'Maybe…', '3.14', 'comma,']) expect(isSentenceEnd(text)).toBe(false);
  for (const text of ['Done.', 'Ready?', 'Yes!', 'Finished.”', 'Really?)']) expect(isSentenceEnd(text)).toBe(true);
});
it('fails closed for an overlong sentence and for missing terminal punctuation', () => {
  const r = request(); r.words = [word('Very', 0, 1), word('long.', 100, 101)];
  r.clips = [clip(5, 85)];
  expect(snapCuts(r).decisions[0]!.status).toBe('needs_review');
  r.words = [word('Still', 0, 1), word('unfinished', 100, 101)];
  const result = snapCuts(r); expect(result.readyCount).toBe(0); expect(result.incompleteSentenceCount).toBe(1);
});
it('protects another speaker’s unfinished sentence during overlapping speech', () => {
  const r = request(); r.words = [word('One', 0, 1), word('Yes.', 10, 11, 'SPEAKER_01'), word('thought.', 29, 30),
    word('Next', 40, 41), word('sentence.', 59, 60)];
  r.clips = [clip(10.5, 40.5)];
  const d = snapCuts(r).decisions[0]!;
  expect(d.status).toBe('snapped');
  if (d.status !== 'snapped') throw new Error('Expected a complete alternative sentence');
  expect(d.start).toBe(0); expect(d.end).toBe(40);
  // The end is exclusive: padding up to the next sentence's first word preserves complete speech.
});
it('uses exact reviewed lexical evidence to close the LOCAL-07 split “you know?” fragment', () => {
  const r = {...request(), durationSeconds: 1800, words: [
    word('you', 636.024, 636.124, 'SPEAKER_01'), word('know?', 636.164, 636.404),
    word('A', 700, 701), word('complete.', 725, 726),
    word('why', 1533.43, 1534, 'SPEAKER_01'), word('all?', 1536, 1536.513, 'SPEAKER_01')],
    clips: [clip(700, 726)]};
  expect(snapCuts(r).readyCount).toBe(0);
  const completion = {firstWordIndex: 0, contextFirstWordIndex: 0, terminalWordIndex: 1,
    contextText: 'you know?', reviewer: 'agent', reason: 'Reviewed complete lexical phrase split across labels.'};
  const d = snapCuts({...r, sentenceCompletions: [completion]}).decisions[0]!;
  expect(d.status).toBe('snapped');
  if (d.status !== 'snapped') throw new Error('Expected reviewed completion');
  expect([d.start, d.end]).toEqual([700, 726]);
  for (const bad of [{...completion, contextText: 'invented context'}, {...completion, terminalWordIndex: 2},
    {...completion, firstWordIndex: 99}, {...completion, contextFirstWordIndex: 2}]) {
    expect(() => snapCuts({...r, sentenceCompletions: [bad]})).toThrow('exact complete transcript context');
  }
  expect(() => snapCuts({...r, sentenceCompletions: [completion, completion]})).toThrow();
});
it('keeps overlapping word tails inside a reviewed completion instead of ending at early punctuation', () => {
  const r = {...request(), words: [word('you', 0, 4, 'SPEAKER_01'), word('know?', 1, 2),
    word('Next', 40, 41), word('end.', 65, 66)], clips: [clip(0, 24)]};
  const d = snapCuts({...r, sentenceCompletions: [{firstWordIndex: 0, contextFirstWordIndex: 0,
    terminalWordIndex: 1, contextText: 'you know?', reviewer: 'agent', reason: 'Reviewed complete lexical context.'}]}).decisions[0]!;
  if (d.status !== 'snapped') throw new Error('Expected complete measured context');
  expect(d.endBoundary.allowedInterval.min).toBe(4);
  expect(r.words.some(w => w.start < d.end && d.end < w.end)).toBe(false);
});
it('still rejects an annotation that would cut off an unfinished word outside its reviewed context', () => {
  const r = {...request(), words: [word('you', 0, 4, 'SPEAKER_01'), word('know?', 1, 2),
    word('continuing', 3, 6, 'SPEAKER_01'), word('Later.', 40, 41, 'SPEAKER_01')]};
  expect(() => snapCuts({...r, sentenceCompletions: [{firstWordIndex: 0, contextFirstWordIndex: 0,
    terminalWordIndex: 1, contextText: 'you know?', reviewer: 'agent', reason: 'Incomplete evidence.'}]})).toThrow('crosses unfinished speech');
});
it('requires an annotation to identify the actual pending sentence start', () => {
  const r = {...request(), words: [word('And', 0, 1, 'SPEAKER_01'), word('you', 2, 3, 'SPEAKER_01'),
    word('know?', 4, 5), word('Later.', 50, 51, 'SPEAKER_01')]};
  expect(() => snapCuts({...r, sentenceCompletions: [{firstWordIndex: 1, contextFirstWordIndex: 0,
    terminalWordIndex: 2, contextText: 'And you know?', reviewer: 'agent', reason: 'Wrong fragment start.'}]})).toThrow('beginning of an unfinished speaker sentence');
});
it('enforces 20–90 seconds and bounded movement instead of truncating speech to force a duration', () => {
  const r = request(); r.words = [word('Start', 0, 1), word('end.', 100, 101)];
  r.clips = [clip(20, 40)]; r.config = {...defaultSnapConfig, maxShiftSeconds: 5};
  expect(snapCuts(r).decisions[0]!.status).toBe('needs_review');
  for (const [start, end] of [[1, 20], [1, 92], [-1, 25], [100, 121]]) {
    expect(() => snapCuts({...request(), clips: [clip(start, end)]})).toThrow();
  }
});
it('supports source-edge speech and deterministic ties without changing ranks or hooks', () => {
  const r = request(); r.words = [word('First', 0, 1), word('end.', 29, 30), word('Last', 90, 91), word('end.', 119, 120)];
  r.clips = [clip(0, 30), clip(90, 120, 2)];
  expect(snapCuts(r)).toEqual(snapCuts(r));
  expect(snapCuts(r).readyCount).toBe(2);
});
it('flags duplicate snapped intervals without silently dropping or re-ranking proposals', () => {
  const r = request(); r.clips = [clip(11, 50), clip(11.1, 50.1, 2)];
  const d = snapCuts(r).decisions[1]!;
  expect(d.status).toBe('needs_review'); if (d.status === 'needs_review') expect(d.reason).toBe('duplicate_after_snapping');
  expect(d.proposal.rank).toBe(2);
});
it('rejects missing timings, speaker labels and unsorted or out-of-source shot changes', () => {
  const r = request();
  for (const cutTimes of [[-1], [0], [120], [20, 10], [10, 10]]) expect(() => snapCuts({...r, cutTimes})).toThrow();
  expect(() => snapCuts({...r, words: [{...r.words[0], start: null, end: null, alignment: 'unaligned'}]})).toThrow();
  expect(() => snapCuts({...r, words: [{...r.words[0], speaker: null}]})).toThrow();
});

const folders: string[] = [];
afterEach(async () => {for (const folder of folders.splice(0)) await rm(folder, {force: true, recursive: true});});
async function files() {
  const folder = await mkdtemp(join(tmpdir(), 'clipverti-snap-')); folders.push(folder);
  const transcript = transcriptSchema.parse({schemaVersion: 1, stage: 'transcription', jobId: 'test', inputId: 'TEST',
    inputSha256: 'a'.repeat(64), sourceSha256: 'b'.repeat(64), durationSeconds: 1800, language: 'en',
    config: {provider: 'deepgram', model: 'nova-3', diarizationModel: 'nova-3', modelVersions: {nova: '3'},
      adapterVersion: 1, requestId: '00000000-0000-4000-8000-000000000000', rawResponseSha256: 'd'.repeat(64)},
    segments: [{start: 0, end: 102, text: words().map(w => w.text).join(' '), words: words()}],
    speakerTurns: [{start: 0, end: 102, speaker: 'SPEAKER_00'}], qualityStatus: 'complete', runtime: {test: '1'},
    metrics: {sourceMinutes: 30, elapsedSeconds: 1, extractSeconds: null, transcribeSeconds: null, alignSeconds: null,
      diarizeSeconds: null, gpuSeconds: null, wordCount: 10, unalignedWordCount: 0, unassignedSpeakerCount: 0}});
  const transcriptPath = join(folder, 'transcript.json'); await writeFile(transcriptPath, JSON.stringify(transcript));
  const sha = (text: string) => createHash('sha256').update(text).digest('hex');
  const transcriptSha256 = sha(JSON.stringify(transcript));
  const analysis = analysisResultSchema.parse({schemaVersion: 1, stage: 'analysis', jobId: 'test', inputId: 'TEST',
    inputSha256: 'c'.repeat(64), sourceSha256: transcript.sourceSha256, transcriptSha256, durationSeconds: 1800,
    config: {workerVersion: 4, chunkSeconds: 60, modelPath: 'model', modelSha256: 'd'.repeat(64), workerSha256: 'e'.repeat(64),
      ffmpegVersion: 'test', opencvVersion: '4.13.0', numpyVersion: '2.2.6', maxDimension: 640, faceSampleFps: 2,
      shotThreshold: 10, silenceNoiseDb: -35, silenceMinSeconds: .35, faceScoreThreshold: .8, faceNmsThreshold: .3, maxFaces: 20, threads: 2},
    media: {width: 640, height: 360, sampleWidth: 640, sampleHeight: 360, audioPresent: true, sourceOriginSeconds: 0, videoEndSeconds: 1800},
    shots: [{start: 0, end: 1800, cutScore: null}], silences: [],
    faceSamples: Array.from({length: 3600}, (_, i) => ({time: i / 2, faces: [], truncated: false})),
    metrics: {elapsedSeconds: 2, mediaPassSeconds: 1, faceInferenceSeconds: .5, cpuSeconds: 1, gpuSeconds: 0,
      billedUSD: null, sampleCount: 3600, samplesWithFaces: 0}, runtime: {test: '1'}});
  const analysisPath = join(folder, 'analysis.json'); await writeFile(analysisPath, JSON.stringify(analysis));
  const selectionPath = join(folder, 'selection.json'); const selection = {schemaVersion: 2, stage: 'selection', inputId: 'TEST',
    sourceSha256: transcript.sourceSha256, transcriptSha256, analysisSha256: sha(JSON.stringify(analysis)),
    cutsStatus: 'proposed_requires_snapping', clips: [clip()]};
  await writeFile(selectionPath, JSON.stringify(selection));
  return {folder, selection, options: {transcriptPath, analysisPath, selectionPath, outputDir: folder}};
}
it('publishes independently, reuses matching output and refuses corrupted output without overwriting it', async () => {
  const f = await files(); const first = await snapFiles(f.options);
  expect(first.readyCount).toBe(1); expect(first.reused).toBe(false);
  expect((await snapFiles(f.options)).reused).toBe(true);
  await writeFile(first.path, '{broken');
  await expect(snapFiles(f.options)).rejects.toThrow('will not be overwritten'); expect(await readFile(first.path, 'utf8')).toBe('{broken');
});
it('rejects mismatched source and artifact references before publishing', async () => {
  const f = await files();
  await writeFile(f.options.selectionPath, JSON.stringify({...f.selection, analysisSha256: 'f'.repeat(64)}));
  await expect(snapFiles(f.options)).rejects.toThrow('same source');
});
it('binds optional sentence evidence to the exact source and transcript', async () => {
  const f = await files(); const sentenceEvidencePath = join(f.folder, 'evidence.json');
  const evidence = {schemaVersion: 1, stage: 'reviewed_sentence_completions', inputId: 'OTHER',
    sourceSha256: 'b'.repeat(64), transcriptSha256: f.selection.transcriptSha256,
    completions: [{firstWordIndex: 0, contextFirstWordIndex: 0, terminalWordIndex: 1,
      contextText: 'Hello there.', reviewer: 'agent', reason: 'Bound review evidence.'}]};
  await writeFile(sentenceEvidencePath, JSON.stringify(evidence));
  await expect(snapFiles({...f.options, sentenceEvidencePath})).rejects.toThrow('different source or transcript');
  await writeFile(sentenceEvidencePath, JSON.stringify({...evidence, inputId: 'TEST', transcriptSha256: 'a'.repeat(64)}));
  await expect(snapFiles({...f.options, sentenceEvidencePath})).rejects.toThrow('different source or transcript');
});

function restartFixture() {
  const rows = [word('My', 0, .3), word('first', 1, 1.3), word('job,', 2, 2.4),
    word('That', 5, 5.3, 'SPEAKER_01'), word('is', 6, 6.2, 'SPEAKER_01'), word('interesting.', 7, 8, 'SPEAKER_01'),
    word('Yeah,', 24, 24.3), word('My', 25, 25.4), word('first', 26, 26.4), word('job', 27, 27.4),
    word('was', 28, 28.4), word('banking.', 40, 41), word('More', 42, 42.4), word('complete.', 113, 114)];
  const restart = {fragmentFirstWordIndex: 0, restartWordIndex: 7, terminalWordIndex: 11, prefixWordCount: 3,
    contextText: 'My first job, That is interesting. Yeah, My first job was banking.',
    reviewer: 'agent:reviewed-repeated-clause', reason: 'Explicit restarted clause after a completed interruption; earlier fragment stays incomplete.'};
  return {request: {...request(), words: rows, durationSeconds: 140, clips: [clip(25, 114)],
    contextPolicy: 'preserve_requested_interval' as const}, restart};
}
it('uses an explicitly reviewed repeated clause after an interruption without completing the abandoned fragment', () => {
  const f = restartFixture();
  expect(snapCuts(f.request).readyCount).toBe(0);
  const output = snapCuts({...f.request, sentenceRestarts: [f.restart]});
  expect(output.readyCount).toBe(1); expect(output.incompleteSentenceCount).toBe(1);
  const d = output.decisions[0]!;
  if (d.status !== 'snapped') throw new Error('Expected reviewed resumed sentence');
  expect(d.start).toBe(25); expect(d.end).toBe(114);
  const unfinished = snapCuts({...f.request, clips: [clip(0, 24.3)], sentenceRestarts: [f.restart],
    config: {...defaultSnapConfig, maxShiftSeconds: .1}});
  expect(unfinished.readyCount).toBe(0);
});
it('rejects an unquoted restart, a one-word filler match and a duplicate annotation', () => {
  const f = restartFixture();
  expect(() => snapCuts({...f.request, sentenceRestarts: [{...f.restart, contextText: 'Different context.'}]})).toThrow('context');
  expect(() => snapCuts({...f.request, sentenceRestarts: [{...f.restart, prefixWordCount: 1}]})).toThrow();
  expect(() => snapCuts({...f.request, sentenceRestarts: [f.restart, f.restart]})).toThrow('context');
});
it('never derives a restart from a pause alone or from a nonmatching repeated clause', () => {
  const f = restartFixture();
  const noInterruption = f.request.words.map(w => ({...w, speaker: 'SPEAKER_00'}));
  expect(() => snapCuts({...f.request, words: noInterruption, sentenceRestarts: [f.restart]})).toThrow('context');
  const changed = f.request.words.map((w, i) => i === 8 ? {...w, text: 'second'} : w);
  expect(() => snapCuts({...f.request, words: changed, sentenceRestarts: [{...f.restart,
    contextText: f.restart.contextText.replace('My first job was', 'My second job was')}]})).toThrow('context');
});
it('retains protection for any word overlapping the reviewed restart', () => {
  const f = restartFixture();
  const overlapping = f.request.words.map((w, i) => i === 6 ? {...w, end: 25.2} : w);
  expect(() => snapCuts({...f.request, words: overlapping, sentenceRestarts: [f.restart]})).toThrow('overlapping');
});

function abandonmentFixture() {
  const rows = [word('McPhee', 0, .3), word('said...', 1, 1.4),
    word('See', 5, 5.3, 'SPEAKER_01'), word('Mrs.', 6, 6.2, 'SPEAKER_01'), word('Mitchell.', 7, 8, 'SPEAKER_01'),
    word('Dunlap,', 25, 25.4), word('Harold', 26, 26.4), word('Dunlap.', 27, 28), word('Welcome.', 113, 114, 'SPEAKER_01')];
  const evidence = {fragmentFirstWordIndex: 0, fragmentLastWordIndex: 1, nextSentenceWordIndex: 5, terminalWordIndex: 7,
    contextText: 'McPhee said... See Mrs. Mitchell. Dunlap, Harold Dunlap.', reviewer: 'agent:context-review',
    reason: 'Reviewed abandoned fragment and later independent introduction.'};
  return {request: {...request(), words: rows, durationSeconds: 140, clips: [clip(24, 114)],
    contextPolicy: 'preserve_requested_interval' as const}, evidence};
}
it('separates reviewed abandoned speech from a later independent sentence without completing the fragment', () => {
  const f = abandonmentFixture();
  expect(snapCuts(f.request).readyCount).toBe(0);
  const output = snapCuts({...f.request, sentenceAbandonments: [f.evidence]});
  expect(output.readyCount).toBe(1); expect(output.incompleteSentenceCount).toBe(1);
  const d = output.decisions[0]!; if (d.status !== 'snapped') throw new Error('Expected safe interval');
  expect(d.start).toBe(24); expect(d.end).toBe(114);
  expect(snapCuts({...f.request, clips: [clip(0, 21)], sentenceAbandonments: [f.evidence],
    words: f.request.words.map((w, i) => i === 1 ? {...w, end: 21} : i >= 2 && i <= 7 ? {...w, start: w.start + 25, end: w.end + 25} : w),
    config: {...defaultSnapConfig, maxShiftSeconds: .1}}).readyCount).toBe(0);
});
it('rejects altered, duplicate, completed-fragment and missing-interruption abandonment evidence', () => {
  const f = abandonmentFixture();
  for (const evidence of [{...f.evidence, contextText: 'Different.'}, {...f.evidence, fragmentLastWordIndex: 0}])
    expect(() => snapCuts({...f.request, sentenceAbandonments: [evidence]})).toThrow('context');
  expect(() => snapCuts({...f.request, sentenceAbandonments: [f.evidence, f.evidence]})).toThrow('context');
  expect(() => snapCuts({...f.request, words: f.request.words.map(w => ({...w, speaker: 'SPEAKER_00'})),
    sentenceAbandonments: [f.evidence]})).toThrow('context');
  expect(() => snapCuts({...f.request, words: f.request.words.map((w, i) => i === 1 ? {...w, text: 'said.'} : w),
    sentenceAbandonments: [f.evidence]})).toThrow('context');
});
it('rejects overlapping speech and an abandonment conflicting with completion evidence', () => {
  const f = abandonmentFixture();
  expect(() => snapCuts({...f.request, words: f.request.words.map((w, i) => i === 4 ? {...w, end: 25.2} : w),
    sentenceAbandonments: [f.evidence]})).toThrow('overlapping');
  expect(() => snapCuts({...f.request, sentenceAbandonments: [f.evidence], sentenceCompletions: [{firstWordIndex: 0,
    contextFirstWordIndex: 0, terminalWordIndex: 4, contextText: 'McPhee said... See Mrs. Mitchell.', reviewer: 'reviewer', reason: 'test'}]})).toThrow('Conflicting');
});

function reformulationFixture() {
  const rows = [word('The', 0, .2), word('camera', 1, 1.4), word('shows', 2, 2.4), word('characters...', 20, 21),
    word('Our', 25, 25.2), word('camera', 26, 26.4), word('shows', 27, 27.4),
    word('Yes.', 28, 28.4, 'SPEAKER_01'), word('characters.', 29, 30), word('Welcome.', 113, 114)];
  const evidence = {fragmentFirstWordIndex: 0, fragmentLastWordIndex: 3, nextSentenceWordIndex: 4, terminalWordIndex: 8,
    contextText: 'The camera shows characters... Our camera shows Yes. characters.', sharedTerms: ['camera', 'shows', 'characters'],
    approval: 'owner_approved_reviewed_self_reformulation' as const, reviewer: 'owner-approved-context', reason: 'Reviewed restatement.'};
  return {request: {...request(), words: rows, durationSeconds: 140, clips: [clip(24, 114)],
    contextPolicy: 'preserve_requested_interval' as const}, evidence};
}
it('uses explicit self-reformulation evidence while retaining an incomplete abandoned fragment', () => {
  const f = reformulationFixture(); expect(snapCuts(f.request).readyCount).toBe(0);
  const out = snapCuts({...f.request, sentenceReformulations: [f.evidence]});
  expect(out.readyCount).toBe(1); expect(out.incompleteSentenceCount).toBe(1);
  const d = out.decisions[0]!; if (d.status !== 'snapped') throw new Error('Expected safe cut');
  expect(d.start).toBe(24); expect(d.end).toBe(114);
  expect(snapCuts({...f.request, clips: [clip(0, 21)], sentenceReformulations: [f.evidence],
    config: {...defaultSnapConfig, maxShiftSeconds: .1}}).readyCount).toBe(0);
});
it('rejects unapproved, altered, duplicate or unrelated self-reformulation evidence', () => {
  const f = reformulationFixture();
  for (const evidence of [{...f.evidence, approval: 'unapproved'}, {...f.evidence, contextText: 'Different context.'},
    {...f.evidence, sharedTerms: ['camera', 'shows', 'unrelated']}, {...f.evidence, sharedTerms: ['camera', 'shows', 'camera']}])
    expect(() => snapCuts({...f.request, sentenceReformulations: [evidence]})).toThrow();
  expect(() => snapCuts({...f.request, sentenceReformulations: [f.evidence, f.evidence]})).toThrow('context');
});
it('protects unfinished interjections and overlapping speech at a reviewed reformulation', () => {
  const f = reformulationFixture();
  for (const words of [f.request.words.map((w, i) => i === 3 ? {...w, end: 25.2} : w),
    f.request.words.map((w, i) => i === 7 ? {...w, text: 'Yes,'} : w)]) {
    const evidence = {...f.evidence, contextText: words.slice(0, 9).map(w => w.text).join(' ')};
    expect(() => snapCuts({...f.request, words, sentenceReformulations: [evidence]})).toThrow();
  }
});
it('rejects a self-reformulation conflicting with separately reviewed abandonment evidence', () => {
  const f = abandonmentFixture();
  expect(() => snapCuts({...f.request, sentenceAbandonments: [f.evidence], sentenceReformulations: [{
    fragmentFirstWordIndex: 0, fragmentLastWordIndex: 4, nextSentenceWordIndex: 5, terminalWordIndex: 7,
    contextText: f.evidence.contextText, sharedTerms: ['camera', 'shows', 'characters'],
    approval: 'owner_approved_reviewed_self_reformulation', reviewer: 'reviewer', reason: 'test'}]})).toThrow();
});
