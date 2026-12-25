from base import *
with P() as p:
    start(p,1100,620)
    print(p.ev("""async()=>{const h=HW,x=h.x_;h.S.min=840;window.res=null;x('Mi')({t:'t',race:1,async run(){const w=x('wc');const r=w(0,{laps:3,grid:5});await R(1);window.rr=r;const o=await r;window.res=o;await x('hwrPod')(o,0);window.pdone=1;await x('Js')();x('hwrRsT')(o,0,1e6)()},quit(){}});for(let i=0;i<60&&!(x('di').on);i++)await R(10);const d=x('di');const n0=d.cars.map(c=>[c.psn]);
      /* 가만히 두고 AI 경주를 본다 */ let mk=0,ov=0,ps=d.cars.map(c=>c);let last=null;const la=[];for(let i=0;i<6;i++){await R(60);mk=Math.max(mk,d.cars.filter(c=>c.mk>0).length);const o=d.order.filter(q=>q.c).map(q=>q.c.g[0]).join();if(last&&o!==last)ov++;last=o;la.push(Math.max(...d.cars.map(c=>Math.abs(c.la))).toFixed(1))}
      const sp=d.cars.map(c=>[c.g[0],c.psn,c.lap,c.s|0,+c.v.toFixed(1),c.out?1:0]);d.fin=d.t;d.cls=1;d.pen=0;d.place=2;await R(400);return [mk,ov,Math.max(...la),sp,h.G.errN,!!x('hwrPd')]}"""))
    for i,t in enumerate([2.5,7.5,11.5,15]):
        print(p.ev("async()=>{const x=HW.x_;for(let i=0;i<900&&x('hwrPd')&&x('hwrPd').t<%f;i++)await R(2);await shot();return [x('hwrPd')&&x('hwrPd').t,HW.G.errN]}"%t)); p.shot('p%d'%i)
    print(p.ev("async()=>{for(let i=0;i<40&&!window.pdone;i++)await R(30);await R(300);await shot();return [window.pdone,HW.G.mode,HW.P.hide,HW.G.track&&1,HW.G.cine&&1,JSON.stringify(window.res),HW.G.errN]}")); p.shot('p4')
