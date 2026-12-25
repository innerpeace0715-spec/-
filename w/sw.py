from base import *
with P() as p:
  start(p,1000,560)
  p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
  print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P;h.S.min=660;const W=x('Se');W.next=0;W.t=900;W.cl=.3;W.rain=0;const ap=x('En')[0];await go(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1);h.G.mode='foot';const o=S.p.clone(),D=[];const dr=x('dr');
  for(let c=0;c<5;c++){const L=dr(140+c*8);L.pat=0;const q=x('vs')(o.x+(c-2)*1.15,o.y,o.z,0,c<3?x('hxpSw')(L,{L,cop:1,stay:!0,st:'idle',t:9999}):{L:x('nR')(c),cop:1,stay:!0,st:'idle',t:9999});D.push(q)}
  S.p.x-=30;h.G.cine=(E,k)=>{k.position.set(o.x+.6,o.y+1.5,o.z+4.6);k.up.set(0,1,0);k.fov=32;k.updateProjectionMatrix();k.lookAt(o.x,o.y+1.05,o.z);D.forEach((q,i)=>{q.h=[.2,1.6,3.3,.2,.2][i];q.v=0;q.pose=[15,9,0,9,0][i];q.fph=[0,0,0,0,0][i];q.D=4.6})};await R(30);await shot();return h.G.errN}"""));p.shot('sw')
