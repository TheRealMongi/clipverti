import { afterEach, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checksum, invokeWorker, transcribe } from './transcribe.ts';
import { requestSchema, transcriptSchema, validateResult, type Transcript } from './transcript-schema.ts';

function fixture() {
  const request = requestSchema.parse({
    schemaVersion: 1, stage: 'transcription', jobId: 'test-job', inputId: 'test-input',
    inputPath: '/tmp/input.mp4', inputSha256: 'a'.repeat(64), sourceSha256: 'b'.repeat(64), durationSeconds: 1800,
    config: {model: 'medium.en', alignmentModel: 'WAV2VEC2_ASR_BASE_960H', diarizationModel: 'pyannote/speaker-diarization-community-1', device: 'cpu', computeType: 'int8', batchSize: 4, threads: 4, engineVersion: '3.8.6'},
  });
  const {inputPath: _, ...identity} = request;
  const result: Transcript = {
    ...identity, language: 'en', qualityStatus: 'complete',
    segments: [{start: 0, end: 2, text: 'Hello there.', words: [
      {text: 'Hello', start: .1, end: .5, speaker: 'SPEAKER_00', alignment: 'aligned'},
      {text: 'there.', start: 1, end: 1.5, speaker: 'SPEAKER_00', alignment: 'aligned'},
    ]}],
    speakerTurns: [{start: 0, end: 2, speaker: 'SPEAKER_00'}],
    metrics: {sourceMinutes: 30, elapsedSeconds: 5, extractSeconds: 1, transcribeSeconds: 1, alignSeconds: 1, diarizeSeconds: 1, gpuSeconds: 0, wordCount: 2, unalignedWordCount: 0, unassignedSpeakerCount: 0},
    runtime: {whisperx: '3.8.6'},
  };
  return {request, result};
}

describe('transcription result contract', () => {
  it('accepts measured word timings and detected speakers', () => {
    const {request, result} = fixture();
    expect(validateResult(result, request)).toEqual(result);
  });

  it('rejects results from another input or model configuration', () => {
    const {request, result} = fixture();
    expect(() => validateResult({...result, inputId: 'other'}, request)).toThrow('does not match');
    expect(() => validateResult({...result, config: {...result.config, model: 'small.en'}}, request)).toThrow('different');
  });

  it('rejects nonfinite, reversed, unordered, or out-of-segment word times', () => {
    for (const [start, end] of [[NaN, .5], [.5, .1], [1.6, 2.5], [-1, .5]]) {
      const {result} = fixture();
      Object.assign(result.segments[0]!.words[0]!, {start, end});
      expect(transcriptSchema.safeParse(result).success).toBe(false);
    }
    const {result} = fixture();
    result.segments[0]!.words.reverse();
    expect(transcriptSchema.safeParse(result).success).toBe(false);
  });

  it('retains missing alignment explicitly and prevents a false complete status', () => {
    const {result} = fixture();
    Object.assign(result.segments[0]!.words[0]!, {start: null, end: null, alignment: 'unaligned'});
    result.metrics.unalignedWordCount = 1;
    expect(transcriptSchema.safeParse(result).success).toBe(false);
    result.qualityStatus = 'needs_review';
    expect(transcriptSchema.parse(result).segments[0]!.words[0]!.start).toBeNull();
  });

  it('does not silently assign unknown speakers or hide missing labels', () => {
    const {result} = fixture();
    result.segments[0]!.words[0]!.speaker = 'SPEAKER_99';
    expect(transcriptSchema.safeParse(result).success).toBe(false);
    result.segments[0]!.words[0]!.speaker = null;
    result.metrics.unassignedSpeakerCount = 1;
    expect(transcriptSchema.safeParse(result).success).toBe(false);
    result.qualityStatus = 'needs_review';
    expect(transcriptSchema.safeParse(result).success).toBe(true);
  });

  it('rejects inconsistent cost units and invented CPU GPU time', () => {
    const {result} = fixture();
    result.metrics.sourceMinutes = 1800;
    expect(transcriptSchema.safeParse(result).success).toBe(false);
    result.metrics.sourceMinutes = 30;
    result.metrics.gpuSeconds = 1;
    expect(transcriptSchema.safeParse(result).success).toBe(false);
  });
});

const temporaryDirectories: string[] = [];
afterEach(async () => { for (const path of temporaryDirectories.splice(0)) await rm(path, {recursive: true, force: true}); });

describe('stage artifact reuse', () => {
  it('reuses a validated result but rejects source changes on retry', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'clipverti-test-')); temporaryDirectories.push(folder);
    const input = join(folder, 'source.bin'); await writeFile(input, 'fixture bytes');
    const {request, result} = fixture(); request.inputPath = input; request.inputSha256 = await checksum(input); result.inputSha256 = request.inputSha256;
    const outputDir = join(folder, 'outputs'); await mkdir(outputDir);
    const key = createHash('sha256').update(JSON.stringify(request)).digest('hex');
    await writeFile(join(outputDir, `${request.inputId}-${key}.json`), JSON.stringify(result));
    const options = {python: '/nonexistent-python', outputDir, timeoutMs: 1000};
    expect((await transcribe(request, options)).reused).toBe(true);
    await writeFile(input, 'different fixture bytes');
    await expect(transcribe(request, options)).rejects.toThrow('video changed');
  });

  it('does not overwrite a corrupt cached transcript', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'clipverti-test-')); temporaryDirectories.push(folder);
    const input = join(folder, 'source.bin'); await writeFile(input, 'fixture bytes');
    const {request} = fixture(); request.inputPath = input; request.inputSha256 = await checksum(input);
    const key = createHash('sha256').update(JSON.stringify(request)).digest('hex');
    await writeFile(join(folder, `${request.inputId}-${key}.json`), '{}');
    await expect(transcribe(request, {python: '/nonexistent-python', outputDir: folder, timeoutMs: 1000})).rejects.toThrow('not be silently overwritten');
  });

  it('reports an unavailable Python environment without hanging', async () => {
    await expect(invokeWorker(fixture().request, '/nonexistent-python', 1000)).rejects.toThrow('launch Python');
  });
});
