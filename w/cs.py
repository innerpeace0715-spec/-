from base import *
import sys
# 차 줄 세우기: cs.py out yaw car[:color[:finish]] ...
out=sys.argv[1];ya=float(sys.argv[2]);L=[a.split(':') for a in sys.argv[3:]]
with P() as p:
  start(p,1500,760)
  p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
  print(p.ev("""async([L,ya])=>{const h=HW,x=h.x_;h.S.min=560;const W=x('Se');W.next=0;W.t=900;W.cl=.35;W.rain=0;const ap=x('En')[0];await go(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1);h.G.mode='foot';const o=h.P.p.clone();h.P.p.x-=60;const C=[],n=L.length,pr=Math.min(4,Math.ceil(n/Math.ceil(n/4)));
  L.forEach(([m,c,f],i)=>{const r=i/pr|0,X=o.x+(i%pr-(pr-1)/2)*(ya>1&&ya<2?5.6:4.3),Z=o.z-r*8.2;const k=new h.Car(m,X,o.y+.4,Z,ya,{m,color:c||'#b8201c',fin:+(f||0),kt:{}});k.col=c||'#b8201c';k.u={m,color:k.col,fin:+(f||0),kt:{}};k.hb=1;k.stay=1;h.phys.push(k);(x('sn')).push(k);C.push(k)});
  h.G.cine=(E,k)=>{const R=Math.ceil(n/pr);k.position.set(o.x+1,o.y+(R>1?4.6:2.1),o.z+(pr*2.4+3.2));k.up.set(0,1,0);k.lookAt(o.x,o.y+.45,o.z-(R-1)*3.2)};for(let i=0;i<40;i++){await R(2);await sl(120)}await shot();return [h.G.errN,C.map(k=>k.m+':'+!!x('ju')[k.m])].join(' ')}""",[L,ya]));p.shot(out)
