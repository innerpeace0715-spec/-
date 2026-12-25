from base import *
import sys
JS="""async(A)=>{const h=HW,x=h.x_;h.S.min=780;const yi=x('yi');const hw=yi.filter(e=>e.len>150&&e.hw>7).sort((a,b)=>b.hw-a.hw)[0];const i=(hw.P.length/6|0)*3;const ap=x('En')[0];await go(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1);h.G.free=0;for(const m of x('an'))m.car.p.y-=500;
const c=await car(A.m);const p0=c.p.clone();const ks=x('ks'),J=x('hwj');x('B').src='key';const L=[];const ke=x('ke');
/* 넓은 바닥 대신 진행 방향 유지 */
const log=(t)=>L.push([t,+(Math.hypot(c.v.x,c.v.z)*3.6).toFixed(0),+(c.h).toFixed(2),+(ke(Math.atan2(c.v.x,c.v.z)-c.h)).toFixed(2),J.on,J.lv,+J.b.toFixed(2),+J.g.toFixed(2)]);
c.v.set(Math.sin(c.h)*A.v,0,Math.cos(c.h)*A.v);ks.KeyW=1;await R(20);log('start');
for(const k of A.k)ks[k]=1;for(let q=0;q<A.n;q++){await R(12);log((q+1)*.2)}
if(A.s){await shot()}
for(const k of A.k)ks[k]=0;for(let q=0;q<4;q++){await R(12);log('rel'+q)}ks.KeyW=0;return [L.map(a=>a.join(' ')).join('\\n'),h.G.errN||0]}"""
with P() as p:
  start(p,1280,720)
  for a in [dict(m='car_sed',v=25,k=['Space','KeyD'],n=12,s=1),dict(m='car_sed',v=18,k=['ShiftLeft','KeyA'],n=6,s=0),dict(m='car_sed',v=0,k=['ShiftLeft','KeyA'],n=6,s=0),dict(m='car_sed',v=20,k=['KeyA'],n=6,s=0)]:
    r=p.ev(JS,a);print(a['k'],a['v']);print(r[0],r[1])
    if a['s']:p.shot('dk')
