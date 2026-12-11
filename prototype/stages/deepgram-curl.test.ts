import {afterEach, expect, it, vi} from 'vitest';
import {mkdtemp, readFile, rm, writeFile, stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checksum} from './transcription-input.ts';
import {requestDeepgramCurl} from './deepgram-curl.ts';
import {requestDeepgram} from './deepgram-request.ts';

const folders: string[] = [];
afterEach(async () => {
  vi.unstubAllEnvs();
  for (const path of folders.splice(0)) await rm(path, {recursive: true, force: true});
});

async function fixture(options: {status?: number; exitCode?: number; uploadedBytes?: number; partial?: boolean} = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'clipverti-curl-audio-')); folders.push(dir);
  const audio = join(dir, 'audio with spaces.ogg'), prefix = join(dir, 'attempt');
  await writeFile(audio, Buffer.alloc(300000, 1));
  const audioSha256 = await checksum(audio), requestId = '01a148e7-7f6f-7b31-9af4-1573682e46c7';
  const config = {inputId: 'TEST', sourceSha256: 'b'.repeat(64), audioSha256,
    sourceDurationSeconds: 1800, sourceOffsetSeconds: 0, audioDurationSeconds: 1800,
    options: {model: 'nova-3', language: 'en', diarize_model: 'latest', punctuate: true, utterances: true}};
  const body = {metadata: {request_id: requestId, sha256: audioSha256, duration: 1800, channels: 1,
    models: ['model'], model_info: {model: {name: 'general-nova-3', arch: 'nova-3', version: 'test'}},
    diarize_info: {arch: 'v2'}}, results: {channels: [{alternatives: [{transcript: 'Hello.',
    words: [{word: 'hello', punctuated_word: 'Hello.', start: 0, end: 1, confidence: .9, speaker: 0}]}]}]}};
  const status = options.status ?? 200;
  const response = options.partial ? '{"unfinished":' : JSON.stringify(status === 200 ? body : {err_code: 'TIMEOUT', err_msg: 'Upload rejected.'});
  const executable = join(dir, 'fake-curl.mjs'), invocation = join(dir, 'invocation.json'), calls = join(dir, 'calls.txt');
  const script = `#!/usr/bin/env node
import {readFileSync,writeFileSync,appendFileSync,writeSync} from 'node:fs';
const args=process.argv.slice(2),headers=readFileSync(0,'utf8');
writeFileSync(${JSON.stringify(invocation)},JSON.stringify({args,headers}));
appendFileSync(${JSON.stringify(calls)},'call\\n');
const value=flag=>args[args.indexOf(flag)+1];
writeFileSync(value('--dump-header'),${JSON.stringify(`HTTP/1.1 100 Continue\r\n\r\nHTTP/2 ${status}\r\ndg-request-id: ${requestId}\r\n\r\n`)});
writeFileSync(value('--output'),${JSON.stringify(response)});
writeSync(2,'private diagnostic '+headers);
writeSync(1,${JSON.stringify(`${status} ${options.uploadedBytes ?? 300000} 0.02`)});
process.exit(${options.exitCode ?? 0});
`;
  await writeFile(executable, script, {mode: 0o700});
  vi.stubEnv('DEEPGRAM_API_KEY', 'a'.repeat(40));
  return {dir, audio, prefix, config, body, executable, invocation, calls, requestId};
}

it('uses the exact endpoint/audio/options with private stdin auth and bounded no-retry curl flags', async () => {
  const f = await fixture();
  const result = await requestDeepgram(f.config, f.audio, f.prefix, {transport: 'curl', curlExecutable: f.executable});
  expect(result.qualityStatus).toBe('complete');
  const invocation = JSON.parse(await readFile(f.invocation, 'utf8'));
  expect(invocation.args.join(' ')).not.toContain('a'.repeat(40));
  expect(invocation.headers).toBe(`Authorization: Token ${'a'.repeat(40)}\n`);
  const value = (flag: string) => invocation.args[invocation.args.indexOf(flag) + 1];
  expect(value('--url')).toBe('https://api.deepgram.com/v1/listen?model=nova-3&language=en&diarize_model=latest&punctuate=true&utterances=true');
  expect(value('--data-binary')).toBe(`@${f.audio}`);
  expect(value('--retry')).toBe('0'); expect(value('--max-redirs')).toBe('0');
  expect(value('--connect-timeout')).toBe('15'); expect(value('--max-time')).toBe('600');
  expect(invocation.args).toContain('--suppress-connect-headers');
  expect(invocation.args).not.toContain('--insecure'); expect(invocation.args).not.toContain('--location');
  const attempt = JSON.parse(await readFile(`${f.prefix}.attempt.json`, 'utf8'));
  expect(attempt).toMatchObject({transport: 'curl', status: 'response_saved', uploadedBytes: 300000,
    httpStatus: 200, curlExitCode: 0, requestId: f.requestId});
  expect((await stat(`${f.prefix}.response.json`)).mode & 0o777).toBe(0o600);
  vi.unstubAllEnvs(); vi.stubEnv('DEEPGRAM_API_KEY', '');
  expect(await requestDeepgramCurl(f.config, f.audio, f.prefix, {executable: f.executable})).toEqual(result);
  expect((await readFile(f.calls, 'utf8')).split('\n').filter(Boolean)).toHaveLength(1);
});

it('preserves an early HTTP error without requiring the complete audio upload or submitting again', async () => {
  const f = await fixture({status: 408, uploadedBytes: 1024});
  await expect(requestDeepgramCurl(f.config, f.audio, f.prefix, {executable: f.executable})).rejects.toThrow('needs review');
  expect(JSON.parse(await readFile(`${f.prefix}.attempt.json`, 'utf8'))).toMatchObject({
    status: 'http_error_response_saved', uploadedBytes: 1024, totalBytes: 300000, httpStatus: 408, requestId: f.requestId,
  });
  expect(JSON.parse(await readFile(`${f.prefix}.response.json`, 'utf8'))).toEqual({err_code: 'TIMEOUT', err_msg: 'Upload rejected.'});
  await expect(requestDeepgramCurl(f.config, f.audio, f.prefix, {executable: f.executable})).rejects.toThrow('attempt already exists');
  expect((await readFile(f.calls, 'utf8')).split('\n').filter(Boolean)).toHaveLength(1);
});

it('retains partial timeout evidence and blocks another attempt', async () => {
  const f = await fixture({exitCode: 28, partial: true, uploadedBytes: 2000});
  await expect(requestDeepgramCurl(f.config, f.audio, f.prefix, {executable: f.executable})).rejects.toThrow('needs review');
  expect(JSON.parse(await readFile(`${f.prefix}.attempt.json`, 'utf8'))).toMatchObject({
    status: 'failed_needs_review', curlExitCode: 28, httpStatus: 200, uploadedBytes: 2000,
  });
  expect(await readFile(`${f.prefix}.response.partial`, 'utf8')).toBe('{"unfinished":');
  await expect(stat(`${f.prefix}.response.json`)).rejects.toThrow();
  await expect(requestDeepgramCurl(f.config, f.audio, f.prefix, {executable: f.executable})).rejects.toThrow('attempt already exists');
});

it('rejects changed request timing, response bytes and audio without another upload', async () => {
  const f = await fixture();
  await requestDeepgramCurl(f.config, f.audio, f.prefix, {executable: f.executable});
  await expect(requestDeepgramCurl({...f.config, sourceDurationSeconds: 1801, sourceOffsetSeconds: 1}, f.audio, f.prefix,
    {executable: f.executable})).rejects.toThrow('identity changed');
  await writeFile(`${f.prefix}.response.json`, JSON.stringify({...f.body, extra: 'changed'}));
  await expect(requestDeepgramCurl(f.config, f.audio, f.prefix, {executable: f.executable})).rejects.toThrow('response changed');
  await writeFile(f.audio, 'changed');
  await expect(requestDeepgramCurl(f.config, f.audio, f.prefix, {executable: f.executable})).rejects.toThrow('checksum mismatch');
  expect((await readFile(f.calls, 'utf8')).split('\n').filter(Boolean)).toHaveLength(1);
});

it('allows one concurrent claimant and refuses unclaimed pre-existing output', async () => {
  const f = await fixture();
  const result = await Promise.allSettled([1, 2].map(() => requestDeepgramCurl(f.config, f.audio, f.prefix, {executable: f.executable})));
  expect(result.filter(r => r.status === 'fulfilled')).toHaveLength(1);
  expect((await readFile(f.calls, 'utf8')).split('\n').filter(Boolean)).toHaveLength(1);
  const orphan = join(f.dir, 'orphan'); await writeFile(`${orphan}.response.partial`, 'unfinished');
  await expect(requestDeepgramCurl(f.config, f.audio, orphan, {executable: f.executable})).rejects.toThrow('Unclaimed curl output');
});

it('refuses missing credentials before claiming an attempt and retains a failed spawn claim', async () => {
  const f = await fixture(); vi.stubEnv('DEEPGRAM_API_KEY', '');
  await expect(requestDeepgramCurl(f.config, f.audio, f.prefix, {executable: f.executable})).rejects.toThrow('DEEPGRAM_API_KEY');
  await expect(stat(`${f.prefix}.attempt.json`)).rejects.toThrow();
  vi.stubEnv('DEEPGRAM_API_KEY', 'a'.repeat(40));
  await expect(requestDeepgramCurl(f.config, f.audio, f.prefix, {executable: join(f.dir, 'missing-curl')})).rejects.toThrow('needs review');
  expect(JSON.parse(await readFile(`${f.prefix}.attempt.json`, 'utf8')).status).toBe('failed_needs_review');
  await expect(requestDeepgramCurl(f.config, f.audio, f.prefix, {executable: f.executable})).rejects.toThrow('attempt already exists');
  await expect(stat(f.calls)).rejects.toThrow();
});
