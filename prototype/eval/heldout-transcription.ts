import {readFile,mkdir,stat,access} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {checksum} from '../stages/transcription-input.ts';
import {deepgramImportRequestSchema} from '../stages/deepgram.ts';
import {requestDeepgram} from '../stages/deepgram-request.ts';
import {publishTranscript} from '../stages/transcript-corpus.ts';
import {blindPicksSchema} from './review.ts';

const prototypeRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const hash=z.string().regex(/^[a-f0-9]{64}$/),ref=z.object({path:z.string().min(1),sha256:hash}).strict();
const sourceSchema=z.object({inputId:z.string(),sourcePath:z.string(),sourceSha256:hash,sizeBytes:z.number().int().positive().max(5_000_000_000),
  durationSeconds:z.number().min(1800).max(5400)}).passthrough();
const scopeSchema=z.object({schemaVersion:z.literal(1),stage:z.literal('heldout_deepgram_scope'),source:ref,audioPreparation:ref,
  audio:ref,request:ref,tariff:ref,implementations:z.array(ref).min(1),inputId:z.string(),sourceSha256:hash,
  audioBytes:z.number().int().positive(),audioSamples16k:z.number().int().positive(),maxAttempts:z.literal(1),
  ceilingNanodollars:z.number().int().positive().max(500_000_000),referenceNanodollars:z.number().int().nonnegative(),
  transport:z.enum(['node','curl']).optional()}).strict();
const implementationPaths=['eval/heldout-transcription.ts','eval/review.ts','stages/deepgram-request.ts','stages/deepgram.ts',
  'stages/transcription-input.ts','stages/transcribe.ts','stages/deepgram-curl.ts'];
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
async function reference(path:string){return {path:resolve(path),sha256:await checksum(path)};}
async function verify(value:z.infer<typeof ref>){if(await checksum(value.path)!==value.sha256)throw Error('Held-out transcription evidence changed; inspect it before execution.');}
async function read(value:z.infer<typeof ref>):Promise<unknown>{await verify(value);return JSON.parse(await readFile(value.path,'utf8')) as unknown;}
async function exists(path:string){try{await access(path);return true;}catch(error){if(error instanceof Error&&'code'in error&&error.code==='ENOENT')return false;throw error;}}
function usdNanodollars(value:string){
  if(!/^\d+\.\d{1,9}$/.test(value))throw Error('Use an exact decimal USD tariff reference.');
  const [whole,fraction]=value.split('.');return BigInt(whole!)*1_000_000_000n+BigInt(fraction!.padEnd(9,'0'));
}

/** Prepares a concrete scope only. It cannot call a provider or create owner authority. */
export async function prepareHeldoutTranscription(sourceValue:unknown,audioValue:unknown,tariffValue:unknown,outputDir:string,
  options:{transport?:'node'|'curl'}={}){
  const transport=z.enum(['node','curl']).optional().parse(options.transport);
  const sourceRef=ref.parse(sourceValue),audioRef=ref.parse(audioValue),tariffRef=ref.parse(tariffValue);
  const source=sourceSchema.parse(await read(sourceRef));
  const prepared=z.object({identity:z.object({source:ref,sourceSha256:hash}).passthrough(),compressed:ref,importRequest:ref,
    pcmSamples16k:z.number().int().positive(),compressedDecodedSamples16k:z.number().int().positive(),compressedBytes:z.number().int().positive(),
    providerRequests:z.literal(0),externalUploadApproved:z.literal(false),spendApproved:z.literal(false)}).passthrough().parse(await read(audioRef));
  if(JSON.stringify(prepared.identity.source)!==JSON.stringify(sourceRef)||prepared.identity.sourceSha256!==source.sourceSha256
    ||prepared.pcmSamples16k!==prepared.compressedDecodedSamples16k)throw Error('Prepared audio does not match the independent source/timing proof.');
  await verify(prepared.compressed);
  const request=deepgramImportRequestSchema.parse(await read(prepared.importRequest));
  if(request.inputId!==source.inputId||request.sourceSha256!==source.sourceSha256||request.audioSha256!==prepared.compressed.sha256
    ||request.sourceOffsetSeconds!==0||request.sourceDurationSeconds!==source.durationSeconds
    ||Math.abs(request.audioDurationSeconds-prepared.compressedDecodedSamples16k/16000)>1e-9
    ||(await stat(prepared.compressed.path)).size!==prepared.compressedBytes)throw Error('Transcription audio/request identity differs.');
  const tariff=z.object({inputId:z.literal(source.inputId),baseReferenceUSDPerMinute:z.string(),diarizationReferenceUSDPerMinute:z.string(),
    proposedCeilingUSD:z.string(),proposedMaxAttempts:z.literal(1),uploadAuthorization:z.literal(false),spendAuthorization:z.literal(false)})
    .passthrough().parse(await read(tariffRef));
  const perMinute=usdNanodollars(tariff.baseReferenceUSDPerMinute)+usdNanodollars(tariff.diarizationReferenceUSDPerMinute);
  const referenceNano=(BigInt(prepared.compressedDecodedSamples16k)*perMinute+959999n)/960000n;
  const ceiling=usdNanodollars(tariff.proposedCeilingUSD);
  if(referenceNano>ceiling||ceiling>500_000_000n)throw Error('The proposed one-attempt transcription reference exceeds its ceiling.');
  const implementations=await Promise.all(implementationPaths.map(p=>reference(resolve(prototypeRoot,p))));
  const scope=scopeSchema.parse({schemaVersion:1,stage:'heldout_deepgram_scope',source:sourceRef,audioPreparation:audioRef,
    audio:prepared.compressed,request:prepared.importRequest,tariff:tariffRef,implementations,inputId:source.inputId,
    sourceSha256:source.sourceSha256,audioBytes:prepared.compressedBytes,audioSamples16k:prepared.compressedDecodedSamples16k,
    maxAttempts:1,ceilingNanodollars:Number(ceiling),referenceNanodollars:Number(referenceNano),
    ...(transport?{transport}:{} )});
  await mkdir(outputDir,{recursive:true,mode:0o700});
  const path=resolve(outputDir,`scope-${digest(scope)}.json`);await publishTranscript(path,scope);
  return {...await reference(path),audioBytes:scope.audioBytes,referenceUSD:scope.referenceNanodollars/1e9,
    proposedCeilingUSD:scope.ceilingNanodollars/1e9,executionAuthorized:false};
}

/** A one-attempt reservation stays held on error; only an existing raw response permits import/reuse. */
export async function runHeldoutTranscription(scopeValue:unknown,approvalValue:unknown,blindValue:unknown,
  options:{submit?:typeof requestDeepgram}={}){
  const scopeRef=ref.parse(scopeValue),approvalRef=ref.parse(approvalValue),blindRef=ref.parse(blindValue);
  const scope=scopeSchema.parse(await read(scopeRef));
  z.object({schemaVersion:z.literal(1),stage:z.literal('heldout_transcription_execution_approval'),approved:z.literal(true),
    approvedBy:z.literal('owner'),approvedAt:z.iso.datetime(),scopeSha256:z.literal(scopeRef.sha256),provider:z.literal('deepgram'),
    uploadCompressedAudio:z.literal(true),maxAttempts:z.literal(1),ceilingNanodollars:z.literal(scope.ceilingNanodollars)}).strict().parse(await read(approvalRef));
  for(const path of implementationPaths)if(!scope.implementations.some(r=>resolve(r.path)===resolve(prototypeRoot,path)))
    throw Error('Held-out transcription scope omits a required implementation.');
  for(const value of [scope.source,scope.audioPreparation,scope.audio,scope.request,scope.tariff,...scope.implementations])await verify(value);
  const source=sourceSchema.parse(await read(scope.source));
  const blind=blindPicksSchema.parse(await read(blindRef));
  if(blind.inputId!==scope.inputId||blind.sourceSha256!==scope.sourceSha256||blind.sourceDuration!==source.durationSeconds)
    throw Error('Frozen blind picks belong to another source.');
  if(source.sourceSha256!==scope.sourceSha256||await checksum(source.sourcePath)!==scope.sourceSha256)
    throw Error('Held-out source bytes differ from the approved scope.');
  const request=deepgramImportRequestSchema.parse(await read(scope.request));
  if(request.inputId!==scope.inputId||request.audioSha256!==scope.audio.sha256||request.sourceSha256!==scope.sourceSha256
    ||request.sourceOffsetSeconds!==0||request.sourceDurationSeconds!==source.durationSeconds
    ||Math.abs(request.audioDurationSeconds-scope.audioSamples16k/16000)>1e-9||(await stat(scope.audio.path)).size!==scope.audioBytes)
    throw Error('Approved transcription request/audio differ from scope.');
  const tariff=z.object({inputId:z.literal(scope.inputId),baseReferenceUSDPerMinute:z.string(),diarizationReferenceUSDPerMinute:z.string(),
    proposedCeilingUSD:z.string(),proposedMaxAttempts:z.literal(1)}).passthrough().parse(await read(scope.tariff));
  const rate=usdNanodollars(tariff.baseReferenceUSDPerMinute)+usdNanodollars(tariff.diarizationReferenceUSDPerMinute);
  const required=(BigInt(scope.audioSamples16k)*rate+959999n)/960000n;
  if(required!==BigInt(scope.referenceNanodollars)||required>BigInt(scope.ceilingNanodollars)
    ||usdNanodollars(tariff.proposedCeilingUSD)!==BigInt(scope.ceilingNanodollars))
    throw Error('Approved transcription tariff reference or ceiling differs.');
  const folder=resolve(dirname(scopeRef.path),`execution-${scopeRef.sha256}`);await mkdir(folder,{recursive:true,mode:0o700});
  await publishTranscript(resolve(folder,'binding.json'),{scope:scopeRef,approval:approvalRef,blindPicks:blindRef});
  const prefix=resolve(folder,scope.inputId),reservationPath=resolve(folder,'one-attempt-reservation.json');
  if(!await exists(`${prefix}.response.json`)){
    if(await exists(reservationPath))throw Error('The single held-out transcription attempt is already reserved; inspect its saved outcome before recovery.');
    if(!options.submit&&!/^[A-Za-z0-9]{40}$/.test(process.env.DEEPGRAM_API_KEY?.trim()??''))
      throw Error('Configure the private Deepgram credential before reserving a new attempt.');
    await publishTranscript(reservationPath,{schemaVersion:1,scopeSha256:scopeRef.sha256,audioSha256:scope.audio.sha256,
      maxAttempts:1,ceilingNanodollars:scope.ceilingNanodollars,referenceNanodollars:scope.referenceNanodollars});
    // Exclusive attempt marker protects concurrent callers before either reaches the network.
    const claimed=resolve(folder,'.submission-claimed');
    try{await mkdir(claimed,{mode:0o700});}catch{throw Error('Held-out transcription submission was already claimed; no second upload.');}
  }
  return (options.submit??requestDeepgram)(request,scope.audio.path,prefix,{transport:scope.transport??'node'});
}
