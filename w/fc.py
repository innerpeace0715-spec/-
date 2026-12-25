from base import *
import sys
# 거리 여러 곳을 낮에 본다: fc.py out n min
out=sys.argv[1];mn=int(sys.argv[2])
with P() as p:
  start(p,960,540)
  p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
  for i,(X,Z) in enumerate(eval(sys.argv[3])):
    p.ev("""async([X,Z,mn])=>{const h=HW,x=h.x_;h.S.min=mn;const W=x('Se');W.next=0;W.t=900;W.cl=.25;W.rain=0;const q=x('bi')(X,Z);await go(q.x,q.z,q.y);h.G.car=null;h.G.mode='foot';const e=x('xi')(q.x,q.z),f=x('fe');x('te')(e.e,e.e.len*.4,-1.5,f);const o={x:f.x,y:f.y+2.6,z:f.z,h:f.h};h.G.cine=(E,k)=>{k.position.set(o.x,o.y,o.z);k.up.set(0,1,0);k.fov=62;k.updateProjectionMatrix();k.lookAt(o.x+Math.sin(o.h)*20,o.y+4.6,o.z+Math.cos(o.h)*20)};await R(100);await shot()}""",[X,Z,mn]);p.shot(f'{out}{i}')

from PIL import Image
n=len(eval(sys.argv[3]));I=[Image.open(f'/home/claude/w/{out}{i}.png').convert('RGB') for i in range(n)];C=Image.new('RGB',(1920,540*((n+1)//2)))
for i,a in enumerate(I):C.paste(a,(960*(i%2),540*(i//2)))
C.save(f'/home/claude/w/{out}.png')
