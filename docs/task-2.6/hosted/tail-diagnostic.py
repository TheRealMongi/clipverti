"""Bounded preview tail; discard raw request metadata and emit only allowlisted events."""
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import threading

STAGES={'state','verifier','token_exchange','token_schema','identity_verification','identity_persistence','session_confirmation','callback'}
CATEGORIES={'ok','failed','http_error','expired','signature','claims','jwks','schema'}
def sanitize(value):
    if not isinstance(value,dict) or value.get('event')!='clipverti_google_diagnostic': return None
    if value.get('stage') not in STAGES or value.get('category') not in CATEGORIES: return None
    result={k:value[k] for k in ('event','stage','category')}
    status=value.get('httpStatus')
    if type(status) is int and 100<=status<=599: result['httpStatus']=status
    return result
if sys.argv[1:]==['--self-test']:
    fixture={'event':'clipverti_google_diagnostic','stage':'token_exchange','category':'http_error','httpStatus':400,'token':'never-print','url':'never-print','email':'never-print'}
    assert sanitize(fixture)=={'event':'clipverti_google_diagnostic','stage':'token_exchange','category':'http_error','httpStatus':400}
    assert sanitize({'event':'wrong','stage':'state','category':'ok'}) is None
    assert sanitize({'event':'clipverti_google_diagnostic','stage':'secret','category':'ok'}) is None
    print('Sanitizer self-test passed; sensitive fields discarded.')
    raise SystemExit(0)
root=Path(__file__).resolve().parents[3]
receipt=root/'docs/task-2.6/hosted/preview-diagnostic-events.json'
events=[]
env={**os.environ,'CLOUDFLARE_ACCOUNT_ID':'7f5b0b8b0b9a6b6ff21ca2ef97a34476','WRANGLER_SEND_METRICS':'false','WRANGLER_WRITE_LOGS':'false'}
env.pop('WRANGLER_LOG_PATH',None)
# stderr is discarded; stdout is parsed in memory, never saved or forwarded raw.
proc=subprocess.Popen(['pnpm','exec','wrangler','tail','clipverti-web-preview','--env','preview','--format','json'],cwd=root/'apps/web',env=env,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True,start_new_session=True)
def stop():
    if proc.poll() is None: os.killpg(proc.pid,signal.SIGTERM)
timed_out=threading.Event()
def timeout():
    timed_out.set();stop()
timer=threading.Timer(180,timeout);timer.start()
print('Sanitizing preview tail started; bounded to180 seconds.',flush=True)
decoder=json.JSONDecoder();buffer=''
try:
    for line in proc.stdout:
        if 'Connected to clipverti-web-preview, waiting for logs' in line:
            print('Preview diagnostic reader connected.',flush=True)
        buffer+=line
        while True:
            pos=buffer.find('{')
            if pos<0: buffer='';break
            buffer=buffer[pos:]
            try: value,end=decoder.raw_decode(buffer)
            except json.JSONDecodeError:
                if len(buffer)>2_000_000: buffer=''
                break
            buffer=buffer[end:]
            if not isinstance(value,dict): continue
            for log in value.get('logs',[]):
                if not isinstance(log,dict): continue
                for message in log.get('message',[]):
                    if not isinstance(message,str): continue
                    try: candidate=json.loads(message)
                    except json.JSONDecodeError: continue
                    clean=sanitize(candidate)
                    if clean:
                        events.append(clean);receipt.write_text(json.dumps({'events':events,'rawMetadataSaved':False},indent=2)+'\n')
                        print(json.dumps(clean),flush=True)
finally:
    timer.cancel();stop();child_exit=proc.wait();print(json.dumps({'sanitizedEvents':len(events),'tailStopped':True,'childExitCode':child_exit,'boundedTimeout':timed_out.is_set()}),flush=True)
if child_exit!=0 and not timed_out.is_set():
    raise SystemExit(1)
