"""Capture only the two approved signing fields without terminal echo or output."""
import json,os,sys,termios
from pathlib import Path
fd=sys.stdin.fileno(); prior=termios.tcgetattr(fd); mode=termios.tcgetattr(fd);mode[3]&=~termios.ECHO
termios.tcsetattr(fd,termios.TCSANOW,mode)
try:
 print('Ready for private signing fields.',flush=True)
 value=json.loads(sys.stdin.readline(8193))
 required={'R2_UPLOAD_ACCESS_KEY_ID','R2_UPLOAD_SECRET_ACCESS_KEY'}
 if set(value)!=required or any(not isinstance(v,str) or not 16<=len(v)<=128 or '\n' in v or '\r' in v for v in value.values()):raise ValueError('Invalid signing fields')
 path=Path(__file__).resolve().parents[3]/'.env.uploads-preview'
 out=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
 with os.fdopen(out,'w') as f:
  for k in sorted(value):f.write(k+'='+value[k]+'\n')
 print('Saved exactly two private signing fields with mode0600.',flush=True)
finally:termios.tcsetattr(fd,termios.TCSANOW,prior)
