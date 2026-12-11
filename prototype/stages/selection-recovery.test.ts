import {mkdtemp, writeFile, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {afterEach, expect, it} from 'vitest';
import {prepareRejectedSelectionRetry} from './selection-recovery.ts';
import {reserveSelectionRequest, reusableSelectionResponse} from './selection-rate.ts';
const folders: string[] = [];
afterEach(async () => {for (const path of folders.splice(0)) await rm(path, {recursive: true, force: true});});
const sha = (text: string) => createHash('sha256').update(text).digest('hex');
async function fixture() {
  const folder = await mkdtemp(join(tmpdir(), 'selection-recovery-')); folders.push(folder);
  const now = Date.parse('2026-10-18T19:15:44Z');
  const body = {model: 'openai/gpt-oss-120b', messages: [{role: 'user', content: 'Exact original request'}]};
  const requestSha256 = sha(JSON.stringify(body)), rateFolder = join(folder, 'rate');
  const responsePath = join(folder, 'attempt-1-response.json');
  await reserveSelectionRequest(requestSha256, 2660, responsePath, rateFolder, now);
  await writeFile(join(folder, 'attempt-1-intent.json'), JSON.stringify({requestSha256, body, createdAt: new Date(now).toISOString()}));
  const text = JSON.stringify({error: {code: 'rate_limit_exceeded'}});
  const rejected = {requestSha256, status: 429, text, responseSha256: sha(text), elapsedSeconds: .3, receivedAt: now + 1000};
  await writeFile(responsePath, JSON.stringify(rejected));
  const headersPath = join(folder, 'headers.txt');
  await writeFile(headersPath, 'HTTP/2 429\r\ndate: Sun, 18 Oct 2026 19:15:44 GMT\r\nretry-after: 818\r\n');
  const options = {rateFolder, now: now + 900_000, tokenCounter: async () => [100]};
  return {folder, now, body, requestSha256, responsePath, rejected, headersPath, options};
}
it('defers until the conservative received-at retry hint without claiming a request', async () => {
  const f = await fixture();
  const result = await prepareRejectedSelectionRetry(f.folder, 1, f.headersPath, {...f.options, now: f.now + 818_000});
  expect(result).toEqual({status: 'deferred', retryAt: f.now + 819_000});
  expect(await readFile(f.responsePath, 'utf8')).toBe(JSON.stringify(f.rejected));
});
it('exports the identical body once, retains rejection, and refuses an unknown retry outcome', async () => {
  const f = await fixture();
  const result = await prepareRejectedSelectionRetry(f.folder, 1, f.headersPath, f.options);
  expect(result.status).toBe('awaiting_external_response');
  if (result.status !== 'awaiting_external_response') throw Error('No export');
  expect(JSON.parse(await readFile(result.bodyPath, 'utf8'))).toEqual(f.body);
  expect(await readFile(f.responsePath, 'utf8')).toBe(JSON.stringify(f.rejected));
  await expect(prepareRejectedSelectionRetry(f.folder, 1, f.headersPath, f.options)).rejects.toThrow('already claimed');
  const text = JSON.stringify({choices: [], usage: {total_tokens: 100}});
  const accepted = {...f.rejected, status: 200, text, responseSha256: sha(text)};
  await writeFile(join(result.folder, 'attempt-1-response.json'), JSON.stringify(accepted));
  expect(await reusableSelectionResponse(f.requestSha256, f.options.rateFolder)).toEqual(accepted);
  await writeFile(f.responsePath, JSON.stringify({...f.rejected, text: 'corrupt'}));
  await expect(reusableSelectionResponse(f.requestSha256, f.options.rateFolder)).rejects.toThrow('checksum');
});
it('rejects unknown outcomes, a changed body, and missing retry evidence', async () => {
  const f = await fixture();
  await writeFile(f.headersPath, 'HTTP/2 429\r\ndate: Sun, 18 Oct 2026 19:15:44 GMT\r\n');
  await expect(prepareRejectedSelectionRetry(f.folder, 1, f.headersPath, f.options)).rejects.toThrow('retry hint');
  await writeFile(f.responsePath, JSON.stringify({...f.rejected, status: 500}));
  await expect(prepareRejectedSelectionRetry(f.folder, 1, f.headersPath, f.options)).rejects.toThrow();
  await writeFile(join(f.folder, 'attempt-1-intent.json'), JSON.stringify({requestSha256: f.requestSha256, body: {...f.body, model: 'other'}, createdAt: 'now'}));
  await expect(prepareRejectedSelectionRetry(f.folder, 1, f.headersPath, f.options)).rejects.toThrow('identity');
});
