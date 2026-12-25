from base import *
with P() as p:
    start(p); p.ev(open('bot.js').read())
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G,V=h.V3;const L=[];
    const E=x('yi').filter(e=>e.sw>=2&&e.len>260&&e.c<3).sort((a,b)=>Math.hypot(a.P[0]-S.p.x,a.P[2]-S.p.z)-Math.hypot(b.P[0]-S.p.x,b.P[2]-S.p.z))[0];const f=x('te')(E,E.len*.35,3,{});await go(f.x,f.z,f.y+1);
    const m=x('iR')(E,1,Math.max(0,(E.ln||1)-1),E.len*.35,'car_bus');m.v=0;m.buT=G.t+2;await R(10);x('hxuOn')(m,1);await R(150);const b=m.car;L.push(G.cam.position.y-(b.p.y-b.sp.cg),x('hwxBU').fl,S.p.y-(b.p.y-b.sp.cg),x('yt').y,x('yt').mode,x('hxu').ride.s);const l=b.p.clone();const q=G.cam.position.clone().sub(b.p).applyQuaternion(b.q.clone().invert());L.push(q.toArray().map(v=>v.toFixed(2)).join());return L}"""))
    p.ev("async()=>{await shot()}");p.shot('bus3a')
