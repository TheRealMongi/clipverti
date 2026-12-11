import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checksum } from './transcribe.ts';
import { importDeepgram, normalizeDeepgram } from './deepgram.ts';
import { requestDeepgram } from './deepgram-request.ts';

function fixture() {
  const request = {inputId: 'sample', sourceSha256: 'b'.repeat(64), audioSha256: 'a'.repeat(64),
    sourceDurationSeconds: 1800, sourceOffsetSeconds: 60, audioDurationSeconds: 120,
    options: {model: 'nova-3', language: 'en', diarize_model: 'v2', punctuate: true, utterances: true}};
  const response = {metadata: {request_id: '01a1474e-8895-7b50-9d87-b8877e2608eb', sha256: request.audioSha256,
    duration: 120, channels: 1, models: ['model-id'], model_info: {'model-id': {name: 'general-nova-3', version: 'test', arch: 'nova-3'}},
    diarize_info: {arch: 'v2'}}, results: {channels: [{alternatives: [{transcript: 'Hello there.', words: [
      {word: 'hello', start: 0, end: .4, confidence: .9, speaker: 0},
      {word: 'there', punctuated_word: 'there.', start: 119.8, end: 121.18, confidence: .8, speaker: 1},
    ]}]}]}};
  return {request, response};
}

describe('Deepgram saved-response boundary', () => {
  it('keeps source offsets, speaker zero and exact boundary exceptions without clamping', () => {
    const {request, response} = fixture();
    const result = normalizeDeepgram(response, request, 'c'.repeat(64));
    expect(result.words[0]).toMatchObject({start: 60, end: 60.4, speaker: 'SPEAKER_00'});
    expect(result.words[1]).toMatchObject({text: 'there.', start: null, end: null, alignment: 'unaligned'});
    expect(result.reviewIssues).toEqual([{wordIndex: 1, reason: 'invalid_audio_bounds', rawStart: 119.8, rawEnd: 121.18}]);
    expect(response.results.channels[0]!.alternatives[0]!.words[1]!.end).toBe(121.18);
    expect(result.qualityStatus).toBe('needs_review');
    expect(result.metrics.gpuSeconds).toBeNull();
  });

  it('rejects wrong input, duration, model provenance, channels and nonfinite timings', () => {
    const {request, response} = fixture();
    for (const invalid of [
      {...response, metadata: {...response.metadata, sha256: 'd'.repeat(64)}},
      {...response, metadata: {...response.metadata, duration: 121}},
      {...response, metadata: {...response.metadata, models: ['unknown']}},
      {...response, metadata: {...response.metadata, channels: 2}},
      {...response, metadata: {...response.metadata, diarize_info: {arch: 'v1'}}},
    ]) expect(() => normalizeDeepgram(invalid, request, 'c'.repeat(64))).toThrow();
    response.results.channels[0]!.alternatives[0]!.words[0]!.start = NaN;
    expect(() => normalizeDeepgram(response, request, 'c'.repeat(64))).toThrow();
    expect(() => normalizeDeepgram(fixture().response, {...request, sourceOffsetSeconds: 1700}, 'c'.repeat(64))).toThrow();
  });

  it('flags missing speakers and out-of-order or nonpositive timing instead of inventing values', () => {
    const {request, response} = fixture();
    const words = response.results.channels[0]!.alternatives[0]!.words;
    words[0]!.start = 10; words[0]!.end = 11;
    words[1]!.start = 5; words[1]!.end = 6;
    Reflect.deleteProperty(words[0]!, 'speaker');
    const r = normalizeDeepgram(response, request, 'c'.repeat(64));
    expect(r.words[0]!.speaker).toBeNull();
    expect(r.reviewIssues[0]!.reason).toBe('out_of_order');
    expect(r.metrics.unassignedSpeakerCount).toBe(1);
    words[1]!.start = 10; words[1]!.end = 10;
    expect(normalizeDeepgram(response, request, 'c'.repeat(64)).words[1]!.alignment).toBe('unaligned');
  });

  it('allows container duration rounding but never emits word timing beyond the video', () => {
    const {request, response} = fixture();
    request.sourceDurationSeconds = 179.999966;
    const words = response.results.channels[0]!.alternatives[0]!.words;
    words[1]!.start = 119; words[1]!.end = 120;
    const result = normalizeDeepgram(response, request, 'c'.repeat(64));
    expect(result.words[1]!.end).toBeNull();
    expect(result.reviewIssues[0]!.reason).toBe('invalid_audio_bounds');
    expect(() => normalizeDeepgram(response, {...request, sourceDurationSeconds: 179.99}, 'c'.repeat(64))).toThrow();
  });
});

const folders: string[] = [];
afterEach(async () => {for (const folder of folders.splice(0)) await rm(folder, {recursive: true, force: true});});

it('verifies actual audio, reuses identical imports and preserves conflicting evidence', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'clipverti-deepgram-')); folders.push(folder);
  const audio = join(folder, 'audio.wav'), raw = join(folder, 'raw.json'), output = join(folder, 'import.json');
  await writeFile(audio, 'fixture');
  const {request, response} = fixture(); request.audioSha256 = await checksum(audio); response.metadata.sha256 = request.audioSha256;
  await writeFile(raw, JSON.stringify(response));
  const imported = await importDeepgram(raw, audio, request, output);
  expect(await importDeepgram(raw, audio, request, output)).toEqual(imported);
  await writeFile(output, 'existing evidence');
  await expect(importDeepgram(raw, audio, request, output)).rejects.toThrow('different artifact');
  expect(await readFile(output, 'utf8')).toBe('existing evidence');
  await writeFile(audio, 'changed');
  await expect(importDeepgram(raw, audio, request, output)).rejects.toThrow('audio has changed');
});

it('recovers saved API output and blocks uncertain or corrupt attempts without another request', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'clipverti-deepgram-request-')); folders.push(folder);
  const audio = join(folder, 'audio.wav'), prefix = join(folder, 'run');
  await writeFile(audio, 'fixture');
  const {request, response} = fixture(); request.audioSha256 = await checksum(audio); response.metadata.sha256 = request.audioSha256;
  await writeFile(`${prefix}.attempt.json`, '{"status":"submission_started"}');
  await expect(requestDeepgram(request, audio, prefix)).rejects.toThrow('attempt already exists');
  await writeFile(`${prefix}.response.json`, JSON.stringify(response));
  const recovered = await requestDeepgram(request, audio, prefix);
  expect(recovered.metrics.wordCount).toBe(2);
  expect(JSON.parse(await readFile(`${prefix}.normalized.json`, 'utf8'))).toEqual(recovered);
  expect(await readFile(`${prefix}.attempt.json`, 'utf8')).toBe('{"status":"submission_started"}');
  await writeFile(`${prefix}.response.json`, '{partial');
  await expect(requestDeepgram(request, audio, prefix)).rejects.toThrow();
  expect(await readFile(`${prefix}.attempt.json`, 'utf8')).toBe('{"status":"submission_started"}');
});
