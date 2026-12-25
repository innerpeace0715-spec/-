from base import *
exec(open('sm.py').read().split('with P()')[0].split('from base import *')[1])
with P() as p:
    start(p); p.ev("()=>{"+KD+"}")
    print(p.ev("""async()=>{const h=HW,x=h.x_,o=[];const L=x('is').filter(b=>b.t==='tw_slab').sort((a,b)=>Math.hypot(a.x-900,a.z-1100)-Math.hypot(b.x-900,b.z-1100)),b=L[1];window.bb=b;const f=x('ds')(b);await go(f.x+Math.sin(b.h)*3,f.z+Math.cos(b.h)*3,b.y);h.P.yaw=h.P.h=b.h+Math.PI;kd('KeyW',1);for(let n=0;n<300&&!h.G.inside;n++)await R(1);await R(2);kd('KeyW',0);return [!!h.G.inside,h.G.cam.position.toArray().map(v=>v.toFixed(1)).join(),h.P.p.toArray().map(v=>v.toFixed(1)).join()]}""")); p.ev(S); p.shot('l0')
    print(p.ev("async()=>{kd('KeyW',1);await R(25);kd('KeyW',0);await R(2);const h=HW,b=bb;return [HW.x_('Pn')(b,h.G.cam.position.x,h.G.cam.position.z),HW.x_('Pn')(b,h.P.p.x,h.P.p.z),h.G.cam.position.y-b.y]}")); p.ev(S); p.shot('l1')
    print(p.ev("async()=>{kd('KeyW',1);await R(60);kd('KeyW',0);await R(2);const h=HW,b=bb;return [HW.x_('Pn')(b,h.G.cam.position.x,h.G.cam.position.z),HW.x_('Pn')(b,h.P.p.x,h.P.p.z)]}")); p.ev(S); p.shot('l2')
