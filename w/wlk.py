from base import *
import sys
# 주인공이 걷고 뛰는 모습: 옆에서 연속 프레임, 비탈 포함
with P() as p:
  start(p,1000,560)
  p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
  print(p.ev("""async()=>{const h=HW,x=h.x_;h.S.min=660;const W=x('Se');W.next=0;W.t=900;W.cl=.3;W.rain=0;const ap=x('En')[0];await go(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1);h.G.mode='foot';
  const o=h.P.p.clone(),D=[];const V_=[0,1.4,3.1,4.6,6.1];const dr=x('dr');for(let r=0;r<2;r++)for(let c=0;c<8;c++){const X=o.x+(c-3.5)*1.25,Z=o.z-r*2.6;const q=x('vs')(X,o.y,Z,0,{L:dr(140+r*8),stay:!0,st:'idle',t:9999});q.p.set(X,o.y,Z);q._=[c/8*6.283,r?1.25:.42];D.push(q)}
  h.P.p.x-=30;h.G.cine=(E,k)=>{k.position.set(o.x,o.y+1.5,o.z+9);k.up.set(0,1,0);k.fov=32;k.updateProjectionMatrix();k.lookAt(o.x,o.y+.95,o.z);for(const q of D){q.h=1.2;q.v=0;q.am=q._[1];q.ph=q._[0];q.pose=0}};await R(30);await shot();return h.G.errN}"""));p.shot('wlk')
