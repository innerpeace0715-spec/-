from base import *
import sys
with P() as p:
    start(p)
    r=p.ev("""async()=>{const h=HW,x=h.x_,V=h.V3,out=[];
    window.kd=(c,d)=>window.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}));
    const f=x('fe'),cv=e=>{x('te')(e,40,0,f);const h=f.h,X=f.x,Z=f.z;let m=0;for(let s=40;s<Math.min(e.len-20,640);s+=20){x('te')(e,s,0,f);m=Math.max(m,Math.abs((f.x-X)*Math.cos(h)-(f.z-Z)*Math.sin(h)))}return m},L=x('yi').filter(e=>e.len>520&&e.hw>6).map(e=>[cv(e),e]).sort((a,b)=>a[0]-b[0]),e=L[0][1];out.push('road '+[L[0][0].toFixed(1),e.len|0,e.hw,e.c].join());x('te')(e,40,2.6,f);const X=f.x,Z=f.z,H=f.h;window._r=[X,Z,H];
    x('an').length=0;
    for(const m of ['car_msc','car_mev','car_mmx','car_mcr','car_mbg','car_msx','car_mhy','car_bus']){if(!x('ie')[m]){out.push(m+' none');continue}
      await foot();await go(X,Z);const c=await car(m);c.p.set(X,c.p.y,Z);c.h=H;c.q.setFromAxisAngle(new V(0,1,0),H);await R(20);
      kd('KeyW',1);let t100=0,mx=0;for(let i=0;i<(m==='car_bus'?1300:420);i++){await R(1);const v=Math.hypot(c.v.x,c.v.z);mx=Math.max(mx,v);if(!t100&&v>27.8)t100=i/60;x('an').length=0;if(i===359)c._x=Math.abs((c.p.x-X)*Math.cos(H)-(c.p.z-Z)*Math.sin(H))}
      const h0=c.h;kd('KeyA',1);let lean=0,vv=c.v.length();for(let i=0;i<70;i++){await R(1);lean=Math.max(lean,Math.abs(x('hwxLean')?c.ln||c.lean||0:0))}kd('KeyA',0);const turn=(c.h-h0)*57.3;kd('KeyW',0);kd('KeyS',1);let bt=0;const vb=c.v.length();for(let i=0;i<400&&c.v.length()>1;i++){await R(1);bt=i/60}kd('KeyS',0);
      const up=new V(0,1,0).applyQuaternion(c.q).y;out.push([m,'max'+(mx*3.6|0),'100:'+t100.toFixed(1),'drift'+(c._x||0).toFixed(1),'turn'+turn.toFixed(0),'brk'+bt.toFixed(1)+'from'+(vb*3.6|0),'up'+up.toFixed(2),'eng'+(c.eng|0),h.G.mode,h.G.errN||0].join(' '));const i=h.phys.indexOf(c);h.phys.splice(i,1)}
    return out}""")
    print('\n'.join(r))
