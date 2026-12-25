from base import *
import sys
with P() as p:
    start(p)
    for m in sys.argv[1:]:
        r=p.ev("""async()=>{const h=HW,x=h.x_,V=h.V3,m='%s';window.kd=(c,d)=>window.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}));
        if(!x('ie')[m])return m+' none';const ap=x('En')[0];x('an').length=0;await foot();const X=ap.x,Z0=Math.min(ap.z0,ap.z1)+60;await go(X,Z0,ap.h+1);const c=await car(m);c.p.set(X,ap.h+c.sp.cg+.1,Z0);c.q.identity();c.h=0;c.v.set(0,0,0);await R(20);
        x('hwvN')&&x('hwvN')(m);h.G.crowd=.01;kd('KeyW',1);let a=0,b=0,mx=0,n=0;const L=Math.abs(ap.z1-ap.z0)-420;for(let i=0;i<2600&&c.p.z-Z0<L*.8;i++){await R(1);x('an').length=0;const v=Math.hypot(c.v.x,c.v.z)*3.6;if(!a&&v>=100)a=i/60;if(!b&&v>=200)b=i/60;mx=Math.max(mx,v)}
        const vx=c.v.length();kd('KeyW',0);kd('KeyS',1);let k=0;while(c.v.length()>27.8&&k++<900)await R(1);kd('KeyS',0);const vb=c.v.length();let lat=0,h0=c.h,px=c.p.clone();kd('KeyA',1);let acc=[];for(let i=0;i<100;i++){const v0=c.v.clone();await R(1);const d=c.v.clone().sub(v0).multiplyScalar(60);const hd=c.v.clone().normalize();acc.push(Math.abs(d.x*hd.z-d.z*hd.x))}kd('KeyA',0);acc.sort((p,q)=>q-p);
        const i=h.phys.indexOf(c);h.phys.splice(i,1);await foot();return [m,'max '+(mx|0),'0-100 '+a.toFixed(1),'0-200 '+b.toFixed(1),'측면 '+(acc[20]/9.81).toFixed(2)+'g','헛돎'+((c.h-h0)*57.3|0),'eng'+(c.eng|0),h.G.errN||0].join(' ')}"""%m);print(r,flush=True)
