from base import *
JS="""async()=>{const h=HW,x=h.x_;h.S.min=780;const yi=x('yi');const hw=yi.filter(e=>e.c===%d&&e.len>150).sort((a,b)=>b.len-a.len)[0];const i=(hw.P.length/6|0)*3;const X=hw.P[i],Z=hw.P[i+2],Y=hw.P[i+1];await go(X,Z,Y);h.G.free=0;
let ov=0,sp={},bad=0,mx=0;const an=x('an');const T0=h.G.t;let ll=new Map(),sigs=0;for(let k=0;k<900;k++){await R(1);let q=an;for(const m of q){if(!m.kin)continue;const o=ll.get(m.id);if(o&&!m.j&&!o.j){const d=Math.hypot(m.car.p.x-o.x,m.car.p.z-o.z);const ex=(m.v+.5)*h.G.dt*1.6+.12;if(d>ex&&d>mx)mx=d;if(o.l!==m.l&&o.e===m.e)ov++}ll.set(m.id,{x:m.car.p.x,z:m.car.p.z,l:m.l,j:!!m.j,e:m.e});if(m.sg)sigs++}}
for(const m of an)if(m.kin&&!m.j&&m.v>1){(sp[m.e.c]??=[]).push(m.v*3.6)}
let cr=0;for(let a=0;a<an.length;a++)for(let b=0;b<a;b++){const A=an[a].car,B=an[b].car;if(an[a].stay||an[b].stay)continue;if(Math.hypot(A.p.x-B.p.x,A.p.z-B.p.z)<1.7&&Math.abs(A.p.y-B.p.y)<2)cr++}
const o={};for(const k in sp){const a=sp[k].sort((p,q)=>p-q);o[k]=[a.length,a[0]|0,a[a.length>>1]|0,a[a.length-1]|0]}return {n:an.length,ov,mx,sigs,cr,o,err:h.G.errN||0,dt:h.G.t-T0}}"""
import sys
with P() as p:
  start(p)
  for c in map(int,sys.argv[1:]): print(c,p.ev(JS%c))
