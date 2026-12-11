from pathlib import Path
from html import escape
out=['<svg xmlns="http://www.w3.org/2000/svg" width="1302" height="1428" viewBox="0 0 1302 1428">','<rect width="1302" height="1428" fill="#dedee3"/>']
def rect(x,y,w,h,fill,rx=12,stroke=None):
 out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"'+(f' stroke="{stroke}"' if stroke else '')+'/>')
def text(x,y,value,fill,size=16,weight=400):
 out.append(f'<text x="{x}" y="{y}" fill="{fill}" font-family="Inter, sans-serif" font-size="{size}" font-weight="{weight}">{escape(value)}</text>')
for row,dark in enumerate([False,True]):
 for mobile,x,w in [(False,24,824),(True,872,406)]:
  y=24+row*702;h=678
  bg='#000' if dark else '#f2f2f7';card='#1c1c1e' if dark else '#fff';fg='#f5f5f7' if dark else '#1c1c1e';muted='#b6b6b8' if dark else '#636366';border='#48484a' if dark else '#d1d1d6';danger='#ffaaa5' if dark else '#b3261e';ring='#70b8ff' if dark else '#0062cc'
  rect(x,y,w,h,bg);text(x+24,y+40,'Clipverti',fg,22,600);text(x+24,y+65,('Mobile' if mobile else 'Desktop')+' · '+('Dark' if dark else 'Light')+' · proposal',muted,12)
  text(x+24,y+112,'Back to your account',fg,14)
  if not mobile:
   text(x+32,y+194,'Your account',fg,28,600);text(x+32,y+226,'Manage your sign-in and data.',muted,16)
  cx=x+24 if mobile else x+390;cw=w-48 if mobile else 400
  rect(cx,y+148,cw,376,card);text(cx+24,y+190,'Account settings',fg,22,600);text(cx+24,y+226,'you@example.com',muted,15);text(cx+24,y+290,'Delete account',danger,20,600);text(cx+24,y+323,'Remove your account and media.',muted,14);rect(cx+24,y+348,cw-48,48,card,24,danger);text(cx+44,y+378,'Delete account',danger,15,600)
  out.append(f'<rect x="{x}" y="{y+82}" width="{w}" height="{h-82}" rx="12" fill="#000" opacity="0.38"/>')
  dw=w-32 if mobile else 470;dx=x+16 if mobile else x+(w-dw)/2;dy=y+156 if mobile else y+136;dh=484 if mobile else 450
  rect(dx,dy,dw,dh,card,12,border);tx=dx+24
  text(tx,dy+40,'Delete your account?',fg,22,600)
  lines=['Your projects, videos, clips and','remaining credits will be deleted.','This cannot be undone.'] if mobile else ['Your projects, videos, clips and remaining','credits will be permanently deleted.','This cannot be undone.']
  for i,line in enumerate(lines):text(tx,dy+76+i*24,line,muted,15)
  lines=['Upload-rights confirmations are kept','separately while we finalise our','retention policy.']
  for i,line in enumerate(lines):text(tx,dy+162+i*23,line,muted,14)
  text(tx,dy+252,'Type DELETE to confirm',fg,15,500);rect(tx,dy+266,dw-48,48,bg,8,border);text(tx+14,dy+296,'DELETE',muted,16)
  if mobile:
   rect(tx-2,dy+336,dw-44,52,ring,26);rect(tx,dy+338,dw-48,48,card,24,border);text(tx+(dw-48)/2-25,dy+368,'Cancel',fg,15,600)
   rect(tx,dy+402,dw-48,48,danger,24);out.append(f'<rect x="{tx}" y="{dy+402}" width="{dw-48}" height="48" rx="24" fill="{card}" opacity="0.55"/>');text(tx+(dw-48)/2-60,dy+432,'Delete account',fg if dark else '#fff',15,600)
  else:
   rect(tx-2,dy+352,170,52,ring,26);rect(tx,dy+354,166,48,card,24,border);text(tx+54,dy+384,'Cancel',fg,15,600)
   rect(tx+182,dy+354,dw-230,48,danger,24);out.append(f'<rect x="{tx+182}" y="{dy+354}" width="{dw-230}" height="48" rx="24" fill="{card}" opacity="0.55"/>');text(tx+204,dy+384,'Delete account',fg if dark else '#fff',15,600)
  text(x+24,y+h-12,'Delete stays disabled until the typed confirmation matches.',muted,11)
out.append('</svg>')
Path(__file__).with_name('account-delete-design.svg').write_text('\n'.join(out))
