from base import *
import sys
S="""window.clr=()=>{for(const c of (window._c||[])){const i=HW.phys.indexOf(c);i>=0&&HW.phys.splice(i,1)}};window.show=async(L,d,yaw,D,H,ty=.6)=>{clr();const h=HW,x=h.x_,g=h.G;const q=x('bi')(875,1125);q.x+=Math.sin(q.h)*-6;q.z+=Math.cos(q.h)*-6;h.P.p.set(q.x+30,h.P.p.y,q.z+30);const out=[],n=L.length;for(let i=0;i<n;i++){const X=q.x+(i-(n-1)/2)*d*Math.cos(q.h),Z=q.z-(i-(n-1)/2)*d*Math.sin(q.h);const c=new h.Car(L[i],X,x('fh')(X,Z,q.y+2,2)+.1,Z,q.h);c.p.y+=c.sp.cg;const k=x('hwxBCl')(L[i]);if(k)c.col=k;h.phys.push(c);out.push(c)}window._c=out;g.cine=(a,cam)=>{cam.position.set(q.x+Math.sin(q.h+yaw)*D,q.y+H,q.z+Math.cos(q.h+yaw)*D);cam.up.set(0,1,0);cam.fov=40;cam.updateProjectionMatrix();cam.lookAt(q.x,q.y+ty,q.z)};await R(40)}"""
with P() as p:
    start(p); p.ev("()=>{"+S+"}")
    p.ev("async()=>{await show(['car_msx'],1.7,1.25,3.6,1.3);const c=_c[0];c.drvL=HW.x_('dr')(5);await R(3);c.drvL=HW.x_('dr')(5);await shot()}"); p.shot('v1')
    p.ev("async()=>{await show(['car_mcr'],1.9,-1.25,3.8,1.3);await shot()}"); p.shot('v2')
    p.ev("async()=>{await show(['car_msc','car_mnk','car_mad','car_mch'],1.5,.75,6.4,2);await shot()}"); p.shot('v3')
    p.ev("async()=>{await show(['car_bus'],1.9,-2.2,13,2.6,1.4);_c[0].bo=1;await R(60);await shot()}"); p.shot('v4')
    p.ev("async()=>{await show(['car_bus'],1.9,.8,11,2.6,1.4);await shot()}"); p.shot('v5')
    p.ev("async()=>{const c=await car('car_msx');c.drvL=null;HW.G.cine=null;c.thr=1;await R(3);await shot()}"); p.shot('v6')
    print(p.ev("()=>HW.G.errN"))
