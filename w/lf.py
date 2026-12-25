from base import *
exec(open('sm.py').read().split('with P()')[0].split('from base import *')[1])
with P() as p:
    start(p); p.ev("()=>{"+KD+"}")
    print(p.ev("""async()=>{const h=HW,x=h.x_,o=[];const L=x('is').filter(b=>b.t==='tw_slab').sort((a,b)=>Math.hypot(a.x-900,a.z-1100)-Math.hypot(b.x-900,b.z-1100)),b=L[1];window.bb=b;const f=x('ds')(b);await go(f.x+Math.sin(b.h)*3,f.z+Math.cos(b.h)*3,b.y);h.P.yaw=h.P.h=b.h+Math.PI;kd('KeyW',1);for(let n=0;n<300&&!h.G.inside;n++)await R(1);await R(20);kd('KeyW',0);return !!h.G.inside}""")); p.ev(S); p.shot('l0')
    print(p.ev("""async()=>{const h=HW,x=h.x_,b=bb;const I=h.G.inside,[t,n,i]=I.lift;const Q=x('me')(b,t,n+2.6);h.P.p.x=Q[0];h.P.p.z=Q[1];h.P.yaw=h.P.h=b.h+Math.PI+i;await R(40);return [t,n,i,I.lfL.o]}""")); p.ev(S); p.shot('l1')
    print(p.ev("""async()=>{const h=HW,x=h.x_,b=bb;kd('KeyW',1);let n=0;for(;n<200&&!h.G.ui;n++)await R(1);kd('KeyW',0);await R(3);const u=h.G.ui;const m=btn('12층');await R(2);const g0=h.G.ui;h.P.yaw+=Math.PI;await R(50);const T0=performance.now();return [n,u,m,g0,x('hwxSd').ph,h.G.inside.f,x('hwxLL')(h.G.inside,...x('Pn')(b,h.P.p.x,h.P.p.z)).map(v=>v.toFixed(2)).join()]}""")); p.ev(S); p.shot('l2')
    print(p.ev("""async()=>{const h=HW,x=h.x_;let n=0;const q=x('hwxSd');for(;n<900&&q.ph;n++)await R(1);await R(50);const I=h.G.inside;const r=[n,I.f,I.kind,q.T,(h.P.p.y-I.y).toFixed(2)];kd('KeyW',1);await R(60);kd('KeyW',0);await R(5);r.push(x('hwxLL')(I,...x('Pn')(I.b,h.P.p.x,h.P.p.z)).map(v=>v.toFixed(2)).join(),h.G.errN);return r}""")); p.ev(S); p.shot('l3')
