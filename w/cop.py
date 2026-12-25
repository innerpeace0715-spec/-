from base import *
import sys
with P() as p:
  start(p,960,540)
  p.ev("async()=>{const x=HW.x_;x('M').six=0;x('M').hp=100;window.HX=x;x('M').flags.nocop=0;x('M').cheat=0}")
  for lv in (1,2,3,4):
    print(lv,p.ev("""async(lv)=>{const h=HW,x=h.x_,S=h.P,G=h.G;x('bs')(6);await go(875,1125);G.want=lv+.05;const o=[];let c0=0,down=0,near=0,mn=99,hits=0,ov=0,hp=100,busted=0;x('M').hp=100;x('hwxW').lk={x:S.p.x,z:S.p.z};
     const B=x('B');for(let i=0;i<60*28;i++){B.ly=1;B.my=1;S.v.x=Math.sin(S.h)*1.7;S.v.z=Math.cos(S.h)*1.7;h.step(1/60,1/60);if(i%30===29)await sl(0);const L=x('Wt').filter(q=>q.cop&&q.st==='fight');c0=Math.max(c0,L.length);for(const q of L){mn=Math.min(mn,q.D);if(q.D<1.4)near++}if(S.down>0)down++;if(x('M').hp<hp){hits++;hp=x('M').hp}const P=x('Wt').filter(q=>q.D<25&&q.st!=='down');for(let a=0;a<P.length;a++)for(let b=a+1;b<P.length;b++)if(Math.hypot(P[a].p.x-P[b].p.x,P[a].p.z-P[b].p.z)<.4)ov++;if(G.busy){busted=i;break}}
     return {cops:c0,near,down,hits,hp:hp.toFixed(0),mn:mn.toFixed(2),ov,busted,w:G.want.toFixed(1),err:G.errN||0,pos:[S.p.x|0,S.p.z|0]}}""",lv))
