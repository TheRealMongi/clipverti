import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { configSchema, requestSchema, validateResult, type Transcript, type TranscriptionRequest } from './transcript-schema.ts';
import { checksum, manifestSchema } from './transcription-input.ts';
export { checksum } from './transcription-input.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function redact(message: string): string {
  const token = process.env.HF_TOKEN;
  return (token ? message.split(token).join('[redacted]') : message).replace(/hf_[A-Za-z0-9]+/g, '[redacted]');
}

export async function invokeWorker(request: TranscriptionRequest, python: string, timeoutMs: number): Promise<unknown> {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) throw new Error('Choose a positive stage timeout.');
  return new Promise((done, reject) => {
    const child = spawn(python, [resolve(root, 'prototype/stages/transcribe.py')], {
      shell: false, stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env, PYTHONUNBUFFERED: '1', HF_HOME: resolve(root, 'prototype/.model-cache'),
        TORCH_HOME: resolve(root, 'prototype/.model-cache/torch'), NLTK_DATA: resolve(root, 'prototype/.model-cache/nltk'),
        MPLCONFIGDIR: resolve(root, 'prototype/.model-cache/matplotlib'), XDG_CACHE_HOME: resolve(root, 'prototype/.model-cache'),
        PYANNOTE_METRICS_ENABLED: '0',
        HF_HUB_OFFLINE: '1',
      },
    });
    const stdout: Buffer[] = [];
    let stdoutBytes = 0, stderr = '', progressBuffer = '', failure: Error | undefined;
    let killTimer: ReturnType<typeof setTimeout> | undefined;
    const stop = (message: string) => {
      failure ??= new Error(message);
      child.kill('SIGTERM');
      killTimer ??= setTimeout(() => child.kill('SIGKILL'), 5000);
    };
    const timer = setTimeout(() => stop('Transcription timed out. Retry with more time or a faster execution machine.'), timeoutMs);
    child.stdout.on('data', (chunk: Buffer) => {
      if (failure) return;
      stdoutBytes += chunk.byteLength;
      if (stdoutBytes > 64 * 1024 * 1024) { stop('The transcript result is too large to validate.'); return; }
      stdout.push(chunk);
    });
    child.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      stderr = (stderr + text).slice(-64 * 1024);
      const lines = (progressBuffer + text).split('\n');
      progressBuffer = (lines.pop() ?? '').slice(-1024);
      for (const line of lines) {
        const phase = /^CLIPVERTI_STAGE:(extract|transcribe|align|diarize)\r?$/.exec(line)?.[1];
        if (phase) process.stderr.write(`${request.inputId}: ${phase}…\n`);
        const progress = /^CLIPVERTI_PROGRESS:(transcribe|align|diarize):(\d{1,3})\r?$/.exec(line);
        if (progress && Number(progress[2]) <= 100) {
          process.stderr.write(`${request.inputId}: ${progress[1]} ${progress[2]}% of reported stage work.\n`);
        }
      }
    });
    child.once('error', () => { failure = new Error('Could not launch Python. Set PYTHON_BIN to the installed processing environment.'); });
    child.once('close', code => {
      clearTimeout(timer); if (killTimer) clearTimeout(killTimer);
      if (failure) return reject(failure);
      if (code !== 0) return reject(new Error(`Transcription failed. ${redact(stderr).trim() || 'Check the Python environment and model access, then retry.'}`));
      try {
        const text = new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(stdout));
        done(JSON.parse(text) as unknown);
      } catch { reject(new Error('The worker did not return valid UTF-8 transcript JSON.')); }
    });
    child.stdin.on('error', () => stop('Could not send the input to the worker. Check the Python environment.'));
    child.stdin.end(JSON.stringify(request));
  });
}

export async function transcribe(requestValue: unknown, options: {python: string; outputDir: string; timeoutMs: number}): Promise<{path: string; result: Transcript; reused: boolean}> {
  const request = requestSchema.parse(requestValue);
  const source = await stat(request.inputPath);
  if (!source.isFile() || source.size > 5_000_000_000) throw new Error('Choose an existing video smaller than 5 GB.');
  if (await checksum(request.inputPath) !== request.inputSha256) throw new Error('The video changed since it was inspected. Recheck its corpus record before processing.');
  const runKey = createHash('sha256').update(JSON.stringify(request)).digest('hex');
  await mkdir(options.outputDir, {recursive: true});
  const destination = resolve(options.outputDir, `${request.inputId}-${runKey}.json`);
  try {
    const cached: unknown = JSON.parse(await readFile(destination, 'utf8'));
    return {path: destination, result: validateResult(cached, request), reused: true};
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw new Error('A saved transcript is invalid. Move it aside before retrying; it will not be silently overwritten.');
  }
  const result = validateResult(await invokeWorker(request, options.python, options.timeoutMs), request);
  const temporary = `${destination}.${randomUUID()}.partial`;
  try {
    await writeFile(temporary, JSON.stringify(result, null, 2) + '\n', {mode: 0o600, flag: 'wx'});
    await rename(temporary, destination);
  } finally { await unlink(temporary).catch(error => { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }); }
  return {path: destination, result, reused: false};
}

export async function runCorpus(): Promise<void> {
  if (!process.env.HF_TOKEN?.trim()) throw new Error('Set HF_TOKEN in .env.prototype before running speaker labelling.');
  const manifest = manifestSchema.parse(JSON.parse(await readFile(resolve(root, 'prototype/corpus-manifest.json'), 'utf8')) as unknown);
  const config = configSchema.parse({
    model: process.env.TRANSCRIPTION_MODEL ?? 'medium.en', alignmentModel: 'WAV2VEC2_ASR_BASE_960H',
    diarizationModel: 'pyannote/speaker-diarization-community-1', device: process.env.PROCESSING_DEVICE ?? 'cpu',
    computeType: process.env.PROCESSING_DEVICE === 'cuda' ? 'float16' : 'int8',
    batchSize: Number(process.env.TRANSCRIPTION_BATCH_SIZE ?? 4), threads: Number(process.env.PROCESSING_THREADS ?? 4), engineVersion: '3.8.6',
  });
  const selected = process.env.CORPUS_INPUT_ID;
  const eligible = manifest.files.filter(file => file.duration_eligible && (!selected || file.id === selected));
  if (eligible.length === 0) throw new Error('No eligible corpus videos match the requested input.');
  const summary: {inputId: string; path: string; qualityStatus: string; reused: boolean}[] = [];
  for (const file of eligible) {
    if (file.permission_status && !file.permission_record) throw new Error(`Record prototype permission for ${file.id} before processing.`);
    const inputPath = resolve(root, file.processing_input ?? file.path);
    const inputSha256 = file.processing_input ? file.working_copy?.sha256 : file.sha256;
    if (!inputSha256) throw new Error(`Record the working-copy checksum for ${file.id}.`);
    const request = requestSchema.parse({schemaVersion: 1, stage: 'transcription', jobId: `transcription-${file.id}`, inputId: file.id, inputPath, inputSha256, sourceSha256: file.sha256, durationSeconds: file.duration_seconds, config});
    process.stderr.write(`Transcribing ${file.id}…\n`);
    const outcome = await transcribe(request, {python: process.env.PYTHON_BIN ?? 'python3', outputDir: resolve(root, 'prototype/outputs/transcripts'), timeoutMs: Number(process.env.TRANSCRIPTION_TIMEOUT_MS ?? 43_200_000)});
    summary.push({inputId: file.id, path: outcome.path, qualityStatus: outcome.result.qualityStatus, reused: outcome.reused});
    process.stderr.write(`${file.id}: ${outcome.result.metrics.wordCount} words; ${outcome.result.qualityStatus}.\n`);
  }
  process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const run = async () => {
    if (process.argv.length === 3 && process.argv[2] === '--assemble-saved') {
      const { assembleSavedCorpus } = await import('./transcript-corpus.ts');
      process.stdout.write(JSON.stringify(await assembleSavedCorpus(root), null, 2) + '\n');
    } else if (process.argv.length === 2) await runCorpus();
    else throw new Error('Expected no arguments or --assemble-saved.');
  };
  await run().catch(error => { process.stderr.write(redact(error instanceof Error ? error.message : 'Transcription failed. Check the processing environment and retry.') + '\n'); process.exitCode = 1; });
}
