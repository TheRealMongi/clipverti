import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {afterEach, expect, it} from 'vitest';
import {checkPostSnapRequest, importPostSnapVerdict, validatePostSnapVerdict} from './post-snap-review.ts';

const good = {inputId: 'TEST', rank: 1, standalone: true, setupComplete: true, pointComplete: true,
  payoffComplete: true, hookSupported: true, reason: 'One complete explanation.'};
it('requires every semantic check and never turns a model/file verdict into human acceptance', () => {
  expect(validatePostSnapVerdict(good, good)).toMatchObject({semanticRecommendation: true,
    humanApprovalRequired: true, originalBenchmarkUnchanged: true});
  for (const key of ['standalone', 'setupComplete', 'pointComplete', 'payoffComplete', 'hookSupported']) {
    expect(validatePostSnapVerdict({...good, [key]: false}, good).semanticRecommendation).toBe(false);
  }
  expect(() => validatePostSnapVerdict({...good, inputId: 'OTHER'}, good)).toThrow('different source');
  expect(() => validatePostSnapVerdict({...good, rank: 2}, good)).toThrow('different source');
  expect(() => validatePostSnapVerdict({...good, standalone: 'true'}, good)).toThrow();
  expect(() => validatePostSnapVerdict({...good, keep: true}, good)).toThrow();
});
const folders: string[] = [];
afterEach(async () => {for (const folder of folders.splice(0)) await rm(folder, {recursive: true, force: true});});
async function fixture() {
  const folder = await mkdtemp(join(tmpdir(), 'clipverti-semantic-')); folders.push(folder);
  const hash = (v: string) => createHash('sha256').update(v).digest('hex');
  const sourcePath = join(folder, 'source.json'), snapPath = join(folder, 'snap.json');
  const words = [{text: 'Before.', start: 1, end: 2, speaker: 'SPEAKER_00'},
    {text: 'Actual.', start: 15, end: 16, speaker: 'SPEAKER_00'},
    {text: 'Ending.', start: 38, end: 39, speaker: 'SPEAKER_00'},
    {text: 'After.', start: 45, end: 46, speaker: 'SPEAKER_00'}];
  const source = JSON.stringify({inputId: 'TEST', sourceSha256: 'a'.repeat(64), durationSeconds: 60, segments: [{words}]});
  const snap = JSON.stringify({inputId: 'TEST', sourceSha256: 'a'.repeat(64), transcriptSha256: hash(source),
    decisions: [{status: 'snapped', proposal: {rank: 1, hookLine: 'A complete point'}, start: 10, end: 40}]});
  await writeFile(sourcePath, source); await writeFile(snapPath, snap);
  const row = (w: typeof words[number]) => [w.start, w.end, w.speaker, w.text];
  const payload = {inputId: 'TEST', rank: 1, requestedStart: 10, requestedEnd: 40, actualStart: 10, actualEnd: 40,
    editorReason: 'Whole explanation.', hookLine: 'A complete point', actualWords: words.slice(1, 3).map(row),
    beforeContext: [row(words[0]!)], afterContext: [row(words[3]!)]};
  const request = {schemaVersion: 1, stage: 'post_snap_semantic_review_request', trialVersion: 'test',
    source: {path: sourcePath, sha256: hash(source)}, snapping: {path: snapPath, sha256: hash(snap)}, inputId: 'TEST', rank: 1,
    messages: [{role: 'system', content: 'Review actual excerpt.'}, {role: 'user', content: JSON.stringify(payload)}],
    responseSchema: {}, externalSubmissionAuthorized: false};
  const path = join(folder, 'request.json'); await writeFile(path, JSON.stringify(request));
  return {folder, path, request, payload, sourcePath};
}
it('rejects omitted actual speech, imported neighbouring words and altered cut boundaries', async () => {
  const f = await fixture(); expect((await checkPostSnapRequest(f.path)).payload.actualWords).toHaveLength(2);
  for (const change of [{actualWords: f.payload.actualWords.slice(0, 1)},
    {actualWords: [...f.payload.beforeContext, ...f.payload.actualWords]}, {actualEnd: 39},
    {requestedStart: 41, requestedEnd: 10}]) {
    const changed = {...f.request, messages: [f.request.messages[0], {role: 'user', content: JSON.stringify({...f.payload, ...change})}]};
    await writeFile(f.path, JSON.stringify(changed)); await expect(checkPostSnapRequest(f.path)).rejects.toThrow();
  }
});
it('rejects changed source bytes and imports an assessment with explicit limited provenance', async () => {
  const f = await fixture(), response = join(f.folder, 'response.json'); await writeFile(response, JSON.stringify(good));
  const result = await importPostSnapVerdict(f.path, response, f.folder);
  const saved = JSON.parse(await readFile(result.path, 'utf8')) as Record<string, unknown>;
  expect(saved).toMatchObject({providerCallVerified: false, humanApprovalRequired: true, originalBenchmarkUnchanged: true});
  await writeFile(f.sourcePath, '{}'); await expect(checkPostSnapRequest(f.path)).rejects.toThrow('checksum differs');
});
