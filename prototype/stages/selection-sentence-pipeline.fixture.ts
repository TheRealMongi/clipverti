import {transcriptSchema} from './transcript-schema.ts';
import {analysisResultSchema} from './analysis-schema.ts';
export function pipelineFixture(words = [
  {text: 'Complete.', start: 10, end: 11}, {text: 'Point.', start: 30, end: 31},
  {text: 'Payoff.', start: 50, end: 51}, {text: 'Another.', start: 70, end: 71},
]) {
  const transcript = transcriptSchema.parse({schemaVersion: 1, stage: 'transcription', jobId: 'test', inputId: 'TEST',
    inputSha256: 'a'.repeat(64), sourceSha256: 'b'.repeat(64), durationSeconds: 1800, language: 'en',
    config: {provider: 'deepgram', model: 'nova-3', diarizationModel: 'nova-3', modelVersions: {nova: '3'},
      adapterVersion: 1, requestId: '00000000-0000-4000-8000-000000000000', rawResponseSha256: 'd'.repeat(64)},
    segments: [{start: 0, end: 1800, text: words.map(w => w.text).join(' '), words: words.map(w =>
      ({...w, speaker: 'SPEAKER_00', alignment: 'aligned'}))}],
    speakerTurns: [{start: 0, end: 1800, speaker: 'SPEAKER_00'}], qualityStatus: 'complete', runtime: {test: '1'},
    metrics: {sourceMinutes: 30, elapsedSeconds: 1, extractSeconds: null, transcribeSeconds: null, alignSeconds: null,
      diarizeSeconds: null, gpuSeconds: null, wordCount: words.length, unalignedWordCount: 0, unassignedSpeakerCount: 0}});
  const analysis = analysisResultSchema.parse({schemaVersion: 1, stage: 'analysis', jobId: 'test', inputId: 'TEST',
    inputSha256: 'c'.repeat(64), sourceSha256: transcript.sourceSha256, transcriptSha256: 'e'.repeat(64), durationSeconds: 1800,
    config: {workerVersion: 4, chunkSeconds: 60, modelPath: 'model', modelSha256: 'd'.repeat(64), workerSha256: 'e'.repeat(64),
      ffmpegVersion: 'test', opencvVersion: '4.13.0', numpyVersion: '2.2.6', maxDimension: 640, faceSampleFps: 2,
      shotThreshold: 10, silenceNoiseDb: -35, silenceMinSeconds: .35, faceScoreThreshold: .8, faceNmsThreshold: .3, maxFaces: 20, threads: 2},
    media: {width: 640, height: 360, sampleWidth: 640, sampleHeight: 360, audioPresent: true, sourceOriginSeconds: 0, videoEndSeconds: 1800},
    shots: [{start: 0, end: 1800, cutScore: null}], silences: [], faceSamples: Array.from({length: 3600}, (_, i) => ({time: i / 2, faces: [], truncated: false})),
    metrics: {elapsedSeconds: 2, mediaPassSeconds: 1, faceInferenceSeconds: .5, cpuSeconds: 1, gpuSeconds: 0,
      billedUSD: null, sampleCount: 3600, samplesWithFaces: 0}, runtime: {test: '1'}});
  return {transcript, analysis};
}
