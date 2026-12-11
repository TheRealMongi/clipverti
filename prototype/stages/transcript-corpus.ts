import { createHash, randomUUID } from 'node:crypto';
import { link, mkdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { z } from 'zod';
import { deepgramImportRequestSchema, normalizeDeepgram } from './deepgram.ts';
import { checksum, manifestSchema } from './transcription-input.ts';
import { configSchema, pipelineRequestSchema, requestSchema, validateResult, type Transcript } from './transcript-schema.ts';
import { applySpeakerCorrections } from './transcript-review.ts';
import { applyTranscriptAmendments } from './transcript-amendments.ts';

const sha256 = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex');

async function readJson(path: string): Promise<unknown> {
  if ((await stat(path)).size > 64 * 1024 * 1024) throw new Error('Saved transcription data exceeds 64 MB.');
  return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(await readFile(path))) as unknown;
}

/** Publish complete evidence without replacing a conflicting artifact. */
export async function publishTranscript(path: string, value: unknown): Promise<void> {
  const bytes = JSON.stringify(value, null, 2) + '\n';
  const temporary = resolve(dirname(path), `.${randomUUID()}.partial`);
  await writeFile(temporary, bytes, {flag: 'wx', mode: 0o600});
  try {
    try { await link(temporary, path); }
    catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error;
      if (await readFile(path, 'utf8') !== bytes) throw new Error('Existing transcript evidence differs; it was not overwritten.');
    }
  } finally { await unlink(temporary); }
}

/** Convert validated provider words to the shared stage contract without retiming them. */
export function adaptDeepgram(raw: unknown, requestValue: unknown, rawHash: string, audioPath: string, elapsedSeconds: number) {
  const imported = normalizeDeepgram(raw, requestValue, rawHash);
  if (imported.sourceOffsetSeconds !== 0 || Math.abs(imported.sourceDurationSeconds - imported.audioDurationSeconds) > .1) {
    throw new Error('A full-video corpus result cannot use an excerpt.');
  }
  const request = pipelineRequestSchema.parse({
    schemaVersion: 1, stage: 'transcription', jobId: `transcription-${imported.inputId}`,
    inputId: imported.inputId, inputPath: resolve(audioPath), inputSha256: imported.audioSha256,
    sourceSha256: imported.sourceSha256, durationSeconds: imported.sourceDurationSeconds,
    config: {provider: 'deepgram', model: 'nova-3', diarizationModel: imported.returnedDiarizeInfo.arch,
      modelVersions: Object.fromEntries(Object.entries(imported.returnedModelInfo).map(([id, model]) => [id, model.version])),
      adapterVersion: 1, requestId: imported.requestId, rawResponseSha256: imported.rawResponseSha256},
  });
  const words = imported.words.map(({text, start, end, speaker, alignment}) => ({text, start, end, speaker, alignment}));
  // These intervals are individual measured words, not invented continuous speaker activity.
  const speakerTurns = words.flatMap(word => word.speaker !== null && word.start !== null && word.end !== null
    ? [{start: word.start, end: word.end, speaker: word.speaker}] : []);
  const {inputPath: _, ...identity} = request;
  const result = validateResult({
    ...identity, language: 'en', qualityStatus: imported.qualityStatus,
    // The segment is a full-source container; word timing remains the authoritative cut boundary.
    segments: [{start: 0, end: imported.sourceDurationSeconds, text: imported.text, words}], speakerTurns,
    metrics: {sourceMinutes: imported.sourceDurationSeconds / 60, elapsedSeconds,
      extractSeconds: null, transcribeSeconds: null, alignSeconds: null, diarizeSeconds: null, gpuSeconds: null,
      wordCount: imported.metrics.wordCount, unalignedWordCount: imported.metrics.unalignedWordCount,
      unassignedSpeakerCount: imported.metrics.unassignedSpeakerCount},
    runtime: {provider: 'deepgram', adapter: '1', diarizer: imported.returnedDiarizeInfo.arch,
      ...Object.fromEntries(Object.entries(imported.returnedModelInfo).map(([id, model]) => [`model_${id}`, model.version]))},
  }, request);
  return {request, result};
}

const attemptSchema = z.object({
  inputId: z.string(), audioSha256: z.string(), requestId: z.string().uuid(),
  httpStatus: z.literal(200), status: z.literal('response_saved'),
  bytesStreamed: z.number().int().positive(), totalBytes: z.number().int().positive(),
  elapsedSeconds: z.number().finite().nonnegative(),
});

/** Assemble saved full-video results only. This path has no API or Python worker calls. */
export async function assembleSavedCorpus(root: string) {
  const manifest = manifestSchema.parse(await readJson(resolve(root, 'prototype/corpus-manifest.json')));
  const eligible = manifest.files.filter(file => file.duration_eligible);
  if (!eligible.length || new Set(eligible.map(file => file.id)).size !== eligible.length) throw new Error('Corpus IDs must be unique and eligible.');
  const outputDir = resolve(root, 'prototype/outputs/transcripts');
  await mkdir(outputDir, {recursive: true, mode: 0o700});
  const entries = [];
  for (const file of eligible) {
    if (file.permission_status && !file.permission_record) throw new Error('Record corpus permission before assembling results.');
    if (await checksum(resolve(root, file.path)) !== file.sha256) throw new Error(`Original source changed: ${file.id}.`);
    let path: string;
    let result: Transcript;
    if (['LOCAL-10', 'LOCAL-11', 'ADDED-10'].includes(file.id)) {
      const directory = resolve(root, file.id === 'LOCAL-10' ? 'prototype/outputs/deepgram-trial' : 'prototype/outputs/deepgram-corpus');
      const stem = file.id === 'LOCAL-10' ? 'LOCAL-10-small' : file.id;
      const requestPath = resolve(directory, `${stem}-import-request.json`);
      const prefix = resolve(directory, `${stem}-direct`);
      const audioPath = resolve(directory, `${file.id}-small.ogg`);
      const request = deepgramImportRequestSchema.parse(await readJson(requestPath));
      if (request.inputId !== file.id || request.sourceSha256 !== file.sha256 || request.sourceDurationSeconds !== file.duration_seconds
        || await checksum(audioPath) !== request.audioSha256) throw new Error('Saved Deepgram input does not match the corpus.');
      const attempt = attemptSchema.parse(await readJson(`${prefix}.attempt.json`));
      if (attempt.inputId !== file.id || attempt.audioSha256 !== request.audioSha256
        || attempt.bytesStreamed !== attempt.totalBytes || attempt.totalBytes !== (await stat(audioPath)).size) {
        throw new Error('Saved Deepgram attempt does not match the complete audio upload.');
      }
      const rawPath = `${prefix}.response.json`;
      const adapted = adaptDeepgram(await readJson(rawPath), request, await checksum(rawPath), audioPath, attempt.elapsedSeconds);
      if (!('provider' in adapted.result.config) || adapted.result.config.requestId !== attempt.requestId) {
        throw new Error('Saved response and attempt request IDs differ.');
      }
      result = adapted.result;
      path = resolve(outputDir, `${file.id}-${sha256(JSON.stringify(adapted.request))}.json`);
      await publishTranscript(path, result);
    } else {
      const inputPath = resolve(root, file.processing_input ?? file.path);
      const inputSha256 = file.processing_input ? file.working_copy?.sha256 : file.sha256;
      if (!inputSha256 || await checksum(inputPath) !== inputSha256) throw new Error('Local processing input changed.');
      const config = configSchema.parse({model: 'medium.en', alignmentModel: 'WAV2VEC2_ASR_BASE_960H',
        diarizationModel: 'pyannote/speaker-diarization-community-1', device: 'cpu', computeType: 'int8',
        batchSize: 4, threads: 4, engineVersion: '3.8.6'});
      const request = requestSchema.parse({schemaVersion: 1, stage: 'transcription', jobId: `transcription-${file.id}`,
        inputId: file.id, inputPath, inputSha256, sourceSha256: file.sha256, durationSeconds: file.duration_seconds, config});
      path = resolve(outputDir, `${file.id}-${sha256(JSON.stringify(request))}.json`);
      result = validateResult(await readJson(path), request);
    }
    const reviewPath = resolve(root, 'prototype/outputs/reviews', file.id, 'speaker-corrections.json');
    let review: unknown;
    try { review = await readJson(reviewPath); }
    catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    }
    if (review !== undefined) {
      const corrected = applySpeakerCorrections(result, review, await checksum(path));
      path = path.replace(/\.json$/, `-review-${corrected.reviewSha256}.json`);
      result = corrected.result;
      await publishTranscript(path, result);
    }
    let wordReview: unknown;
    try { wordReview = await readJson(resolve(root, 'prototype/outputs/reviews', file.id, 'word-corrections.json')); }
    catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    }
    if (wordReview !== undefined) {
      const corrected = applyTranscriptAmendments(result, wordReview, await checksum(path));
      path = resolve(outputDir, `${file.id}-amend-${corrected.reviewSha256}.json`);
      result = corrected.result;
      await publishTranscript(path, result);
    }
    entries.push({inputId: file.id, provider: 'provider' in result.config ? 'deepgram' : 'whisperx',
      sourceSha256: file.sha256, path, sha256: await checksum(path), qualityStatus: result.qualityStatus, metrics: result.metrics});
  }
  const index = {schemaVersion: 1, stage: 'transcription', entries};
  const indexPath = resolve(outputDir, `corpus-${sha256(JSON.stringify(index))}.json`);
  await publishTranscript(indexPath, index);
  return {indexPath, videos: entries.length, unalignedWords: entries.reduce((n, entry) => n + entry.metrics.unalignedWordCount, 0),
    unassignedSpeakers: entries.reduce((n, entry) => n + entry.metrics.unassignedSpeakerCount, 0)};
}
