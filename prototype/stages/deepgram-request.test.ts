import { Writable, PassThrough } from 'node:stream';
import { request } from 'node:https';
import type { ClientRequest, IncomingMessage } from 'node:http';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { checksum } from './transcribe.ts';
import { requestDeepgram } from './deepgram-request.ts';

vi.mock('node:https', () => ({request: vi.fn()}));
const folders: string[] = [];
afterEach(async () => {
  vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.mocked(request).mockReset();
  for (const folder of folders.splice(0)) await rm(folder, {recursive: true, force: true});
});

async function fixture() {
  const folder = await mkdtemp(join(tmpdir(), 'clipverti-upload-')); folders.push(folder);
  const audio = join(folder, 'small.mp3'), prefix = join(folder, 'retry');
  await writeFile(audio, Buffer.alloc(300_000, 1));
  const audioSha256 = await checksum(audio);
  const config = {inputId: 'LOCAL-10', sourceSha256: 'b'.repeat(64), audioSha256,
    sourceDurationSeconds: 1800, sourceOffsetSeconds: 0, audioDurationSeconds: 1800,
    options: {model: 'nova-3', language: 'en', diarize_model: 'latest', punctuate: true, utterances: true}};
  const body = {metadata: {request_id: '01a148e7-7f6f-7b31-9af4-1573682e46c7', sha256: audioSha256,
    duration: 1800, channels: 1, models: ['model'],
    model_info: {model: {name: 'general-nova-3', arch: 'nova-3', version: 'test'}}, diarize_info: {arch: 'v2'}},
    results: {channels: [{alternatives: [{transcript: 'Hello.', words: [
      {word: 'hello', punctuated_word: 'Hello.', start: 0, end: 1, confidence: .9, speaker: 0},
    ]}]}]}};
  vi.stubEnv('DEEPGRAM_API_KEY', 'a'.repeat(40));
  vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
  return {audio, prefix, config, body};
}

it('streams the whole upload, saves the response, and reuses it without another charge', async () => {
  const {audio, prefix, config, body} = await fixture();
  let sent = 0;
  vi.mocked(request).mockImplementation(() => {
    const req = new Writable({
      write(chunk: Buffer, _encoding, done) {sent += chunk.length; done();},
      final(done) {
        const res = Object.assign(new PassThrough(), {statusCode: 200, headers: {'dg-request-id': body.metadata.request_id}});
        // This in-memory transport supplies only the response fields consumed by the runner.
        req.emit('response', res as unknown as IncomingMessage);
        res.end(JSON.stringify(body)); done();
      },
    });
    return req as ClientRequest;
  });
  const result = await requestDeepgram(config, audio, prefix);
  expect(sent).toBe(300_000);
  expect(result.qualityStatus).toBe('complete');
  expect(JSON.parse(await readFile(`${prefix}.attempt.json`, 'utf8'))).toMatchObject({
    status: 'response_saved', httpStatus: 200, bytesStreamed: 300_000, totalBytes: 300_000,
    requestId: body.metadata.request_id,
  });
  expect(process.stderr.write).toHaveBeenCalledWith(expect.stringContaining('Audio upload: 100%'));
  expect(await requestDeepgram(config, audio, prefix)).toEqual(result);
  expect(request).toHaveBeenCalledTimes(1);
});

it('records an interrupted upload and blocks resubmission under the same identity', async () => {
  const {audio, prefix, config} = await fixture();
  vi.mocked(request).mockImplementation(() => new Writable({
    write(_chunk, _encoding, done) {done(new Error('connection interrupted'));},
  }) as ClientRequest);
  await expect(requestDeepgram(config, audio, prefix)).rejects.toThrow('needs review');
  expect(JSON.parse(await readFile(`${prefix}.attempt.json`, 'utf8'))).toMatchObject({
    status: 'failed_needs_review', httpStatus: null, totalBytes: 300_000,
  });
  await expect(requestDeepgram(config, audio, prefix)).rejects.toThrow('attempt already exists');
  expect(request).toHaveBeenCalledTimes(1);
});
