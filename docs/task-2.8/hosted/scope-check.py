"""Read-only approved fixture counts; reject import summaries and ambiguous output."""
import json,re,subprocess,sys
from pathlib import Path
EXPECTED={'projects':1,'fixture_projects':1,'fixture_clips':1,'fixture_confirmations':1,'deletion_jobs':0}
def decode(text):
    decoder=json.JSONDecoder()
    for match in re.finditer(r'(?m)^\s*(?=\[)',text):
        try: payload,end=decoder.raw_decode(text[match.end():])
        except json.JSONDecodeError: continue
        if text[match.end()+end:].strip(): continue
        if not isinstance(payload,list) or len(payload)!=1: continue
        item=payload[0]
        if not isinstance(item,dict) or item.get('success') is not True: continue
        rows=item.get('results')
        if not isinstance(rows,list) or len(rows)!=1 or not isinstance(rows[0],dict): continue
        row=rows[0]
        if set(row)!=set(EXPECTED) or not all(type(value) is int for value in row.values()): continue
        if row!=EXPECTED: raise ValueError('Unexpected fixture counts; stop before deletion')
        return row
    raise ValueError('No valid D1 SELECT count result; stop before deletion')
if sys.argv[1:]==['--self-test']:
    valid=json.dumps([{'success':True,'results':[EXPECTED]}])
    assert decode(valid)==EXPECTED
    assert decode('Upload progress\n'+valid)==EXPECTED
    for value in ['malformed',json.dumps([{'success':True,'results':[{'Total queries executed':1}]}]),json.dumps([{'success':False,'results':[EXPECTED]}]),json.dumps([{'success':True,'results':[{**EXPECTED,'projects':2}]}])]:
        try: decode(value)
        except ValueError: pass
        else: raise AssertionError('Invalid fixture output accepted')
    print('Scope reader self-tests passed (6 cases).')
    raise SystemExit(0)
root=Path(__file__).resolve().parents[3]
sql=(root/'.cache/task-2.8-hosted/before.sql').read_text().strip()
if not sql.upper().startswith('SELECT ') or sql.count(';')!=1 or not sql.endswith(';'):raise SystemExit('Expected one trusted SELECT only')
result=subprocess.run(['pnpm','exec','wrangler','d1','execute','clipverti-preview','--env','preview','--remote','--command',sql,'--json'],cwd=root/'apps/web',capture_output=True,text=True,timeout=60)
if result.returncode:raise SystemExit('Read-only fixture query failed; stop before deletion')
row=decode(result.stdout)
(root/'docs/task-2.8/hosted/fixture-scope-verified.json').write_text(json.dumps({'passed':True,'counts':row,'readOnly':True,'fixtureUploadsRepeated':False},indent=2)+'\n')
print(json.dumps({'fixtureScopeVerified':True,**row}))
