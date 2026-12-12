"""Check would-be publication paths against private files without printing values."""
import json,re,subprocess
from pathlib import Path
root=Path.cwd()
r=subprocess.run(['git','ls-files','--modified','--others','--exclude-standard','-z'],capture_output=True,check=True)
files=sorted(set(x.decode() for x in r.stdout.split(b'\0') if x))
values=[]
for name in ['.env.prototype','.env.uploads-preview']:
 p=root/name
 if p.exists():
  for line in p.read_text().splitlines():
   if '='not in line or line.lstrip().startswith('#'):continue
   k,v=line.split('=',1);v=v.strip().strip('\"\'')
   if re.search(r'TOKEN|SECRET|API_KEY|ACCESS_KEY|PRIVATE_KEY',k) and len(v)>=16:values.append(v.encode())
for p in (root/'.cache/task-2.6-secrets').glob('*.json'):
 d=json.loads(p.read_text());values += [v.encode() for k,v in d.items() if 'SECRET'in k and isinstance(v,str) and len(v)>=16]
findings=[];sizes=[]
for name in files:
 p=root/name
 if not p.is_file():continue
 size=p.stat().st_size;sizes.append((size,name));data=p.read_bytes()
 if any(v in data for v in values):findings.append({'path':name,'kind':'actual private credential match'})
 if re.search(r'(^|/)(\.env(?:\.|$)|\.dev\.vars(?:\.|$)|fixture-private\.json$|proof-secret\.json$)',name):findings.append({'path':name,'kind':'private configuration path'})
 if re.search(rb'-----BEGIN OPENSSH PRIVATE KEY-----\r?\n[A-Za-z0-9+/=\r\n]+-----END OPENSSH PRIVATE KEY-----', data):findings.append({'path':name,'kind':'private SSH key block'})
 if size>=90*1024*1024:findings.append({'path':name,'kind':'oversized publication artifact'})
receipt={'passed':not findings,'candidateFiles':len(files),'totalBytes':sum(s for s,_ in sizes),'findings':findings,'largestFiles':[{'path':n,'bytes':s} for s,n in sorted(sizes,reverse=True)[:5]],'actualPrivateValuesPrinted':False}
p=root/'docs/git/task-3.5/publication-check.json';p.write_text(json.dumps(receipt,indent=2)+'\n');print(json.dumps(receipt,indent=2));raise SystemExit(0 if receipt['passed'] else 1)
