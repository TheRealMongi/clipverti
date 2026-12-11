import { z } from 'zod';

export const clipSchema = z.object({
  start: z.number().finite().nonnegative(), end: z.number().finite().positive(),
  hookLine: z.string().trim().min(1).max(180), rank: z.number().int().min(1).max(20),
}).strict();
export const candidatesSchema = z.object({clips: z.array(clipSchema).min(1).max(20)}).strict();
export type Candidates = z.infer<typeof candidatesSchema>;
export function validateCandidates(value: unknown, duration: number, count: number): Candidates {
  const result = candidatesSchema.parse(value);
  if (result.clips.length !== count) throw new Error('Return the requested number of clips.');
  const ranges = new Set<string>();
  for (const [index, clip] of result.clips.entries()) {
    if (clip.rank !== index + 1) throw new Error('Ranks must be consecutive, best first.');
    if (clip.end > duration || clip.end - clip.start < 20 || clip.end - clip.start > 90) {
      throw new Error('Every clip must be 20–90 seconds within the source.');
    }
    const range = `${clip.start}:${clip.end}`;
    if (ranges.has(range)) throw new Error('Duplicate clips are invalid.');
    ranges.add(range);
  }
  return result;
}

// Basic JSON Schema supports Groq strict mode; cross-field constraints are checked locally.
export const groqCandidateSchema = {
  type: 'object', additionalProperties: false, required: ['clips'], properties: {
    clips: {type: 'array', items: {type: 'object', additionalProperties: false,
      required: ['start', 'end', 'hookLine', 'rank'], properties: {
        start: {type: 'number'}, end: {type: 'number'}, hookLine: {type: 'string'}, rank: {type: 'integer'},
      }}},
  },
};
