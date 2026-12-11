import { spawn } from 'node:child_process';
import { mkdir, readFile, readdir, rmdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { publishTranscript } from './transcript-corpus.ts';
import { checksum } from './transcription-input.ts';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const tokenizerSha256 = '0614fe83cadab421296e664e1f48f4261fa8fef6e03e63bb75c20f38e37d07d3';
async function nativeTokenCounts(bodies: unknown[]): Promise<number[]> {
  return new Promise((accept, reject) => {
    const child = spawn(process.env.PYTHON_BIN ?? resolve(root, 'prototype/.venv/bin/python'),
      [resolve(root, 'prototype/stages/selection-tokens.py')], {stdio: ['pipe', 'pipe', 'pipe'], shell: false});
    let output = '', diagnostic = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), 30_000);
    child.stdout.on('data', (b: Buffer) => {output += b.toString(); if (output.length > 100_000) child.kill('SIGKILL');});
    child.stderr.on('data', (b: Buffer) => {diagnostic = (diagnostic + b.toString()).slice(-1000);});
    child.on('error', reject); child.stdin.on('error', reject);
    child.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`Local selection token counting failed: ${diagnostic}`));
      try {
        const counts = z.array(z.number().int().nonnegative()).length(bodies.length).parse(JSON.parse(output));
        accept(counts);
      } catch {reject(new Error('Invalid selection token counts.'));}
    });
    child.stdin.end(JSON.stringify(bodies.map(body => JSON.stringify(body))));
  });
}
export async function countRequestTokens(bodies: unknown[]): Promise<number[]> {
  if (await checksum(resolve(root, 'prototype/.model-cache/selection/tokenizer.json')) !== tokenizerSha256) throw new Error('Selection tokenizer changed.');
  const workerSha256 = await checksum(resolve(root, 'prototype/stages/selection-tokens.py'));
  const folder = resolve(root, 'prototype/outputs/selection-token-counts');
  await mkdir(folder, {recursive: true, mode: 0o700});
  const counts: number[] = [], missing: number[] = [];
  const keys = bodies.map(body => createHash('sha256').update(JSON.stringify({tokenizerSha256, workerSha256, body})).digest('hex'));
  for (let i = 0; i < bodies.length; i++) {
    try {
      const record = z.object({key: z.string(), count: z.number().int().nonnegative()}).strict()
        .parse(JSON.parse(await readFile(resolve(folder, `${keys[i]}.json`), 'utf8')));
      if (record.key !== keys[i]) throw new Error('Token-count cache identity differs.');
      counts[i] = record.count;
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') missing.push(i);
      else throw error;
    }
  }
  if (missing.length) {
    const computed = await nativeTokenCounts(missing.map(i => bodies[i]));
    for (const [index, original] of missing.entries()) {
      counts[original] = computed[index]!;
      await publishTranscript(resolve(folder, `${keys[original]}.json`), {key: keys[original], count: computed[index]});
    }
  }
  return counts;
}
const reservationSchema = z.object({requestSha256: z.string().regex(/^[a-f0-9]{64}$/),
  reservedAt: z.number().finite().nonnegative(), budget: z.number().int().positive().max(8000), responsePath: z.string()}).strict();
export type Reservation = z.infer<typeof reservationSchema>;
export async function reusableSelectionResponse(requestSha256: string,
  folder = resolve(root, 'prototype/outputs/selection-rate')): Promise<unknown | undefined> {
  let names: string[];
  try {names = await readdir(folder);} catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  }
  const matches: {response: Record<string, unknown>; time: number}[] = [];
  for (const name of names) if (name.endsWith('.json')) {
    const reservation = reservationSchema.parse(JSON.parse(await readFile(resolve(folder, name), 'utf8')));
    if (reservation.requestSha256 !== requestSha256) continue;
    try {
      const response = JSON.parse(await readFile(reservation.responsePath, 'utf8')) as Record<string, unknown>;
      if (response.requestSha256 !== requestSha256 || typeof response.text !== 'string'
        || createHash('sha256').update(response.text).digest('hex') !== response.responseSha256) throw new Error('Reusable provider evidence checksum differs.');
      matches.push({response, time: reservation.reservedAt});
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    }
  }
  matches.sort((a, b) => Number(b.response.status === 200) - Number(a.response.status === 200) || b.time - a.time);
  return matches[0]?.response;
}
export type RejectionRetry = {responsePath: string; sha256: string; headersPath: string; headersSha256: string};
export type UnknownOutcomeRetry = {requestSha256:string;intentPath:string;intentSha256:string;
  originalResponsePath:string;approvalPath:string;approvalSha256:string};
export async function verifyUnknownOutcomeRetry(proof:UnknownOutcomeRetry,requestSha256:string,newResponsePath:string){
  const bytes=await readFile(proof.intentPath),approvalBytes=await readFile(proof.approvalPath);
  const digest=(value:Uint8Array|string)=>createHash('sha256').update(value).digest('hex');
  if(digest(bytes)!==proof.intentSha256||digest(approvalBytes)!==proof.approvalSha256||proof.requestSha256!==requestSha256)
    throw Error('Unknown-outcome replay evidence checksum differs.');
  const intent=z.object({requestSha256:z.literal(requestSha256),body:z.unknown()}).passthrough().parse(JSON.parse(bytes.toString()));
  if(digest(JSON.stringify(intent.body))!==requestSha256)throw Error('Unknown-outcome replay body differs.');
  z.object({schemaVersion:z.literal(1),stage:z.literal('authorised_unknown_outcome_replay'),approved:z.literal(true),
    approvedBy:z.literal('owner'),approvedAt:z.iso.datetime(),requestSha256:z.literal(requestSha256),
    originalIntentPath:z.literal(resolve(proof.intentPath)),originalIntentSha256:z.literal(proof.intentSha256),
    originalResponsePath:z.literal(resolve(proof.originalResponsePath)),originalManifestSha256:z.string().regex(/^[a-f0-9]{64}$/),
    maxReplays:z.literal(1),cumulativeMaxCalls:z.literal(32),cumulativeCeilingNanodollars:z.literal(750_000_000)
  }).strict().parse(JSON.parse(approvalBytes.toString()));
  if(resolve(newResponsePath)===resolve(proof.originalResponsePath))throw Error('Replay cannot overwrite the original unknown outcome.');
  try{await readFile(proof.originalResponsePath);throw Error('Original response now exists; reconcile it before replay.');}
  catch(error){if(!(error instanceof Error&&'code'in error&&error.code==='ENOENT'))throw error;}
}
/** Only a saved, checksum-bound quota rejection can authorize explicit replay. */
export async function rejectedRetryNotBefore(proof: RejectionRetry, requestSha256: string): Promise<number> {
  if (await checksum(proof.responsePath) !== proof.sha256 || await checksum(proof.headersPath) !== proof.headersSha256) throw new Error('Rejected request evidence changed.');
  const response = z.object({requestSha256: z.literal(requestSha256), status: z.literal(429), text: z.string(),
    responseSha256: z.string(), elapsedSeconds: z.number().nonnegative(), receivedAt: z.number().finite().nonnegative()}).strict()
    .parse(JSON.parse(await readFile(proof.responsePath, 'utf8')));
  if (createHash('sha256').update(response.text).digest('hex') !== response.responseSha256
    || (JSON.parse(response.text) as {error?: {code?: string}}).error?.code !== 'rate_limit_exceeded') throw new Error('Not a verified quota rejection.');
  const headers = await readFile(proof.headersPath, 'utf8');
  const delay = headers.match(/^retry-after:\s*(\d+)\s*$/im)?.[1];
  const date = Date.parse(headers.match(/^date:\s*(.+)$/im)?.[1] ?? '');
  if (!/^HTTP\/\S+ 429\b/m.test(headers) || delay === undefined || !Number.isFinite(date) || !Number.isSafeInteger(Number(delay))) throw new Error('Missing quota retry hint.');
  return Math.max(date, response.receivedAt) + Number(delay) * 1000;
}
export function nextAllowedAt(records: {time: number; tokens: number}[], budget: number, now: number, free = false): number {
  if (!Number.isSafeInteger(budget) || budget <= 0 || budget > 8000) throw new Error('Request exceeds the 8K token allowance.');
  // Pace Groq locally per minute. Daily exhaustion is enforced by provider HTTP responses;
  // a rolling-day sum incorrectly treats continuously restored allowance as unavailable.
  let next = now;
  for (const [window, tokens, requests] of (free ? [[61_000, Number.MAX_SAFE_INTEGER, 20], [86_401_000, Number.MAX_SAFE_INTEGER, 50]] : [[61_000, 8000, 30]])) {
    const recent = records.filter(r => r.time + window! > now).sort((a, b) => a.time - b.time);
    let used = recent.reduce((n, r) => n + r.tokens, 0), count = recent.length;
    for (const record of recent) {
      if (used + budget <= tokens! && count + 1 <= requests!) break;
      next = Math.max(next, record.time + window!); used -= record.tokens; count--;
    }
  }
  return next;
}
export async function reserveSelectionRequest(requestSha256: string, budget: number, responsePath: string,
  folder = resolve(root, 'prototype/outputs/selection-rate'), now = Date.now(), free = false, rejectionRetry?: RejectionRetry,
  unknownRetry?:UnknownOutcomeRetry) {
  await mkdir(folder, {recursive: true, mode: 0o700});
  const lock = resolve(folder, '.lock');
  try {await mkdir(lock, {mode: 0o700});} catch {throw new Error('Selection rate accounting is locked; inspect the active invocation before recovery.');}
  try {
    const existing: Reservation[] = [];
    for (const name of await readdir(folder)) if (name.endsWith('.json')) {
      existing.push(reservationSchema.parse(JSON.parse(await readFile(resolve(folder, name), 'utf8'))));
    }
    const own = existing.filter(r => r.requestSha256 === requestSha256).sort((a, b) => b.reservedAt - a.reservedAt)[0];
    if(unknownRetry){
      if(free||rejectionRetry||!own||own.responsePath!==resolve(unknownRetry.originalResponsePath)||own.budget!==budget)
        throw Error('Unknown-outcome replay rate reservation differs.');
      await verifyUnknownOutcomeRetry(unknownRetry,requestSha256,responsePath);
    }
    if (rejectionRetry) {
      if (free || !own || own.budget !== budget || own.responsePath !== rejectionRetry.responsePath || responsePath === own.responsePath) throw new Error('Rejected retry reservation identity differs.');
      const notBefore = await rejectedRetryNotBefore(rejectionRetry, requestSha256);
      if (now < notBefore) return {ready: false, retryAt: notBefore};
    }
    if (own) {
      if (own.budget !== budget || (own.responsePath !== responsePath && !rejectionRetry&&!unknownRetry)) throw new Error('Rate reservation identity differs.');
      if (now - own.reservedAt < 61_000 && !rejectionRetry&&!unknownRetry) return {ready: true, retryAt: now};
    }
    const records = [];
    for (const reservation of existing) {
      let tokens = reservation.budget, time = reservation.reservedAt;
      try {
        const response = JSON.parse(await readFile(reservation.responsePath, 'utf8')) as Record<string, unknown>;
        if (response.requestSha256 !== reservation.requestSha256 || typeof response.text !== 'string'
          || createHash('sha256').update(response.text).digest('hex') !== response.responseSha256) throw new Error('Invalid response');
        const raw = JSON.parse(response.text) as {usage?: {total_tokens?: number}};
        const actual = raw.usage?.total_tokens;
        if (Number.isSafeInteger(actual) && actual! >= 0) tokens = actual!;
        // Keep the conservative reservation if the request outcome or usage is unavailable.
        if (typeof response.receivedAt === 'number') time = Math.max(time, response.receivedAt);
      } catch (error) {
        if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
          // A malformed response cannot reduce its token reservation.
          tokens = reservation.budget;
        }
      }
      records.push({time, tokens: free ? 1 : tokens});
    }
    const retryAt = nextAllowedAt(records, budget, now, free);
    if (retryAt > now) return {ready: false, retryAt};
    const record = reservationSchema.parse({requestSha256, reservedAt: now, budget, responsePath});
    await publishTranscript(resolve(folder, `${requestSha256}-${now}.json`), record);
    return {ready: true, retryAt: now};
  } finally {await rmdir(lock);}
}

// A conservative LOCAL scheduling policy, not a claim about the account's live quota/reset.
// Free-model allowance is shared across models; changing models cannot evade this ledger.
export async function reserveFreeRequest(requestSha256: string, responsePath: string,
  folder = resolve(root, 'prototype/outputs/selection-rate-openrouter'), now = Date.now()) {
  return reserveSelectionRequest(requestSha256, 1, responsePath, folder, now, true);
}
