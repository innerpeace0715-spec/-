from base import *
import sys
with P() as p:
    start(p)
    for i,t in enumerate(sys.argv[1:]):
        print(t,p.ev("""async()=>{const h=HW,x=h.x_,L=x('is').filter(b=>b.t==='%s').sort((a,b)=>Math.hypot(a.x-900,a.z-1100)-Math.hypot(b.x-900,b.z-1100)),b=L[Math.min(1,L.length-1)];await go(b.x+Math.sin(b.h)*(b.d/2+7),b.z+Math.cos(b.h)*(b.d/2+7),b.y+1);const D=Math.max(b.w,b.d)*.62+7,a=b.h+.5;h.G.cine=(e,c)=>{c.position.set(b.x+Math.sin(a)*D,b.y+3.2,b.z+Math.cos(a)*D);c.up.set(0,1,0);c.fov=60;c.updateProjectionMatrix();c.lookAt(b.x,b.y+3,b.z)};await R(40);await shot();return [b.x|0,b.z|0,b.w,b.d]}"""%t)); p.shot('u%d'%i)
