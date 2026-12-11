import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { adaptDeepgram, assembleSavedCorpus, publishTranscript } from './transcript-corpus.ts';
import { checksum } from './transcription-input.ts';
import { requestSchema, transcriptSchema } from './transcript-schema.ts';

const folders: string[] = [];
afterEach(async () => {for (const folder of folders.splice(0)) await rm(folder, {recursive: true, force: true});});

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'clipverti-corpus-')); folders.push(root);
  const folder = join(root, 'prototype/outputs/deepgram-corpus');
  const output = join(root, 'prototype/outputs/transcripts');
  await mkdir(folder, {recursive: true}); await mkdir(output);
  const source = join(root, 'source.video'), audio = join(folder, 'LOCAL-11-small.ogg');
  await writeFile(source, 'source bytes'); await writeFile(audio, 'audio bytes');
  const sourceHash = await checksum(source), audioHash = await checksum(audio);
  const request = {inputId: 'LOCAL-11', sourceSha256: sourceHash, audioSha256: audioHash,
    sourceDurationSeconds: 1800, sourceOffsetSeconds: 0, audioDurationSeconds: 1800,
    options: {model: 'nova-3', language: 'en', diarize_model: 'latest', punctuate: true, utterances: true}};
  const raw = {metadata: {request_id: '01a14941-dbeb-7be1-b642-f0e9215c88ac', sha256: audioHash,
    duration: 1800, channels: 1, models: ['model'], model_info: {model: {name: 'general-nova-3', version: 'test', arch: 'nova-3'}},
    diarize_info: {arch: 'v2'}}, results: {channels: [{alternatives: [{transcript: 'Hello there.', words: [
      {word: 'hello', start: 1, end: 2, speaker: 0, confidence: .9},
      {word: 'there', start: .5, end: 1, speaker: 0, confidence: .9},
    ]}]}]}};
  const prefix = join(folder, 'LOCAL-11-direct');
  await writeFile(join(folder, 'LOCAL-11-import-request.json'), JSON.stringify(request));
  await writeFile(`${prefix}.response.json`, JSON.stringify(raw));
  const attempt = {inputId: 'LOCAL-11', audioSha256: audioHash, requestId: raw.metadata.request_id,
    httpStatus: 200, status: 'response_saved', bytesStreamed: 11, totalBytes: 11, elapsedSeconds: 30};
  await writeFile(`${prefix}.attempt.json`, JSON.stringify(attempt));
  const config = {model: 'medium.en', alignmentModel: 'WAV2VEC2_ASR_BASE_960H',
    diarizationModel: 'pyannote/speaker-diarization-community-1', device: 'cpu', computeType: 'int8',
    batchSize: 4, threads: 4, engineVersion: '3.8.6'};
  const localRequest = requestSchema.parse({schemaVersion: 1, stage: 'transcription', inputId: 'LOCAL-04', jobId: 'transcription-LOCAL-04',
    inputPath: source, inputSha256: sourceHash, sourceSha256: sourceHash, durationSeconds: 1800, config});
  const {inputPath: _, ...identity} = localRequest;
  const local = {...identity, language: 'en', qualityStatus: 'complete',
    segments: [{start: 0, end: 1, text: 'Hello.', words: [{text: 'Hello.', start: 0, end: 1, speaker: 'SPEAKER_00', alignment: 'aligned'}]}],
    speakerTurns: [{start: 0, end: 1, speaker: 'SPEAKER_00'}], runtime: {whisperx: '3.8.6'},
    metrics: {sourceMinutes: 30, elapsedSeconds: 5, extractSeconds: 1, transcribeSeconds: 1, alignSeconds: 1, diarizeSeconds: 1,
      gpuSeconds: 0, wordCount: 1, unalignedWordCount: 0, unassignedSpeakerCount: 0}};
  const localPath = join(output, `LOCAL-04-${createHash('sha256').update(JSON.stringify(localRequest)).digest('hex')}.json`);
  await writeFile(localPath, JSON.stringify(local));
  await writeFile(join(root, 'prototype/corpus-manifest.json'), JSON.stringify({permission_record: 'corpus.md',
    files: ['LOCAL-04', 'LOCAL-11'].map(id => ({id, path: source, sha256: sourceHash, duration_seconds: 1800, duration_eligible: true}))}));
  return {root, source, request, raw, audio, prefix, attempt, local, localPath};
}

it('preserves provider word flags, identity, and unknown hosted measurements in the shared contract', async () => {
  const f = await fixture();
  const {result} = adaptDeepgram(f.raw, f.request, 'c'.repeat(64), f.audio, 30);
  expect(result.segments[0]!.words[1]).toMatchObject({text: 'there', start: null, end: null, speaker: 'SPEAKER_00'});
  expect(result.qualityStatus).toBe('needs_review');
  expect(result.config).toMatchObject({provider: 'deepgram', model: 'nova-3', modelVersions: {model: 'test'}});
  expect(result.metrics).toMatchObject({elapsedSeconds: 30, gpuSeconds: null, transcribeSeconds: null, unalignedWordCount: 1});
  expect(transcriptSchema.safeParse({...result, metrics: {...result.metrics, gpuSeconds: 0}}).success).toBe(false);
  expect(transcriptSchema.safeParse({...f.local, metrics: {...f.local.metrics, alignSeconds: null}}).success).toBe(false);
  expect(() => adaptDeepgram(f.raw, {...f.request, sourceOffsetSeconds: 1, audioDurationSeconds: 1799}, 'c'.repeat(64), f.audio, 30)).toThrow();
});

it('assembles a mixed corpus idempotently, with identical words and unchanged original evidence', async () => {
  const f = await fixture();
  const before = await checksum(f.localPath), rawBefore = await checksum(`${f.prefix}.response.json`);
  const first = await assembleSavedCorpus(f.root);
  expect(first).toMatchObject({videos: 2, unalignedWords: 1, unassignedSpeakers: 0});
  expect(await assembleSavedCorpus(f.root)).toEqual(first);
  const index = JSON.parse(await readFile(first.indexPath, 'utf8')) as {entries: {path: string; provider: string}[]};
  expect(index.entries.map(entry => entry.provider)).toEqual(['whisperx', 'deepgram']);
  for (const entry of index.entries) transcriptSchema.parse(JSON.parse(await readFile(entry.path, 'utf8')));
  expect(await checksum(f.localPath)).toBe(before);
  expect(await checksum(`${f.prefix}.response.json`)).toBe(rawBefore);
  await expect(publishTranscript(index.entries[1]!.path, {conflicting: true})).rejects.toThrow('not overwritten');
  transcriptSchema.parse(JSON.parse(await readFile(index.entries[1]!.path, 'utf8')));
});

it('rejects mismatched attempt IDs and changed original sources before treating a corpus as assembled', async () => {
  const f = await fixture();
  await writeFile(`${f.prefix}.attempt.json`, JSON.stringify({...f.attempt, requestId: '01a14942-d2d7-7400-bdbb-dbf28cfde1e5'}));
  await expect(assembleSavedCorpus(f.root)).rejects.toThrow('request IDs differ');
  await writeFile(f.source, 'changed source');
  await expect(assembleSavedCorpus(f.root)).rejects.toThrow('Original source changed');
});

it('selects a checksum-bound reviewed revision without overwriting the original corpus result', async () => {
  const f = await fixture();
  f.local.segments[0]!.words[0]!.speaker = 'SPEAKER_00';
  const originalHash = await checksum(f.localPath);
  const folder = join(f.root, 'prototype/outputs/reviews/LOCAL-04');
  await mkdir(folder, {recursive: true});
  await writeFile(join(folder, 'speaker-corrections.json'), JSON.stringify({schemaVersion: 1, inputId: 'LOCAL-04',
    sourceSha256: f.local.sourceSha256, originalTranscriptSha256: originalHash, reviewedBy: 'Project owner',
    reviewedAt: '2026-10-17T20:00:00Z', ownerNotes: 'Confirmed the speaker.', speakerNames: {SPEAKER_00: 'Guest'},
    assignments: [{wordIndex: 0, expectedText: 'Hello.', previousSpeaker: 'SPEAKER_00', speaker: 'SPEAKER_00', reviewId: 'review', reason: 'Owner confirmation.'}]}));
  const first = await assembleSavedCorpus(f.root);
  expect(await assembleSavedCorpus(f.root)).toEqual(first);
  const index = JSON.parse(await readFile(first.indexPath, 'utf8')) as {entries: {path: string}[]};
  expect(index.entries[0]!.path).toContain('-review-');
  expect(await checksum(f.localPath)).toBe(originalHash);
  const reviewed = transcriptSchema.parse(JSON.parse(await readFile(index.entries[0]!.path, 'utf8')));
  expect(reviewed.runtime.speakerReviewSha256).toMatch(/^[a-f0-9]{64}$/);
});

it('publishes long valid artifact names without exceeding the temporary-file basename limit', async () => {
  const root = await mkdtemp(join(tmpdir(), 'clipverti-publish-')); folders.push(root);
  const path = join(root, 'x'.repeat(240) + '.json');
  await publishTranscript(path, {saved: true});
  expect(JSON.parse(await readFile(path, 'utf8'))).toEqual({saved: true});
  await expect(publishTranscript(path, {saved: false})).rejects.toThrow('differs');
});

it('reassembles checksum-bound word corrections and rejects a stale base artifact', async () => {
  const f = await fixture(), baseHash = await checksum(f.localPath);
  const folder = join(f.root, 'prototype/outputs/reviews/LOCAL-04');
  await mkdir(folder, {recursive: true});
  const word = f.local.segments[0]!.words[0]!;
  const correction = {schemaVersion: 1, inputId: 'LOCAL-04', sourceSha256: f.local.sourceSha256,
    baseTranscriptSha256: baseHash, reviewedBy: 'Project owner', reviewedAt: '2026-10-18T00:00:00Z',
    ownerNotes: 'Owner confirmed punctuation and local alignment evidence.', edits: [{startWordIndex: 0,
      expectedWords: [word], replacementWords: [{...word, text: 'Hello!'}], reviewId: 'word-01',
      reason: 'Confirmed wording.', alignmentEvidenceSha256: 'e'.repeat(64)}]};
  await writeFile(join(folder, 'word-corrections.json'), JSON.stringify(correction));
  const first = await assembleSavedCorpus(f.root);
  expect(await assembleSavedCorpus(f.root)).toEqual(first);
  const index = JSON.parse(await readFile(first.indexPath, 'utf8')) as {entries: {path: string}[]};
  expect(index.entries[0]!.path).toMatch(/LOCAL-04-amend-[a-f0-9]{64}\.json$/);
  const result = transcriptSchema.parse(JSON.parse(await readFile(index.entries[0]!.path, 'utf8')));
  expect(result.segments[0]!.words[0]!.text).toBe('Hello!');
  expect(await checksum(f.localPath)).toBe(baseHash);
  await writeFile(join(folder, 'word-corrections.json'), JSON.stringify({...correction, baseTranscriptSha256: 'f'.repeat(64)}));
  await expect(assembleSavedCorpus(f.root)).rejects.toThrow('different transcript');
});
