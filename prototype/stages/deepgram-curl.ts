import {spawn} from 'node:child_process';
import {createHash, randomUUID} from 'node:crypto';
import {access, link, readFile, rename, stat, unlink, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {z} from 'zod';
import {deepgramImportRequestSchema, importDeepgram} from './deepgram.ts';
import {checksum} from './transcription-input.ts';

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const attemptSchema = z.object({
  version: z.literal(1), transport: z.literal('curl'), requestSha256: hash,
  inputId: z.string(), audioSha256: hash, totalBytes: z.number().int().positive(),
  startedAt: z.string(),
  status: z.enum(['uploading', 'response_saved', 'http_error_response_saved', 'failed_needs_review']),
  uploadedBytes: z.number().int().nonnegative().nullable(),
  httpStatus: z.number().int().min(100).max(599).nullable(), requestId: z.string().nullable(),
  curlExitCode: z.number().int().nullable(), elapsedSeconds: z.number().nonnegative().nullable(),
  responseSha256: hash.nullable(),
}).strict();
type Attempt = z.infer<typeof attemptSchema>;

async function exists(path: string) {
  try {await access(path); return true;}
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return false;
    throw error;
  }
}

async function saveAttempt(path: string, attempt: Attempt) {
  const temporary = `${path}.${randomUUID()}.partial`;
  await writeFile(temporary, JSON.stringify(attemptSchema.parse(attempt), null, 2) + '\n', {flag: 'wx', mode: 0o600});
  await rename(temporary, path);
}

function responseHeaders(bytes: string) {
  let status: number | null = null, requestId: string | null = null;
  for (const block of bytes.split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/), match = /^HTTP\/\d(?:\.\d)?\s+(\d{3})(?:\s|$)/i.exec(lines[0] ?? '');
    if (!match || Number(match[1]) < 200) continue;
    status = Number(match[1]); requestId = null;
    for (const line of lines.slice(1)) {
      const id = /^dg-request-id:\s*(.+?)\s*$/i.exec(line);
      if (id) requestId = id[1]!;
    }
  }
  return {status, requestId};
}

/** Headers/body go straight to private files, even when a server rejects a partial upload. */
async function curlUpload(url: string, key: string, audioPath: string, partialPath: string,
  headersPath: string, executable: string) {
  const args = ['--silent', '--show-error', '--request', 'POST', '--url', url,
    '--proto', '=https', '--connect-timeout', '15', '--max-time', '600', '--retry', '0',
    '--max-redirs', '0', '--max-filesize', '67108864', '--suppress-connect-headers',
    '--header', '@-', '--header', 'Content-Type: application/octet-stream',
    '--data-binary', `@${resolve(audioPath)}`, '--dump-header', headersPath, '--output', partialPath,
    '--write-out', '%{http_code} %{size_upload} %{time_total}'];
  return new Promise<{exitCode: number | null; output: string}>((accept, reject) => {
    const child = spawn(executable, args, {stdio: ['pipe', 'pipe', 'pipe'], shell: false});
    let output = '', overflow = false;
    const timer = setTimeout(() => child.kill('SIGKILL'), 615_000);
    child.stdout.on('data', (chunk: Buffer) => {
      if (Buffer.byteLength(output) + chunk.length > 4096) {overflow = true; child.kill('SIGKILL');}
      else output += chunk.toString('utf8');
    });
    // Never echo transport diagnostics: they can contain private server/client text.
    child.stderr.on('data', () => undefined);
    child.on('error', () => {clearTimeout(timer); reject(new Error('Curl could not start; inspect the attempt before recovery.'));});
    child.stdin.on('error', () => {child.kill('SIGKILL');});
    child.on('close', code => {
      clearTimeout(timer);
      if (overflow) return reject(new Error('Curl returned invalid transport metadata.'));
      accept({exitCode: code, output});
    });
    child.stdin.end(`Authorization: Token ${key}\n`);
  });
}

/** One immutable request identity per prefix. This function never retries. */
export async function requestDeepgramCurl(requestValue: unknown, audioPath: string, outputPrefix: string,
  options: {executable?: string} = {}) {
  const request = deepgramImportRequestSchema.parse(requestValue);
  if (await checksum(audioPath) !== request.audioSha256) throw new Error('Audio checksum mismatch.');
  const audio = await stat(audioPath);
  if (!audio.isFile() || audio.size <= 0 || audio.size > 5_000_000_000) throw new Error('Choose a nonempty audio file below 5 GB.');
  const prefix = resolve(outputPrefix), attemptPath = `${prefix}.attempt.json`;
  const rawPath = `${prefix}.response.json`, normalizedPath = `${prefix}.normalized.json`;
  const partialPath = `${prefix}.response.partial`, headersPath = `${prefix}.response.headers`;
  const requestSha256 = createHash('sha256').update(JSON.stringify(request)).digest('hex');
  if (await exists(attemptPath)) {
    const saved = attemptSchema.parse(JSON.parse(await readFile(attemptPath, 'utf8')));
    if (saved.requestSha256 !== requestSha256 || saved.audioSha256 !== request.audioSha256
      || saved.inputId !== request.inputId || saved.totalBytes !== audio.size) throw new Error('Saved curl request identity changed.');
    if (saved.status !== 'response_saved' || saved.httpStatus !== 200 || saved.curlExitCode !== 0
      || saved.uploadedBytes !== audio.size || !saved.responseSha256) throw new Error('A curl attempt already exists; inspect it before recovery.');
    if (await checksum(rawPath) !== saved.responseSha256) throw new Error('Saved curl response changed; it will not be overwritten.');
    return importDeepgram(rawPath, audioPath, request, normalizedPath);
  }
  for (const path of [rawPath, normalizedPath, partialPath, headersPath]) {
    if (await exists(path)) throw new Error('Unclaimed curl output exists; inspect it before recovery.');
  }
  const key = process.env.DEEPGRAM_API_KEY?.trim();
  if (!key || !/^[A-Za-z0-9]{40}$/.test(key)) throw new Error('Set DEEPGRAM_API_KEY in the private prototype environment.');
  const attempt: Attempt = {version: 1, transport: 'curl', requestSha256, inputId: request.inputId,
    audioSha256: request.audioSha256, totalBytes: audio.size, startedAt: new Date().toISOString(),
    status: 'uploading', uploadedBytes: null, httpStatus: null, requestId: null,
    curlExitCode: null, elapsedSeconds: null, responseSha256: null};
  // The exclusive marker is retained on every failure, including spawn/partial-response errors.
  await writeFile(attemptPath, JSON.stringify(attempt, null, 2) + '\n', {flag: 'wx', mode: 0o600});
  const started = performance.now();
  try {
    await writeFile(partialPath, '', {flag: 'wx', mode: 0o600});
    await writeFile(headersPath, '', {flag: 'wx', mode: 0o600});
    const parameters = new URLSearchParams({...request.options, punctuate: 'true', utterances: 'true'});
    const result = await curlUpload(`https://api.deepgram.com/v1/listen?${parameters}`, key,
      audioPath, partialPath, headersPath, options.executable ?? 'curl');
    attempt.curlExitCode = result.exitCode;
    if ((await stat(headersPath)).size > 262144) throw new Error('Curl response headers exceed their bound.');
    const headers = responseHeaders(await readFile(headersPath, 'utf8'));
    attempt.httpStatus = headers.status; attempt.requestId = headers.requestId;
    const metadata = /^(\d{3}) (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)\s*$/.exec(result.output);
    if (metadata) {
      const bytes = Number(metadata[2]);
      if (Number.isSafeInteger(bytes) && bytes >= 0 && bytes <= audio.size) attempt.uploadedBytes = bytes;
    }
    if (result.exitCode !== 0 || !metadata || Number(metadata[1]) !== headers.status
      || headers.status === null || attempt.uploadedBytes === null
      || (await stat(partialPath)).size > 64 * 1024 * 1024) throw new Error('Curl transfer did not yield a complete bounded response.');
    // Publish complete HTTP bodies atomically, including early non-200 responses.
    await link(partialPath, rawPath); await unlink(partialPath);
    attempt.responseSha256 = await checksum(rawPath);
    attempt.elapsedSeconds = (performance.now() - started) / 1000;
    attempt.status = headers.status === 200 && attempt.uploadedBytes === audio.size
      ? 'response_saved' : headers.status !== 200 ? 'http_error_response_saved' : 'failed_needs_review';
    await saveAttempt(attemptPath, attempt);
    if (attempt.status !== 'response_saved') throw new Error('Deepgram did not accept the complete audio upload.');
    return await importDeepgram(rawPath, audioPath, request, normalizedPath);
  } catch {
    attempt.elapsedSeconds = (performance.now() - started) / 1000;
    if (attempt.status === 'uploading') attempt.status = 'failed_needs_review';
    await saveAttempt(attemptPath, attempt);
    throw new Error('Deepgram curl submission or validation needs review; inspect saved evidence. No automatic retry was performed.');
  }
}
