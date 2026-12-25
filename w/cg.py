from base import *
import base64
with P() as p:
  start(p,640,360)
  r=p.ev("""async()=>{const x=HW.x_,U=[];const mk=(n,ks,T)=>{const c=document.createElement('canvas');c.width=600;c.height=320;const o=c.getContext('2d');const g_=x(n)();for(const k of ks){g_.press(k);for(let i=0;i<T;i++)g_.step?.(1/30)}g_.draw(o);U.push(c.toDataURL('image/png'))};HW.S.cheat=0;const K=n=>x(n)().keys.map(k=>k.k+':'+k.t).join(' ');mk('hwfBJg',['a'],50);mk('hwfRLg',['a'],30);mk('hwfSLg',['a'],100);mk('hwfFg',['a'],8);return [U,[K('hwfBJg'),K('hwfRLg'),K('hwfSLg')]]}""")
  print(r[1])
  for i,u in enumerate(r[0]):open(f'/home/claude/w/cg{i}.png','wb').write(base64.b64decode(u.split(',')[1]))
