import { z } from 'zod';
import { analysisResultSchema } from './analysis-schema.ts';
const time = z.number().finite().nonnegative();
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const reframeConfigSchema = z.object({workerVersion: z.literal(1), workerSha256: hash, pythonVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
  faceMargin: z.number().min(0).max(.5), maxPanPerSecond: z.number().positive().max(1),
  smoothingSeconds: z.number().positive().max(3), maxObservationAgeSeconds: z.number().positive().max(.501),
  reacquireObservations: z.number().int().min(2).max(5), minConfidence: z.number().min(.8).max(1),
  minCropRunSeconds: z.number().finite().min(.5).max(5).optional()}).strict();
export const reframeRequestSchema = z.object({schemaVersion: z.literal(1), stage: z.literal('reframing'),
  inputId: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/), sourceSha256: hash, analysisSha256: hash,
  snappingSha256: hash, transcriptSha256: hash, durationSeconds: time.positive().max(5400), config: reframeConfigSchema,
  media: analysisResultSchema.shape.media, shots: analysisResultSchema.shape.shots,
  faceSamples: analysisResultSchema.shape.faceSamples,
  clips: z.array(z.object({rank: z.number().int().min(1).max(20), start: time, end: time}).strict()).min(1).max(20),
}).strict().superRefine((v, ctx) => {
  if (v.clips.some(c => c.end > v.durationSeconds || c.end - c.start < 20 || c.end - c.start > 90)
    || new Set(v.clips.map(c => c.rank)).size !== v.clips.length) ctx.addIssue({code: 'custom', message: 'Invalid reframing clip bounds/ranks.'});
  let end = 0;
  for (const shot of v.shots) {
    if (shot.start !== end || shot.end <= shot.start || shot.end > v.durationSeconds) ctx.addIssue({code: 'custom', message: 'Invalid shot timeline.'});
    end = shot.end;
  }
  if (end !== v.durationSeconds) ctx.addIssue({code: 'custom', message: 'Incomplete shot timeline.'});
  let last = -1;
  for (const sample of v.faceSamples) {
    if (sample.time <= last || sample.time >= (v.media.videoEndSeconds ?? v.durationSeconds)) ctx.addIssue({code: 'custom', message: 'Invalid face observation timeline.'});
    last = sample.time;
    for (const face of sample.faces) if (face.x + face.width > 1.000001 || face.y + face.height > 1.000001) ctx.addIssue({code: 'custom', message: 'Invalid source face box.'});
  }
});
const crop = z.object({x: time.max(1), y: time.max(1), width: z.number().positive().max(1), height: z.number().positive().max(1)}).strict();
const face = analysisResultSchema.shape.faceSamples.element.shape.faces.element;
const segment = z.object({start: time, end: time, shotIndex: z.number().int().nonnegative(),
  layout: z.enum(['crop', 'blurred_background', 'unavailable']),
  reason: z.enum(['single_visible_face', 'no_face', 'no_fresh_observation', 'ambiguous_faces', 'face_does_not_fit',
    'pan_not_safe', 'reacquiring', 'interpolation_not_safe', 'video_ended', 'short_crop_run']),
  fromCrop: crop.nullable(), toCrop: crop.nullable(), faceStart: face.nullable(), faceEnd: face.nullable(),
  observationStart: time.nullable(), observationEnd: time.nullable()}).strict();
export const reframeResultSchema = reframeRequestSchema.omit({shots: true, faceSamples: true, clips: true}).extend({
  clips: z.array(z.object({rank: z.number().int().min(1).max(20), sourceStart: time, sourceEnd: time,
    durationSeconds: time.positive(), segments: z.array(segment).min(1), qualityStatus: z.enum(['ready', 'needs_review'])}).strict()).min(1).max(20),
  interpolation: z.literal('smoothstep_within_shot_only'),
  fallback: z.object({background: z.literal('cover_blur'), foreground: z.literal('contain_full_frame'), blurSigma: z.literal(20)}).strict(),
  subjectBasis: z.literal('single_visible_face_only; no verified audio-speaker identity'),
  runtime: z.object({python: z.string()}).strict(),
  metrics: z.object({elapsedSeconds: time, cpuSeconds: time, gpuSeconds: z.literal(0), billedUSD: z.literal(0)}).strict(),
}).strict();
export type ReframeRequest = z.infer<typeof reframeRequestSchema>;
export type ReframeResult = z.infer<typeof reframeResultSchema>;
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
function criticalFractions(a: z.infer<typeof crop>, b: z.infer<typeof crop>, fa: z.infer<typeof face>, fb: z.infer<typeof face>, margin: number) {
  const ce = (c: z.infer<typeof crop>) => [c.x, c.y, c.x + c.width, c.y + c.height];
  const fe = (f: z.infer<typeof face>) => [f.x - f.width * margin, f.y - f.height * margin, f.x + f.width * (1 + margin), f.y + f.height * (1 + margin)];
  const ca = ce(a), cb = ce(b), left = fe(fa), right = fe(fb);
  const points = new Set([0, 1]);
  for (let i = 0; i < 4; i++) {
    const dc = cb[i]! - ca[i]!, df = right[i]! - left[i]!;
    if (Math.abs(dc) > 1e-15) {
      const discriminant = 1 - 2 * df / (3 * dc);
      if (discriminant >= 0) for (const u of [(1 - Math.sqrt(discriminant)) / 2, (1 + Math.sqrt(discriminant)) / 2]) if (u > 0 && u < 1) points.add(u);
    }
    if (Math.abs(df) > 1e-15) for (const edge of [0, 1]) {
      const u = (edge - left[i]!) / df; if (u > 0 && u < 1) points.add(u);
    }
  }
  return points;
}
export function validateReframe(value: unknown, request: ReframeRequest): ReframeResult {
  const result = reframeResultSchema.parse(value);
  for (const key of ['schemaVersion', 'stage', 'inputId', 'sourceSha256', 'analysisSha256', 'snappingSha256', 'transcriptSha256', 'durationSeconds', 'config', 'media'] as const) {
    if (JSON.stringify(result[key]) !== JSON.stringify(request[key])) throw new Error('Reframing result identity/configuration differs.');
  }
  if (result.runtime.python !== request.config.pythonVersion || result.clips.length !== request.clips.length) throw new Error('Reframing runtime or clip coverage differs.');
  const fail = () => {throw new Error('Reframing geometry, observation or timeline is invalid.');};
  for (const [i, clip] of result.clips.entries()) {
    const input = request.clips[i]!;
    if (clip.rank !== input.rank || clip.sourceStart !== input.start || clip.sourceEnd !== input.end
      || clip.durationSeconds !== input.end - input.start) fail();
    let end = 0, unavailable = false;
    let previous: z.infer<typeof segment> | undefined;
    for (const s of clip.segments) {
      if (s.start !== end || s.end <= s.start || s.end > clip.durationSeconds) fail();
      end = s.end;
      const shot = request.shots[s.shotIndex];
      if (!shot || input.start + s.start < shot.start - 1e-8 || input.start + s.end > shot.end + 1e-8) fail();
      const videoEnd = request.media.videoEndSeconds ?? request.durationSeconds;
      if (s.layout === 'unavailable') {
        if (input.start + s.start < videoEnd - 1e-8 || s.reason !== 'video_ended') fail(); unavailable = true;
      } else if (input.start + s.end > videoEnd + 1e-8) fail();
      if (s.layout !== 'crop') {
        if (s.fromCrop !== null || s.toCrop !== null || s.reason === 'single_visible_face') fail();
        previous = s; continue;
      }
      const a = s.fromCrop, b = s.toCrop, fa = s.faceStart, fb = s.faceEnd;
      if (!a || !b || !fa || !fb || s.observationStart === null || s.observationEnd === null || s.reason !== 'single_visible_face') return fail();
      for (const [f, observedAt] of [[fa, s.observationStart], [fb, s.observationEnd]] as const) {
        const sample = request.faceSamples.find(row => row.time === observedAt);
        if (!sample || sample.truncated || sample.faces.filter(face => face.confidence >= request.config.minConfidence).length !== 1
          || !sample.faces.some(face => JSON.stringify(face) === JSON.stringify(f)) || observedAt < shot!.start) fail();
      }
      if (s.observationStart > input.start + s.start + 1e-8
        || input.start + s.start - s.observationStart > request.config.maxObservationAgeSeconds + 1e-8
        || s.observationEnd > input.start + s.end + 1e-8
        || input.start + s.end - s.observationEnd > request.config.maxObservationAgeSeconds + 1e-8) fail();
      if (s.end - s.start > request.config.maxObservationAgeSeconds + 1e-8) fail();
      if (previous?.layout === 'crop' && previous.shotIndex === s.shotIndex && JSON.stringify(previous.toCrop) !== JSON.stringify(a)) fail();
      if (Math.abs(a.width - b.width) > 1e-9 || Math.abs(a.height - b.height) > 1e-9
        || 1.5 * Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / (s.end - s.start) > request.config.maxPanPerSecond + 1e-8) fail();
      for (const u of criticalFractions(a, b, fa, fb, request.config.faceMargin)) {
        const ease = u * u * (3 - 2 * u);
        const c = {x: mix(a.x, b.x, ease), y: mix(a.y, b.y, ease), width: a.width, height: a.height};
        const f = {x: mix(fa.x, fb.x, u), y: mix(fa.y, fb.y, u), width: mix(fa.width, fb.width, u), height: mix(fa.height, fb.height, u)};
        if (c.x < -1e-9 || c.y < -1e-9 || c.x + c.width > 1 + 1e-9 || c.y + c.height > 1 + 1e-9
          || Math.abs(c.width * request.media.width / (c.height * request.media.height) - 9 / 16) > 1e-8
          || c.x > Math.max(0, f.x - f.width * request.config.faceMargin) + 1e-8
          || c.y > Math.max(0, f.y - f.height * request.config.faceMargin) + 1e-8
          || c.x + c.width < Math.min(1, f.x + f.width * (1 + request.config.faceMargin)) - 1e-8
          || c.y + c.height < Math.min(1, f.y + f.height * (1 + request.config.faceMargin)) - 1e-8) fail();
      }
      previous = s;
    }
    if (end !== clip.durationSeconds || clip.qualityStatus !== (unavailable ? 'needs_review' : 'ready')) fail();
    // Runs span observation/shot segments; only the layout, not interpolation, may span shots.
    for (let first = 0; first < clip.segments.length;) {
      let next = first + 1;
      while (next < clip.segments.length && clip.segments[next]!.layout === clip.segments[first]!.layout) next++;
      if (clip.segments[first]!.layout === 'crop' && request.config.minCropRunSeconds !== undefined
        && clip.segments[next - 1]!.end - clip.segments[first]!.start < request.config.minCropRunSeconds - 1e-8) fail();
      first = next;
    }
    if (clip.segments.some(s => s.reason === 'short_crop_run'
      && (request.config.minCropRunSeconds === undefined || s.layout !== 'blurred_background'))) fail();
  }
  return result;
}
