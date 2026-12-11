import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { deepgramImportRequestSchema } from './deepgram.ts';
import { requestDeepgram } from './deepgram-request.ts';
import { checksum } from './transcribe.ts';

const path = z.string().min(1).max(4096);
const planSchema = z.object({
  schemaVersion: z.literal(1),
  items: z.array(z.object({
    inputId: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),
    sourcePath: path, requestPath: path, audioPath: path, outputPrefix: path,
  }).strict()).min(1).max(9),
}).strict().superRefine((plan, ctx) => {
  for (const key of ['inputId', 'outputPrefix', 'audioPath'] as const) {
    if (new Set(plan.items.map(item => key === 'inputId' ? item[key] : resolve(item[key]))).size !== plan.items.length) {
      ctx.addIssue({code: 'custom', message: `Duplicate ${key} in the batch plan.`});
    }
  }
});

/** Validate every input before the first paid request. Reviews do not block later inputs. */
export async function runDeepgramBatch(planValue: unknown, submit: typeof requestDeepgram = requestDeepgram) {
  const plan = planSchema.parse(planValue);
  const prepared = [];
  for (const item of plan.items) {
    const request = deepgramImportRequestSchema.parse(JSON.parse(await readFile(item.requestPath, 'utf8')) as unknown);
    if (request.inputId !== item.inputId || request.sourceOffsetSeconds !== 0 || request.sourceDurationSeconds < 1800) {
      throw new Error('Batch input identity or full-video interval does not match its request.');
    }
    if (await checksum(item.sourcePath) !== request.sourceSha256 || await checksum(item.audioPath) !== request.audioSha256) {
      throw new Error('A batch source or prepared audio changed. Recheck preparation before uploading.');
    }
    prepared.push({item, request});
  }
  const summary = [];
  for (const [index, {item, request}] of prepared.entries()) {
    process.stderr.write(`Video ${index + 1}/${prepared.length}: ${item.inputId}. Checking saved output before uploading.\n`);
    const result = await submit(request, item.audioPath, item.outputPrefix);
    const entry = {inputId: result.inputId, qualityStatus: result.qualityStatus, ...result.metrics};
    summary.push(entry);
    process.stdout.write(JSON.stringify(entry) + '\n');
  }
  process.stderr.write('All batch responses saved. Review flagged words after the final video.\n');
  return summary;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 3 || !process.argv[2]) throw new Error('Expected a prepared batch plan JSON.');
    await runDeepgramBatch(JSON.parse(await readFile(process.argv[2], 'utf8')) as unknown);
  } catch {
    console.error('Batch stopped. Saved responses are preserved. Inspect input, credential and attempt files before retrying; no automatic retry was performed.');
    process.exitCode = 1;
  }
}
