from base import *
import sys
# 쓰러짐 5종을 시간별로: dth.py out  (행=종류, 열=시간)
with P() as p:
  start(p,1300,1000)
  p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
  print(p.ev("""async()=>{const h=HW,x=h.x_;h.S.min=660;const W=x('Se');W.next=0;W.t=900;W.cl=.3;W.rain=0;const ap=x('En')[0];await go(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1);h.G.mode='foot';const o=h.P.p.clone();h.P.p.x-=30;const dr=x('dr'),D=[];const T=[.12,.3,.5,.75,1.1,3];for(let r=0;r<5;r++)for(let c=0;c<6;c++){const X=o.x+(c-2.5)*2.2,Z=o.z-r*2.5;const q=x('vs')(X,o.y,Z,.7,{L:dr(40+r*6+c),stay:!0,st:'idle',t:9999});q.p.set(X,o.y,Z);q._=[30+r,T[c]];D.push(q)}
 h.G.cine=(E,k)=>{k.position.set(o.x,o.y+7.5,o.z+7.2);k.up.set(0,1,0);k.fov=44;k.updateProjectionMatrix();k.lookAt(o.x,o.y,o.z-4.2);for(const q of D){q.h=.7;q.am=0;q.v=0;q.pose=q._[0];q.ph=q._[1]}};await R(30);await shot();return h.G.errN}"""));p.shot('dth')
