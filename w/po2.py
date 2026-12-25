from base import *
W="()=>{const h=HW,W=h.W2;return {want:+h.G.want.toFixed(2),st:W.st,un:+W.un.toFixed(1),R:W.R|0,rec:+W.rec.toFixed(2),heat:W.heat&&[W.heat.lv,W.heat.t|0,W.heat.R],cps:W.cps.length,blk:W.blk.length,hel:!!W.hel,cops:h.x_('Bi').length,ped:h.x_('Wt').filter(p=>p.cop).length,err:h.G.errN,kn:Object.keys(W.kn).join(),mode:h.G.mode,flat:h.G.car&&h.G.car.flat,down:h.P.down,ui:h.G.ui&&document.querySelector('#mn').innerText.slice(0,120)}}"
S="async()=>{await shot()}"
with P() as p:
    start(p)
    p.ev("async()=>{const h=HW;h.S.flags.nocop=0;await R(200);h.x_('Sn')(1.6,'폭행');await R(420)}"); print('called',p.ev(W))
    # lost + map
    p.ev("async()=>{const W=HW.W2;await R(500)}"); print('lost?',p.ev(W)); p.ev(S); p.shot('q1')
    # surrender: put cop near
    r=p.ev("async()=>{const h=HW;h.G.want=1.1;for(let i=0;i<40;i++){await R(60);if(h.W2.nr<20&&h.W2.seen)break}return [h.W2.nr,h.W2.seen,document.querySelector('#pr')?.innerText,h.G.qact&&h.G.qact.label]}"); print('near',r,p.ev(W)); p.ev(S); p.shot('q2')
    # escape -> heat
    print(p.ev("async()=>{const h=HW;h.x_('bs')();await R(60);h.G.want=2.05;h.W2.lk={x:h.P.p.x,z:h.P.p.z};h.W2.seen=0;h.W2.un=20;h.x_('Bi').forEach(c=>c.leave=1);for(let i=0;i<80;i++){await R(60);if(h.W2.heat)break}return i=0}")); print('heat',p.ev(W)); 
    p.ev("async()=>{await R(400)}"); p.ev(S); p.shot('q3'); print(p.ev(W))
    # checkpoint: drive to
    r=p.ev("""async()=>{const h=HW,W=h.W2;for(let i=0;i<20&&!W.cps.length;i++)await R(60);if(!W.cps.length)return 'nocp';const b=W.cps[0];b.why='day';W.heat=null;W.kn={};h.G.want=0;const s=Math.sin(b.h),c=Math.cos(b.h);await go(b.x-s*36,b.z-c*36);const k=await car('car_sed');k.own={tires:100};k.h=b.h;k.q.setFromAxisAngle(new h.V3(0,1,0),b.h);await R(20);return [b.x,b.z,b.h,b.hw]}"""); print('cp',r); p.ev(S); p.shot('q4')
    r=p.ev("""async()=>{const h=HW,W=h.W2,b=W.cps[0],k=h.G.car;for(let i=0;i<400;i++){const f=-((k.p.x-b.x)*Math.sin(b.h)+(k.p.z-b.z)*Math.cos(b.h))-2.3;const v=Math.max(0,Math.min(6,(f-1.5)));k.v.set(Math.sin(b.h)*v,k.v.y,Math.cos(b.h)*v);await R(1);if(h.G.ui)break}return [document.querySelector('#mn')?.innerText.slice(0,200)]}"""); print('ask',r,p.ev(W)); p.ev(S); p.shot('q5')
    print(p.ev("async()=>{const e=[...document.querySelectorAll('#mn button')].find(b=>/신분증/.test(b.innerText));e&&e.click();await R(30);return HW.G.want}"),p.ev(W))
    # roadblock at 5
    r=p.ev("""async()=>{const h=HW,W=h.W2,k=h.G.car;h.G.want=5.1;W.seen=1;W.un=0;W.blT=0;const T=h.x_('Th');for(let i=0;i<900;i++){W.un=0;const e=h.x_('xi')(k.p.x,k.p.z,z=>z.c!==4),o={};h.x_('te')(e.e,Math.min(e.e.len,e.s+20),-3,h.x_('fe'));const f=h.x_('fe');h.G.car.v.set(Math.sin(k.h)*16,0,Math.cos(k.h)*16);await R(1);if(W.blk.length)break}return [W.blk.length,W.blk[0]&&{d:Math.hypot(W.blk[0].x-k.p.x,W.blk[0].z-k.p.z),sp:!!W.blk[0].sp,c:W.blk[0].cars.length,p:W.blk[0].peds.length}]}"""); print('blk',r,p.ev(W))
    r=p.ev("""async()=>{const h=HW,W=h.W2,b=W.blk[0],k=h.G.car;if(!b)return;const dx=b.sp.x-b.x,dz=b.sp.z-b.z,l=Math.hypot(dx,dz);k.p.set(b.sp.x+dx/l*14,b.y+1,b.sp.z+dz/l*14);k.h=Math.atan2(-dx,-dz);k.q.setFromAxisAngle(new h.V3(0,1,0),k.h);k.v.set(0,0,0);h.W.stream(k.p.x,k.p.y,k.p.z,true);await R(30);return 1}"""); p.ev(S); p.shot('q6')
    r=p.ev("""async()=>{const k=HW.G.car;for(let i=0;i<120&&!k.flat;i++){k.v.set(Math.sin(k.h)*12,0,Math.cos(k.h)*12);await R(1)}return k.flat}"""); print('spike',r,p.ev(W)); p.ev(S); p.shot('q7')
