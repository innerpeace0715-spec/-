exec(open('po2.py').read().split('with P()')[0])
with P() as p:
    start(p)
    p.ev("async()=>{const h=HW;h.S.flags.nocop=0;window.god=setInterval(()=>{h.P.hp=100},50);await R(60)}")
    print(p.ev("async()=>{const h=HW,W=h.W2;h.G.want=2.05;W.lk={x:h.P.p.x+400,z:h.P.p.z};W.kn={o:'x'};for(let i=0;i<60;i++){await R(60);h.P.hp=100;if(W.heat)break}return i=1}"),p.ev(W))
    p.ev("async()=>{await R(300)}"); p.ev(S); p.shot('q3'); print(p.ev(W))
    print(p.ev("""async()=>{const h=HW,W=h.W2;W.heat=null;W.kn={};h.G.want=0;h.x_('bs')();const f=h.x_('fe');let r=[];
    const L=h.x_('yi').filter(e=>e.c===0&&e.len>500);r.push(L.length);const e=L[0]||h.x_('yi').filter(e=>e.c<2).sort((a,b)=>b.len-a.len)[0];h.x_('te')(e,30,2.6,f);const X=f.x,Z=f.z,H=f.h;await go(X,Z);const k=await car('car_sed');k.own={tires:100};k.h=H;k.p.set(X,k.p.y,Z);k.q.setFromAxisAngle(new h.V3(0,1,0),H);await R(20);h.G.want=5.1;W.seen=1;W.un=0;W.lk={x:X,z:Z};
    for(let i=0;i<500;i++){W.un=0;W.blT=Math.min(W.blT,1);k.v.set(Math.sin(k.h)*16,0,Math.cos(k.h)*16);await R(1);if(W.blk.length)break}
    r.push(W.blk.length,e.len,k.s);const b=W.blk[0];if(b)r.push({d:Math.hypot(b.x-k.p.x,b.z-k.p.z),sp:!!b.sp,c:b.cars.length,p:b.peds.length});return r}"""),p.ev(W))
    p.ev("""async()=>{const h=HW,W=h.W2,b=W.blk[0],k=h.G.car;if(!b)return;const dx=b.sp.x-b.x,dz=b.sp.z-b.z,l=Math.hypot(dx,dz);k.p.set(b.sp.x+dx/l*14,b.y+1,b.sp.z+dz/l*14);k.h=Math.atan2(-dx,-dz);k.q.setFromAxisAngle(new h.V3(0,1,0),k.h);k.v.set(0,0,0);h.W.stream(k.p.x,k.p.y,k.p.z,true);await R(30);return 1}"""); p.ev(S); p.shot('q6')
    r=p.ev("""async()=>{const k=HW.G.car;for(let i=0;i<120&&!k.flat;i++){k.v.set(Math.sin(k.h)*12,0,Math.cos(k.h)*12);await R(1)}return k.flat}"""); print('spike',r,p.ev(W)); p.ev(S); p.shot('q7')
    # red light with police watching
    print(p.ev("""async()=>{const h=HW,W=h.W2;h.x_('bs')();W.heat=null;h.G.want=0;for(const b of [...W.blk])b.x=1e5;return Object.keys(h.x_('hwxW')).length}"""))
