import { createReadStream, createWriteStream } from 'node:fs';
import { access, readFile, stat, writeFile } from 'node:fs/promises';
import { request as httpsRequest } from 'node:https';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deepgramImportRequestSchema, importDeepgram } from './deepgram.ts';
import { checksum } from './transcribe.ts';
import { requestDeepgramCurl } from './deepgram-curl.ts';

async function exists(path: string): Promise<boolean> {
  try { await access(path); return true; }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return false;
    throw error;
  }
}

/** One durable attempt per output prefix. Never automatically retry a paid request. */
export async function requestDeepgram(requestValue: unknown, audioPath: string, outputPrefix: string,
  options: {transport?: 'node' | 'curl'; curlExecutable?: string} = {}) {
  if (options.transport === 'curl') return requestDeepgramCurl(requestValue, audioPath, outputPrefix,
    options.curlExecutable ? {executable: options.curlExecutable} : {});
  if (options.transport !== undefined && options.transport !== 'node') throw new Error('Choose a supported Deepgram transport.');
  if (options.curlExecutable !== undefined) throw new Error('A curl executable requires the curl transport.');
  const config = deepgramImportRequestSchema.parse(requestValue);
  const rawPath = `${outputPrefix}.response.json`;
  const normalizedPath = `${outputPrefix}.normalized.json`;
  const attemptPath = `${outputPrefix}.attempt.json`;
  if (await checksum(audioPath) !== config.audioSha256) throw new Error('Audio checksum mismatch.');
  // Recovery can import a saved response without credentials or another billable call.
  if (await exists(rawPath)) return importDeepgram(rawPath, audioPath, config, normalizedPath);
  if (await exists(attemptPath)) throw new Error('An attempt already exists. Inspect its status before any new submission.');
  const key = process.env.DEEPGRAM_API_KEY?.trim();
  if (!key || !/^[A-Za-z0-9]{40}$/.test(key)) throw new Error('Set DEEPGRAM_API_KEY in the private prototype environment.');
  const audio = await stat(audioPath);
  if (!audio.isFile() || audio.size > 5_000_000_000) throw new Error('Choose an audio file below 5 GB.');
  const attempt = {inputId: config.inputId, audioSha256: config.audioSha256,
    options: config.options, startedAt: new Date().toISOString(), status: 'uploading',
    bytesStreamed: 0, totalBytes: audio.size,
    requestId: null as string | null, httpStatus: null as number | null,
    elapsedSeconds: null as number | null};
  await writeFile(attemptPath, JSON.stringify(attempt, null, 2) + '\n', {flag: 'wx', mode: 0o600});
  // Progress may still be saving when the HTTP request fails. Serialize snapshots so
  // the terminal failure record cannot be interleaved with an earlier progress write.
  let pendingWrite = Promise.resolve();
  const saveAttempt = () => {
    const bytes = JSON.stringify(attempt, null, 2) + '\n';
    pendingWrite = pendingWrite.catch(() => undefined).then(() => writeFile(attemptPath, bytes, {mode: 0o600}));
    return pendingWrite;
  };
  let upload: Promise<void> | undefined;
  const start = performance.now();
  const parameters = new URLSearchParams({...config.options, punctuate: 'true', utterances: 'true'});
  const req = httpsRequest(`https://api.deepgram.com/v1/listen?${parameters}`, {
    method: 'POST', headers: {Authorization: `Token ${key}`, 'Content-Type': 'application/octet-stream', 'Content-Length': audio.size},
  });
  const timer = setTimeout(() => req.destroy(new Error('Deepgram request timed out; do not retry automatically.')), 600_000);
  try {
    const response = new Promise<import('node:http').IncomingMessage>((accept, reject) => {
      req.once('response', accept); req.once('error', reject);
    });
    // Observe upload and response failures together to avoid unhandled rejections.
    let lastReportedBucket = 0;
    const progress = new Transform({transform(chunk: Buffer, _encoding, done) {
      attempt.bytesStreamed += chunk.length;
      const bucket = Math.floor(attempt.bytesStreamed / audio.size * 10);
      if (bucket <= lastReportedBucket) { done(null, chunk); return; }
      lastReportedBucket = bucket;
      process.stderr.write(`Audio upload: ${bucket * 10}% streamed (${attempt.bytesStreamed}/${audio.size} bytes).\n`);
      saveAttempt()
        .then(() => done(null, chunk), () => done(new Error('Could not save upload progress.')));
    }});
    upload = pipeline(createReadStream(audioPath), progress, req).then(() => {
      process.stderr.write('Audio upload finished. Waiting for the Deepgram response.\n');
    });
    const [res] = await Promise.all([response, upload]);
    process.stderr.write('Saving the Deepgram response.\n');
    attempt.httpStatus = res.statusCode ?? null;
    const id = res.headers['dg-request-id'];
    attempt.requestId = typeof id === 'string' ? id : null;
    attempt.status = 'receiving_response';
    await saveAttempt();
    let bytes = 0;
    const bounded = new Transform({transform(chunk: Buffer, _encoding, done) {
      bytes += chunk.length;
      done(bytes > 64 * 1024 * 1024 ? new Error('Deepgram response exceeds 64 MB.') : null, chunk);
    }});
    // The response is streamed to disk rather than rendered in the browser.
    await pipeline(res, bounded, createWriteStream(rawPath, {flags: 'wx', mode: 0o600}));
    attempt.elapsedSeconds = (performance.now() - start) / 1000;
    attempt.status = attempt.httpStatus === 200 ? 'response_saved' : 'http_error_response_saved';
    await saveAttempt();
    if (attempt.httpStatus !== 200) throw new Error('Deepgram returned an error; inspect the private response and request log.');
    return await importDeepgram(rawPath, audioPath, config, normalizedPath);
  } catch {
    req.destroy();
    await upload?.catch(() => undefined);
    // Existing raw bytes and the attempt marker remain available after interruption.
    attempt.elapsedSeconds = (performance.now() - start) / 1000;
    // An upload failure does not prove whether a charge occurred; keep the request evidence.
    if (attempt.status !== 'response_saved' && attempt.status !== 'http_error_response_saved') attempt.status = 'failed_needs_review';
    await saveAttempt();
    throw new Error('Deepgram submission or validation needs review. Inspect saved response and attempt files; do not resubmit automatically.');
  } finally { clearTimeout(timer); req.destroy(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [requestPath, audioPath, outputPrefix] = process.argv.slice(2);
    if (!requestPath || !audioPath || !outputPrefix || process.argv.length !== 5) throw new Error('Expected REQUEST.json AUDIO OUTPUT_PREFIX.');
    console.error('Checking saved response and input identity. A new attempt uploads audio once and saves the response to disk; no automatic retries.');
    const result = await requestDeepgram(JSON.parse(await readFile(requestPath, 'utf8')) as unknown, audioPath, outputPrefix);
    console.log(JSON.stringify({inputId: result.inputId, qualityStatus: result.qualityStatus, ...result.metrics}));
  } catch {
    console.error('Deepgram request stopped. Check private attempt/response files and credentials before retrying; no automatic retry was performed.');
    process.exitCode = 1;
  }
}
