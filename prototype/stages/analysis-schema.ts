import { z } from 'zod';
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const time = z.number().finite().nonnegative();
const id = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
export const analysisConfigSchema = z.object({
  workerVersion: z.union([z.literal(3), z.literal(4)]), chunkSeconds: z.literal(60), modelPath: z.string().min(1), modelSha256: hash,
  workerSha256: hash, ffmpegVersion: z.string().min(1),
  opencvVersion: z.literal('4.13.0'), numpyVersion: z.literal('2.2.6'),
  maxDimension: z.literal(640), faceSampleFps: z.literal(2),
  shotThreshold: z.number().min(1).max(100), silenceNoiseDb: z.number().min(-100).max(-1),
  silenceMinSeconds: z.number().positive().max(10), faceScoreThreshold: z.number().min(.1).max(1),
  faceNmsThreshold: z.number().positive().max(1), maxFaces: z.literal(20), threads: z.literal(2),
}).strict();
export const analysisRequestSchema = z.object({
  schemaVersion: z.literal(1), stage: z.literal('analysis'), jobId: id, inputId: id,
  inputPath: z.string().min(1).max(4096), inputSha256: hash, sourceSha256: hash,
  transcriptSha256: hash, durationSeconds: time.positive().max(5400), config: analysisConfigSchema,
}).strict();
const interval = z.object({start: time, end: time}).strict();
const face = z.object({x: z.number().min(0).max(1), y: z.number().min(0).max(1),
  width: z.number().positive().max(1), height: z.number().positive().max(1),
  confidence: z.number().min(0).max(1)}).strict();
export const analysisResultSchema = analysisRequestSchema.omit({inputPath: true}).extend({
  media: z.object({width: z.number().int().positive(), height: z.number().int().positive(),
    sampleWidth: z.number().int().positive().max(640), sampleHeight: z.number().int().positive().max(640),
    audioPresent: z.boolean(), sourceOriginSeconds: z.number().finite(), videoEndSeconds: time.positive().optional()}).strict(),
  shots: z.array(interval.extend({cutScore: z.number().min(0).max(100).nullable()})).min(1),
  silences: z.array(interval),
  faceSamples: z.array(z.object({time, faces: z.array(face).max(20), truncated: z.boolean()}).strict()).min(1),
  metrics: z.object({elapsedSeconds: time, mediaPassSeconds: time, faceInferenceSeconds: time,
    cpuSeconds: time, gpuSeconds: z.literal(0), billedUSD: z.null(), sampleCount: z.number().int().positive(),
    samplesWithFaces: z.number().int().nonnegative()}).strict(),
  runtime: z.record(z.string(), z.string().min(1)),
}).strict().superRefine((result, ctx) => {
  const fail = (message: string) => ctx.addIssue({code: 'custom', message});
  const videoEnd = result.media.videoEndSeconds ?? result.durationSeconds;
  if (videoEnd > result.durationSeconds || (result.config.workerVersion === 4 && result.media.videoEndSeconds === undefined)) {
    fail('Analysis must record valid video coverage separately from source duration.');
  }
  let end = 0;
  for (const [index, shot] of result.shots.entries()) {
    if (shot.start !== end || shot.end <= shot.start || shot.end > result.durationSeconds
      || (index === 0 ? shot.cutScore !== null : shot.cutScore === null)) fail('Shots must partition the entire source without gaps.');
    end = shot.end;
  }
  if (end !== result.durationSeconds) fail('Shot coverage must reach source end.');
  end = -1;
  for (const silence of result.silences) {
    if (silence.start < end || silence.end <= silence.start || silence.end > result.durationSeconds) fail('Silence order or bounds are invalid.');
    end = silence.end;
  }
  let last = -1, withFaces = 0;
  for (const sample of result.faceSamples) {
    if (sample.time <= last || sample.time >= videoEnd) fail('Face sample order or bounds are invalid.');
    if (last >= 0 && sample.time - last > 1 / result.config.faceSampleFps + .001) fail('Face sampling has an unexplained gap.');
    last = sample.time;
    if (sample.faces.length) withFaces++;
    for (const box of sample.faces) if (box.x + box.width > 1.000001 || box.y + box.height > 1.000001
      || box.confidence < result.config.faceScoreThreshold) fail('Face box or confidence is invalid.');
  }
  if (result.faceSamples[0]!.time > .001 || videoEnd - last > 1 / result.config.faceSampleFps + .5) fail('Face sampling must cover the available video timeline.');
  if (result.metrics.sampleCount !== result.faceSamples.length || result.metrics.samplesWithFaces !== withFaces) fail('Face coverage counts differ from samples.');
  if (result.metrics.faceInferenceSeconds > result.metrics.mediaPassSeconds + .1
    || result.metrics.mediaPassSeconds > result.metrics.elapsedSeconds + .1) fail('Stage measurements are inconsistent.');
});
export type AnalysisRequest = z.infer<typeof analysisRequestSchema>;
export type AnalysisResult = z.infer<typeof analysisResultSchema>;
export function validateAnalysis(value: unknown, request: AnalysisRequest): AnalysisResult {
  const result = analysisResultSchema.parse(value);
  for (const key of ['jobId', 'inputId', 'inputSha256', 'sourceSha256', 'transcriptSha256', 'durationSeconds'] as const) {
    if (result[key] !== request[key]) throw new Error('Analysis identity differs from the requested source/transcript.');
  }
  if (JSON.stringify(result.config) !== JSON.stringify(request.config)) throw new Error('Analysis configuration differs from the request.');
  return result;
}
