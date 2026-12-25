from base import *
import sys
with P() as p:
  start(p,960,540)
  print('\n'.join(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G,M=x('M');M.six=0;M.flags.nocop=0;await go(875,1125);G.want=1.05;const o=[];const f=(q)=>{};
   const q=x('hwxCop1')(S.p.x+9,S.p.y,S.p.z,0,{});x('_i')(q);x('hwxW').lk={x:S.p.x,z:S.p.z};let hd=S.h;const F0=G.fightAI;let last;G.fightAI=(e,t,n)=>{const r=F0(e,t,n);if(e===q)last=[r&&r.map(v=>+v.toFixed(1)),e.stag,e.pose];return r};
   for(let i=0;i<60*9;i++){S.h=hd;S.v.x=Math.sin(hd)*1.7;S.v.z=Math.cos(hd)*1.7;h.step(1/60,1/60);if(i%30===29)await sl(0);if(i%60===59)o.push(JSON.stringify([q.D.toFixed(1),q.v.toFixed(2),q.st,last,x('hwxW').st,q.wlT,q.p.x|0,q.p.z|0,S.p.x|0,S.p.z|0,G.want,S.down,S.v.x]))}
   G.fightAI=F0;return o}""")))
