import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {analysisResultSchema} from '../stages/analysis-schema.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const indexPath = resolve(root, 'prototype/outputs/transcripts/analysis-corpus-03c47a61981d2db6ca9b5c37e405a549fde3ac6dcbd3f199935d0c1c8ba735c1.json');
const index = JSON.parse(await readFile(indexPath, 'utf8')) as {
  entries: {inputId: string; path: string; sha256: string}[];
};
const workerSha256 = sha(await readFile(resolve(root, 'prototype/stages/analyze.py')));
const rows: {inputId: string; path: string; sha256: string; elapsedSeconds: number;
  cpuSeconds: number; clientSeconds: number; remoteCachePath: string | null}[] = [];
for (const folder of ['modal-analysis-trial', 'modal-analysis-recovery', 'modal-analysis-streamed-recovery']) {
  const directory = resolve(root, 'prototype/outputs/costs', folder);
  let names: string[];
  try {names = await readdir(directory);} catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
    throw error;
  }
  for (const name of names.filter(name => name.endsWith('-result.json'))) {
    const path = resolve(directory, name), bytes = await readFile(path);
    const response = JSON.parse(bytes.toString()) as {result: unknown;
      clientElapsedSeconds: unknown; remoteCachePath?: unknown};
    const result = analysisResultSchema.parse(response.result);
    const entry = index.entries.find(entry => entry.inputId === result.inputId);
    if (!entry || name !== `${result.inputId}-result.json` || rows.some(row => row.inputId === result.inputId)) {
      throw new Error('Unexpected or duplicate hosted analysis result.');
    }
    const referenceBytes = await readFile(entry.path);
    if (sha(referenceBytes) !== entry.sha256) throw new Error('Accepted analysis reference changed.');
    const reference = analysisResultSchema.parse(JSON.parse(referenceBytes.toString()));
    for (const key of ['inputId', 'inputSha256', 'sourceSha256', 'transcriptSha256', 'durationSeconds'] as const) {
      if (result[key] !== reference[key]) throw new Error(`Hosted analysis ${key} differs from reference.`);
    }
    for (const key of ['modelSha256', 'opencvVersion', 'numpyVersion', 'maxDimension', 'faceSampleFps',
      'shotThreshold', 'silenceNoiseDb', 'silenceMinSeconds', 'faceScoreThreshold', 'faceNmsThreshold',
      'maxFaces', 'threads', 'chunkSeconds'] as const) {
      if (result.config[key] !== reference.config[key]) throw new Error(`Detector setting ${key} changed.`);
    }
    if (result.config.workerVersion !== 4 || result.config.workerSha256 !== workerSha256) {
      throw new Error('Hosted analysis worker identity differs from the measured implementation.');
    }
    if (typeof response.clientElapsedSeconds !== 'number' || !Number.isFinite(response.clientElapsedSeconds)
      || response.clientElapsedSeconds < 0) throw new Error('Client timing is missing or invalid.');
    rows.push({inputId: result.inputId, path, sha256: sha(bytes), elapsedSeconds: result.metrics.elapsedSeconds,
      cpuSeconds: result.metrics.cpuSeconds, clientSeconds: response.clientElapsedSeconds,
      remoteCachePath: typeof response.remoteCachePath === 'string' ? response.remoteCachePath : null});
  }
}
console.log(JSON.stringify({stage: 'modal_analysis_artifact_audit', verifiedSources: rows.length,
  complete: rows.length === index.entries.length,
  missingInputIds: index.entries.filter(entry => !rows.some(row => row.inputId === entry.inputId)).map(entry => entry.inputId),
  workerSha256, rows}, null, 2));
