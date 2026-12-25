from base import *
import sys
# 옷 줄 세우기: lk.py out "js(looks)" yaw
out=sys.argv[1];js=sys.argv[2];ya=float(sys.argv[3]) if len(sys.argv)>3 else 0
with P() as p:
  start(p,1500,620)
  p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
  print(p.ev("""async([js,ya])=>{const h=HW,x=h.x_;h.S.min=660;const W=x('Se');W.next=0;W.t=900;W.cl=.3;W.rain=0;const ap=x('En')[0];await go(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1);h.G.free=0;h.G.car=null;h.G.mode='foot';const o=h.P.p.clone();h.P.p.x-=30;const dr=x('dr');const L=eval(js)(dr,x);const n=L.length;const ps=[];L.forEach((l,i)=>{const q=x('vs')(o.x+(i-(n-1)/2)*.62,o.y,o.z,ya,{L:l,stay:!0,st:'idle',t:9999});q.p.set(o.x+(i-(n-1)/2)*.62,o.y,o.z);q.h=ya;ps.push(q)});h.G.cine=(E,k)=>{k.position.set(o.x,o.y+1.15,o.z+n*.335+.5);k.up.set(0,1,0);k.fov=36;k.updateProjectionMatrix();k.lookAt(o.x,o.y+.88,o.z);for(const q of ps){q.h=ya;q.am=0;q.v=0}};await R(50);await shot();return h.G.errN}""",[js,ya]));p.shot(out)
