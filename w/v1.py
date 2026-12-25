from base import *
with P() as p:
    start(p)
    p.ev("""()=>{window.show=async(L,d=4.2,yaw=.9,cb)=>{const h=HW,x=h.x_,P=h.P.p;const g=h.G;const q=x('bi')(875,1125);const out=[];const n=L.length;for(let i=0;i<n;i++){const X=q.x+(i-(n-1)/2)*d*Math.cos(q.h),Z=q.z-(i-(n-1)/2)*d*Math.sin(q.h);const c=new h.Car(L[i],X,x('fh')(X,Z,q.y+2,2)+.1,Z,q.h);c.p.y+=c.sp.cg;h.phys.push(c);out.push(c)}window._c=out;g.cine=(a,cam)=>{const c0=out[(n-1)/2|0];cam.position.set(q.x+Math.sin(q.h+yaw)*window._d,q.y+window._h,q.z+Math.cos(q.h+yaw)*window._d);cam.up.set(0,1,0);cam.lookAt(q.x,q.y+.7,q.z)};await R(40);return out.map(c=>c.p.y)}}""")
    p.ev("()=>{window._d=9;window._h=2.6}")
    print(p.ev("async()=>{const r=await show(['car_msc','car_mcu','car_mnk','car_ms6','car_mhy'],1.7,.9);await shot();return [r,HW.G.errN]}")); p.shot('v1')
    print(p.ev("async()=>{for(const c of _c)HW.phys.splice(HW.phys.indexOf(c),1);const r=await show(['car_mcr','car_mbg','car_mch','car_mad','car_mmx','car_mcf'],1.9,.9);await shot();return [r,HW.G.errN]}")); p.shot('v2')
    p.ev("()=>{window._d=15;window._h=4}")
    print(p.ev("async()=>{for(const c of _c)HW.phys.splice(HW.phys.indexOf(c),1);const r=await show(['car_bus'],1.9,-.9);_c[0].bo=1;await R(60);await shot();return [r,HW.G.errN]}")); p.shot('v3')
    print(p.ev("async()=>{for(const c of _c)HW.phys.splice(HW.phys.indexOf(c),1);window._d=7;window._h=2;const r=await show(['car_f1'],1.9,.7);const u=HW.x_('hwxF1U')();const f=HW.x_('hwxF1D')(u);f.fw=2;f.rw=2;f.ec=1;f.sp=3;f.num=7;f.x={tw:1,bv:1};_c[0].u=u;_c[0].col=u.color;await R(20);await shot();return [r,HW.G.errN]}")); p.shot('v4')
