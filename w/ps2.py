from base import *
with P() as p:
  start(p,1400,700)
  p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
  print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P;h.S.min=660;const W=x('Se');W.next=0;W.t=900;W.cl=.3;W.rain=0;const ap=x('En')[0];await go(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1);const o=S.p.clone(),D=[];
  for(let k=0;k<30;k++){const q=x('vs')(o.x+(k%10-4.5)*1.5,o.y,o.z-((k/10)|0)*2.4,.35,{L:x('dr')(300+k*3),stay:!0,st:'idle',t:9999});q._k=k;D.push(q)}
  S.p.x-=30;h.G.cine=(E,k)=>{k.position.set(o.x,o.y+6,o.z+11);k.up.set(0,1,0);k.fov=48;k.updateProjectionMatrix();k.lookAt(o.x,o.y+.4,o.z-2);for(const q of D){q.v=0;q.am=0;q.ph=0;q.pose=q._k;q.h=.35}};await R(20);await shot();return h.G.errN}"""));p.shot('ps')
