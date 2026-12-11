import { z } from 'zod';

const time = z.number().finite().nonnegative();
const identity = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const checksum = z.string().regex(/^[a-f0-9]{64}$/);
const speaker = z.string().regex(/^SPEAKER_\d+$/);

export const configSchema = z.object({
  model: z.enum(['small.en', 'medium.en', 'large-v3']),
  alignmentModel: z.literal('WAV2VEC2_ASR_BASE_960H'),
  diarizationModel: z.literal('pyannote/speaker-diarization-community-1'),
  device: z.enum(['cpu', 'cuda']),
  computeType: z.enum(['int8', 'float16']),
  batchSize: z.number().int().min(1).max(64),
  threads: z.number().int().min(1).max(32),
  engineVersion: z.literal('3.8.6'),
}).strict().superRefine((value, ctx) => {
  if (value.device === 'cpu' && value.computeType !== 'int8') {
    ctx.addIssue({ code: 'custom', message: 'CPU transcription requires int8 compute.' });
  }
});

export const deepgramConfigSchema = z.object({
  provider: z.literal('deepgram'), model: z.literal('nova-3'),
  diarizationModel: z.string().min(1), modelVersions: z.record(z.string(), z.string().min(1)),
  adapterVersion: z.literal(1), requestId: z.string().uuid(), rawResponseSha256: checksum,
}).strict();
const pipelineConfigSchema = z.union([configSchema, deepgramConfigSchema]);

export const requestSchema = z.object({
  schemaVersion: z.literal(1),
  stage: z.literal('transcription'),
  jobId: identity,
  inputId: identity,
  inputPath: z.string().min(1).max(4096),
  inputSha256: checksum,
  sourceSha256: checksum,
  durationSeconds: time.min(1800).max(5400),
  config: configSchema,
}).strict();

export const pipelineRequestSchema = requestSchema.extend({config: pipelineConfigSchema});

export const wordSchema = z.object({
  text: z.string().trim().min(1),
  start: time.nullable(),
  end: time.nullable(),
  speaker: speaker.nullable(),
  alignment: z.enum(['aligned', 'unaligned']),
}).strict().superRefine((word, ctx) => {
  if (word.alignment === 'aligned') {
    if (word.start === null || word.end === null || word.end <= word.start) {
      ctx.addIssue({ code: 'custom', message: 'Aligned words need positive-duration model timings.' });
    }
  } else if (word.start !== null || word.end !== null) {
    ctx.addIssue({ code: 'custom', message: 'Unaligned words must not have invented timings.' });
  }
});

export const transcriptSchema = z.object({
  schemaVersion: z.literal(1),
  stage: z.literal('transcription'),
  jobId: identity,
  inputId: identity,
  inputSha256: checksum,
  sourceSha256: checksum,
  durationSeconds: time.min(1800).max(5400),
  language: z.literal('en'),
  config: pipelineConfigSchema,
  segments: z.array(z.object({
    start: time,
    end: time,
    text: z.string().trim().min(1),
    words: z.array(wordSchema).min(1),
  }).strict()).min(1),
  speakerTurns: z.array(z.object({start: time, end: time, speaker}).strict()).min(1),
  reviewedSpeakers: z.array(z.object({speaker, name: z.string().trim().min(1),
    reviewId: z.string().min(1)}).strict()).optional(),
  qualityStatus: z.enum(['complete', 'needs_review']),
  metrics: z.object({
    sourceMinutes: time,
    elapsedSeconds: time,
    extractSeconds: time.nullable(),
    transcribeSeconds: time.nullable(),
    alignSeconds: time.nullable(),
    diarizeSeconds: time.nullable(),
    gpuSeconds: time.nullable(),
    wordCount: z.number().int().positive(),
    unalignedWordCount: z.number().int().nonnegative(),
    unassignedSpeakerCount: z.number().int().nonnegative(),
  }).strict(),
  runtime: z.record(z.string(), z.string().min(1)),
}).strict().superRefine((result, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
  let words = 0, unaligned = 0, unassigned = 0;
  const knownSpeakers = new Set(result.speakerTurns.map(turn => turn.speaker));
  for (const reviewed of result.reviewedSpeakers ?? []) {
    if (knownSpeakers.has(reviewed.speaker)) fail('Reviewed speaker IDs must be distinct from detected IDs and each other.');
    knownSpeakers.add(reviewed.speaker);
  }
  for (const turn of result.speakerTurns) {
    if (turn.end <= turn.start || turn.end > result.durationSeconds + 0.1) fail('Speaker turn is outside the source bounds.');
  }
  let previousStart = -1;
  for (const segment of result.segments) {
    if (segment.start < previousStart || segment.end <= segment.start || segment.end > result.durationSeconds + 0.1) fail('Segment order or bounds are invalid.');
    previousStart = segment.start;
    let previousWordStart = -1;
    for (const word of segment.words) {
      words++;
      if (word.alignment === 'unaligned') unaligned++;
      if (word.speaker === null) unassigned++;
      else if (!knownSpeakers.has(word.speaker)) fail('Word references an undetected speaker.');
      if (word.start !== null && word.end !== null) {
        if (word.start < previousWordStart || word.start < segment.start - 0.1 || word.end > segment.end + 0.1 || word.end > result.durationSeconds + 0.1) fail('Word order or bounds are invalid.');
        previousWordStart = word.start;
      }
    }
  }
  if (words !== result.metrics.wordCount || unaligned !== result.metrics.unalignedWordCount || unassigned !== result.metrics.unassignedSpeakerCount) fail('Quality counts do not match transcript words.');
  if (result.qualityStatus !== (unaligned === 0 && unassigned === 0 ? 'complete' : 'needs_review')) fail('Incomplete model output must be flagged for review.');
  if (Math.abs(result.metrics.sourceMinutes - result.durationSeconds / 60) > 0.001) fail('Source-minute measurement is inconsistent.');
  if ('provider' in result.config) {
    if ([result.metrics.extractSeconds, result.metrics.transcribeSeconds, result.metrics.alignSeconds,
      result.metrics.diarizeSeconds, result.metrics.gpuSeconds].some(value => value !== null)) {
      fail('Hosted API output cannot invent internal stage or GPU measurements.');
    }
  } else {
    if ([result.metrics.extractSeconds, result.metrics.transcribeSeconds, result.metrics.alignSeconds,
      result.metrics.diarizeSeconds, result.metrics.gpuSeconds].some(value => value === null)) fail('Local worker stage measurements are required.');
    if (result.config.device === 'cpu' && result.metrics.gpuSeconds !== 0) fail('A CPU run cannot report GPU time.');
  }
});

export type TranscriptionRequest = z.infer<typeof requestSchema>;
export type PipelineTranscriptionRequest = z.infer<typeof pipelineRequestSchema>;
export type Transcript = z.infer<typeof transcriptSchema>;

export function validateResult(value: unknown, request: PipelineTranscriptionRequest): Transcript {
  const result = transcriptSchema.parse(value);
  for (const key of ['jobId', 'inputId', 'inputSha256', 'sourceSha256', 'durationSeconds'] as const) {
    if (result[key] !== request[key]) throw new Error('The worker result does not match its input.');
  }
  if (JSON.stringify(result.config) !== JSON.stringify(request.config)) throw new Error('The worker used a different processing configuration.');
  return result;
}
