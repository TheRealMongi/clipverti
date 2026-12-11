import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { checksum } from './transcribe.ts';
import { normalizeDeepgram } from './deepgram.ts';
import { runDeepgramBatch } from './deepgram-batch.ts';
import type { requestDeepgram } from './deepgram-request.ts';

const folders: string[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const folder of folders.splice(0)) await rm(folder, {recursive: true, force: true});
});

async function fixture() {
  const folder = await mkdtemp(join(tmpdir(), 'clipverti-batch-')); folders.push(folder);
  const items = [];
  for (const inputId of ['LOCAL-11', 'ADDED-10']) {
    const sourcePath = join(folder, `${inputId}.video`), audioPath = join(folder, `${inputId}.ogg`);
    const requestPath = join(folder, `${inputId}.request.json`), outputPrefix = join(folder, `${inputId}-direct`);
    await writeFile(sourcePath, `source-${inputId}`); await writeFile(audioPath, `audio-${inputId}`);
    await writeFile(requestPath, JSON.stringify({inputId, sourceSha256: await checksum(sourcePath), audioSha256: await checksum(audioPath),
      sourceDurationSeconds: 1800, sourceOffsetSeconds: 0, audioDurationSeconds: 1800,
      options: {model: 'nova-3', language: 'en', diarize_model: 'latest', punctuate: true, utterances: true}}));
    items.push({inputId, sourcePath, audioPath, requestPath, outputPrefix});
  }
  vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
  return {schemaVersion: 1, items};
}

it('checks all input identities before making any paid request', async () => {
  const plan = await fixture(), submit = vi.fn<typeof requestDeepgram>();
  await writeFile(plan.items[1]!.audioPath, 'changed');
  await expect(runDeepgramBatch(plan, submit)).rejects.toThrow('changed');
  expect(submit).not.toHaveBeenCalled();
  await expect(runDeepgramBatch({...plan, items: [plan.items[0], plan.items[0]]}, submit)).rejects.toThrow();
  expect(submit).not.toHaveBeenCalled();
});

it('saves videos sequentially and defers review flags without skipping the next video', async () => {
  const plan = await fixture(), order: string[] = [];
  const submit = vi.fn<typeof requestDeepgram>().mockImplementation(async (_config, _audio, prefix) => {
    const item = plan.items.find(item => item.outputPrefix === prefix)!;
    const config = JSON.parse(await readFile(item.requestPath, 'utf8')) as {audioSha256: string};
    order.push(item.inputId);
    return normalizeDeepgram({metadata: {request_id: '01a14926-84e2-75f0-a4ca-293a1fc522f2', sha256: config.audioSha256,
      duration: 1800, channels: 1, models: ['model'], model_info: {model: {name: 'general-nova-3', version: 'test', arch: 'nova-3'}},
      diarize_info: {arch: 'v2'}}, results: {channels: [{alternatives: [{transcript: 'Hello.', words: [
        {word: 'hello', start: 0, end: item.inputId === 'LOCAL-11' ? 0 : 1, confidence: .9, speaker: 0},
      ]}]}]}}, _config, 'c'.repeat(64));
  });
  const summary = await runDeepgramBatch(plan, submit);
  expect(order).toEqual(['LOCAL-11', 'ADDED-10']);
  expect(summary.map(item => item.qualityStatus)).toEqual(['needs_review', 'complete']);
  expect(submit).toHaveBeenCalledTimes(2);
});

it('stops on request failure without submitting the next input or retrying', async () => {
  const plan = await fixture();
  const submit = vi.fn<typeof requestDeepgram>().mockRejectedValue(new Error('upload interrupted'));
  await expect(runDeepgramBatch(plan, submit)).rejects.toThrow('upload interrupted');
  expect(submit).toHaveBeenCalledTimes(1);
});
