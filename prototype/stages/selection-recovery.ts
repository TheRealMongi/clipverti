import {readFile, mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {checksum} from './transcription-input.ts';
import {publishTranscript} from './transcript-corpus.ts';
import {countRequestTokens, rejectedRetryNotBefore, reserveSelectionRequest} from './selection-rate.ts';

const sha = (text: string) => createHash('sha256').update(text).digest('hex');
/** Operator-invoked export only: never sends HTTP and never retries an unknown outcome. */
export async function prepareRejectedSelectionRetry(folder: string, attempt: number, headersPath: string,
  options: {rateFolder?: string; now?: number; tokenCounter?: typeof countRequestTokens} = {}) {
  z.number().int().min(1).max(2).parse(attempt);
  const intent = z.object({requestSha256: z.string(), body: z.record(z.string(), z.unknown()), createdAt: z.string()}).strict()
    .parse(JSON.parse(await readFile(resolve(folder, `attempt-${attempt}-intent.json`), 'utf8')));
  if (sha(JSON.stringify(intent.body)) !== intent.requestSha256 || intent.body.model !== 'openai/gpt-oss-120b') throw new Error('Retry request identity or model differs.');
  const responsePath = resolve(folder, `attempt-${attempt}-response.json`);
  const proof = {responsePath, sha256: await checksum(responsePath), headersPath: resolve(headersPath), headersSha256: await checksum(headersPath)};
  const notBefore = await rejectedRetryNotBefore(proof, intent.requestSha256);
  const now = options.now ?? Date.now();
  if (now < notBefore) return {status: 'deferred' as const, retryAt: notBefore};
  const retryFolder = resolve(folder, `explicit-retry-${proof.sha256}`);
  await mkdir(retryFolder, {recursive: true, mode: 0o700});
  // An existing intent is a submission claim, even when its outcome is unknown.
  try {
    await readFile(resolve(retryFolder, 'attempt-1-intent.json'));
    throw new Error('Explicit retry already claimed; inspect its saved outcome, do not resubmit.');
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
  }
  const budget = (await (options.tokenCounter ?? countRequestTokens)([intent.body]))[0]! + 512 + 2048;
  if (budget > 7800) throw new Error('Retry exceeds the selection token budget.');
  const slot = await reserveSelectionRequest(intent.requestSha256, budget, resolve(retryFolder, 'attempt-1-response.json'), options.rateFolder, now, false, proof);
  if (!slot.ready) return {status: 'deferred' as const, retryAt: slot.retryAt};
  await publishTranscript(resolve(retryFolder, 'rejection-proof.json'), {proof, notBefore, requestSha256: intent.requestSha256, originalAttempt: attempt});
  const bodyPath = resolve(retryFolder, 'attempt-1-body.json');
  await publishTranscript(bodyPath, intent.body);
  await publishTranscript(resolve(retryFolder, 'attempt-1-intent.json'), {...intent, createdAt: new Date(now).toISOString()});
  return {status: 'awaiting_external_response' as const, folder: retryFolder, attempt: 1, bodyPath, requestSha256: intent.requestSha256};
}
