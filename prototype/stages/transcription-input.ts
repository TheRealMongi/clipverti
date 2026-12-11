import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { z } from 'zod';

const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const fileSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/), path: z.string().min(1), sha256,
  duration_seconds: z.number().finite().positive(), duration_eligible: z.boolean(),
  permission_status: z.string().optional(), permission_record: z.unknown().optional(),
  processing_input: z.string().optional(),
  working_copy: z.object({path: z.string(), sha256}).passthrough().optional(),
}).passthrough();
export const manifestSchema = z.object({permission_record: z.string().min(1), files: z.array(fileSchema)}).passthrough();

export async function checksum(path: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const block of createReadStream(path)) hash.update(block as Buffer);
  return hash.digest('hex');
}
