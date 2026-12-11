import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { analysisResultSchema } from './analysis-schema.ts';
import { transcriptSchema } from './transcript-schema.ts';
import { corpusIndexSchema } from './analyze.ts';
import { checksum, manifestSchema } from './transcription-input.ts';
import { publishTranscript } from './transcript-corpus.ts';
import { buildMessages, type SelectionProfile } from './selection-request.ts';
import { selectSections } from './selection-sections.ts';
export { buildMessages, requestBody, selectClips, importSelectionResponse, groqTransport } from './selection-request.ts';
export type { Message, Transport } from './selection-request.ts';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sha = (value: string) => createHash('sha256').update(value).digest('hex');

export async function selectCorpus(transcriptIndexPath: string, analysisIndexPath: string, options: {dryRun: boolean; selectedId?: string; exportRequest?: boolean; firstWindowEnd?: number; profile?: SelectionProfile}) {
  const manifest = manifestSchema.parse(JSON.parse(await readFile(resolve(root, 'prototype/corpus-manifest.json'), 'utf8')));
  await readFile(resolve(root, 'prototype', manifest.permission_record.split('#')[0]!));
  const transcripts = corpusIndexSchema.parse(JSON.parse(await readFile(transcriptIndexPath, 'utf8')));
  const analyses = z.object({schemaVersion: z.literal(1), stage: z.literal('analysis'), transcriptIndexSha256: z.string(),
    completeCorpus: z.literal(true), entries: z.array(z.object({inputId: z.string(), transcriptSha256: z.string(), path: z.string(), sha256: z.string()}).passthrough())}).strict().parse(JSON.parse(await readFile(analysisIndexPath, 'utf8')));
  const eligible = manifest.files.filter(f => f.duration_eligible);
  if (analyses.transcriptIndexSha256 !== await checksum(transcriptIndexPath)
    || transcripts.entries.length !== eligible.length || analyses.entries.length !== eligible.length
    || new Set(analyses.entries.map(a => a.inputId)).size !== eligible.length
    || eligible.some(f => !transcripts.entries.some(t => t.inputId === f.id) || !analyses.entries.some(a => a.inputId === f.id))) throw new Error('Selection corpus indexes do not match the eligible approved inputs.');
  if (options.selectedId && !eligible.some(f => f.id === options.selectedId)) throw new Error('Unknown selection input.');
  if (options.firstWindowEnd !== undefined && !options.selectedId) throw new Error('A window revision requires one explicitly selected source.');
  // Preflight every selected input before any provider submission.
  const prepared = [];
  for (const t of transcripts.entries) {
    if (options.selectedId && t.inputId !== options.selectedId) continue;
    const a = analyses.entries.find(a => a.inputId === t.inputId)!;
    if (a.transcriptSha256 !== t.sha256 || await checksum(t.path) !== t.sha256 || await checksum(a.path) !== a.sha256) throw new Error('Selection input checksum mismatch.');
    const transcript = transcriptSchema.parse(JSON.parse(await readFile(t.path, 'utf8')));
    const analysis = analysisResultSchema.parse(JSON.parse(await readFile(a.path, 'utf8')));
    const source = eligible.find(f => f.id === t.inputId)!;
    if (transcript.inputId !== t.inputId || transcript.sourceSha256 !== t.sourceSha256 || source.sha256 !== t.sourceSha256
      || analysis.transcriptSha256 !== t.sha256) throw new Error('Selection input identity mismatch.');
    buildMessages(transcript, analysis, 10, undefined, options.profile);
    prepared.push({transcriptPath: t.path, analysisPath: a.path});
  }
  const entries = [];
  for (const input of prepared) {
    const entry = await selectSections({...input, outputDir: resolve(root, options.profile ? 'prototype/outputs/selection/context-v2' : 'prototype/outputs/selection'), dryRun: options.dryRun,
      ...(options.profile ? {profile: options.profile} : {}),
      ...(options.exportRequest ? {exportRequest: true} : {}), ...(options.firstWindowEnd !== undefined ? {firstWindowEnd: options.firstWindowEnd} : {})});
    entries.push(entry);
    if (entry.status === 'awaiting_external_response' || entry.status === 'rate_limited') return entry;
  }
  const index = {schemaVersion: 1, stage: 'selection', transcriptIndexSha256: await checksum(transcriptIndexPath),
    analysisIndexSha256: await checksum(analysisIndexPath), completeCorpus: !options.selectedId && !options.dryRun,
    ...(options.profile ? {profile: options.profile, evaluationScope: 'Exposed development trial; not a new blind benchmark.'} : {}), entries};
  const path = resolve(root, 'prototype/outputs/selection', `corpus-${sha(JSON.stringify(index))}.json`);
  await publishTranscript(path, index);
  return {path, videos: entries.length, completeCorpus: index.completeCorpus, dryRun: options.dryRun};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2); let dryRun = false, exportRequest = false;
    let firstWindowEnd: number | undefined;
    let profile: SelectionProfile | undefined;
    while (args[0]?.startsWith('--')) {
      const flag = args.shift();
      if (flag === '--prepare') dryRun = true;
      else if (flag === '--export-request') exportRequest = true;
      else if (flag === '--context-v2') profile = 'context-v2';
      else if (flag === '--first-window-end') {
        firstWindowEnd = Number(args.shift());
        if (!Number.isFinite(firstWindowEnd)) throw new Error('Expected a finite first-window endpoint.');
      } else throw new Error('Unknown selection option.');
    }
    if (dryRun && exportRequest) throw new Error('Choose either preparation or request export.');
    const [transcripts, analyses, selectedId] = args;
    if (!transcripts || !analyses || args.length > 3) throw new Error('Expected [--prepare] TRANSCRIPT_INDEX ANALYSIS_INDEX [INPUT_ID].');
    console.log(JSON.stringify(await selectCorpus(resolve(transcripts), resolve(analyses), {dryRun, exportRequest,
      ...(profile ? {profile} : {}), ...(selectedId ? {selectedId} : {}), ...(firstWindowEnd !== undefined ? {firstWindowEnd} : {})})));
  } catch (error) {console.error(error instanceof Error ? error.message : 'Clip selection failed.'); process.exitCode = 1;}
}
