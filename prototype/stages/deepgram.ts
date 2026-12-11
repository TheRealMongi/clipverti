import { createHash, randomUUID } from 'node:crypto';
import { link, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { checksum } from './transcription-input.ts';

const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const seconds = z.number().finite().nonnegative();
const probability = z.number().finite().min(0).max(1);
const providerWord = z.object({
  word: z.string().trim().min(1), punctuated_word: z.string().trim().min(1).optional(),
  start: z.number().finite(), end: z.number().finite(), confidence: probability,
  speaker: z.number().int().nonnegative().optional(), speaker_confidence: probability.optional(),
});

// Provider additions are allowed; every field consumed by the adapter is validated.
const responseSchema = z.object({
  metadata: z.object({
    request_id: z.string().uuid(), sha256, duration: seconds.positive(), channels: z.literal(1),
    models: z.array(z.string()).min(1),
    model_info: z.record(z.string(), z.object({name: z.string().min(1), version: z.string().min(1), arch: z.literal('nova-3')})),
    diarize_info: z.object({arch: z.string().min(1)}),
  }),
  results: z.object({channels: z.array(z.object({
    alternatives: z.array(z.object({transcript: z.string().min(1), words: z.array(providerWord).min(1)})).length(1),
  })).length(1)}),
});

export const deepgramImportRequestSchema = z.object({
  inputId: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),
  sourceSha256: sha256, audioSha256: sha256,
  sourceDurationSeconds: seconds.positive().max(5400),
  sourceOffsetSeconds: seconds,
  audioDurationSeconds: seconds.positive().max(5400),
  options: z.object({model: z.literal('nova-3'), language: z.literal('en'),
    diarize_model: z.enum(['latest', 'v1', 'v2']), punctuate: z.literal(true), utterances: z.literal(true)}).strict(),
}).strict().superRefine((request, ctx) => {
  // Container and sample-count durations may differ by sub-millisecond rounding.
  if (request.sourceOffsetSeconds + request.audioDurationSeconds > request.sourceDurationSeconds + 0.001) {
    ctx.addIssue({code: 'custom', message: 'The audio interval exceeds its source video.'});
  }
});
type ImportRequest = z.infer<typeof deepgramImportRequestSchema>;

/** Normalize saved responses without API calls, fabricated timings, or model-name substitution. */
export function normalizeDeepgram(value: unknown, requestValue: unknown, rawResponseSha256: string) {
  const request = deepgramImportRequestSchema.parse(requestValue);
  const rawHash = sha256.parse(rawResponseSha256);
  const response = responseSchema.parse(value);
  if (response.metadata.sha256 !== request.audioSha256) throw new Error('Deepgram response belongs to different audio.');
  if (Math.abs(response.metadata.duration - request.audioDurationSeconds) > 0.01) throw new Error('Deepgram audio duration does not match the measured input.');
  if (response.metadata.models.some(model => !response.metadata.model_info[model])) throw new Error('Deepgram model provenance is incomplete.');
  if (request.options.diarize_model !== 'latest' && response.metadata.diarize_info.arch !== request.options.diarize_model) {
    throw new Error('Deepgram used a different diarization version.');
  }
  const alternative = response.results.channels[0]!.alternatives[0]!;
  const reviewIssues: {wordIndex: number; reason: string; rawStart: number; rawEnd: number}[] = [];
  let previousStart = -Infinity;
  const words = alternative.words.map((word, wordIndex) => {
    let reason: string | undefined;
    if (word.start < 0 || word.end > Math.min(request.audioDurationSeconds, request.sourceDurationSeconds - request.sourceOffsetSeconds) || word.end <= word.start) reason = 'invalid_audio_bounds';
    else if (word.start < previousStart) reason = 'out_of_order';
    previousStart = Math.max(previousStart, word.start);
    if (reason) reviewIssues.push({wordIndex, reason, rawStart: word.start, rawEnd: word.end});
    return {
      text: word.punctuated_word ?? word.word,
      start: reason ? null : word.start + request.sourceOffsetSeconds,
      end: reason ? null : word.end + request.sourceOffsetSeconds,
      alignment: reason ? 'unaligned' as const : 'aligned' as const,
      speaker: word.speaker === undefined ? null : `SPEAKER_${String(word.speaker).padStart(2, '0')}`,
      confidence: word.confidence, speakerConfidence: word.speaker_confidence ?? null,
    };
  });
  const unalignedWordCount = words.filter(word => word.alignment === 'unaligned').length;
  const unassignedSpeakerCount = words.filter(word => word.speaker === null).length;
  return {
    schemaVersion: 1 as const, stage: 'transcription' as const, provider: 'deepgram' as const,
    adapterVersion: 1 as const, ...request, rawResponseSha256: rawHash,
    requestId: response.metadata.request_id, returnedModelInfo: response.metadata.model_info,
    returnedDiarizeInfo: response.metadata.diarize_info,
    language: 'en' as const, text: alternative.transcript, words, reviewIssues,
    qualityStatus: unalignedWordCount || unassignedSpeakerCount ? 'needs_review' as const : 'complete' as const,
    metrics: {audioMinutes: request.audioDurationSeconds / 60, wordCount: words.length,
      unalignedWordCount, unassignedSpeakerCount,
      // A hosted API response does not measure the provider's GPU time or an itemised bill.
      gpuSeconds: null, processingSeconds: null, billedUSD: null},
  };
}

/** Imported artifacts live separately from WhisperX results and cannot collide with their cache. */
export async function importDeepgram(responsePath: string, audioPath: string, requestValue: unknown, outputPath: string) {
  const request = deepgramImportRequestSchema.parse(requestValue);
  if (await checksum(audioPath) !== request.audioSha256) throw new Error('The uploaded audio has changed.');
  const info = await stat(responsePath);
  if (!info.isFile() || info.size > 64 * 1024 * 1024) throw new Error('Choose a response JSON file below 64 MB.');
  const bytes = await readFile(responsePath);
  const hash = createHash('sha256').update(bytes).digest('hex');
  const json: unknown = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
  const result = normalizeDeepgram(json, request, hash);
  const serialized = JSON.stringify(result, null, 2) + '\n';
  // Publish complete bytes atomically without replacing an existing artifact.
  const temporary = `${outputPath}.${randomUUID()}.partial`;
  await writeFile(temporary, serialized, {flag: 'wx', mode: 0o600});
  try {
    try { await link(temporary, outputPath); }
    catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error;
      if (await readFile(outputPath, 'utf8') !== serialized) throw new Error('The import destination contains a different artifact.');
    }
  } finally { await unlink(temporary); }
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [requestPath, responsePath, audioPath, outputPath] = process.argv.slice(2);
    if (!requestPath || !responsePath || !audioPath || !outputPath || process.argv.length !== 6) {
      throw new Error('Usage: node stages/deepgram.ts REQUEST.json RESPONSE.json AUDIO OUTPUT.json');
    }
    const result = await importDeepgram(responsePath, audioPath, JSON.parse(await readFile(requestPath, 'utf8')) as unknown, outputPath);
    console.log(JSON.stringify({inputId: result.inputId, ...result.metrics, qualityStatus: result.qualityStatus}));
  } catch {
    console.error('Deepgram import failed. Check the request, audio checksum, response format and output path; existing files are preserved.');
    process.exitCode = 1;
  }
}
