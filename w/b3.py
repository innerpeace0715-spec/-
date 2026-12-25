from t import *
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot2.js').read()); p.ev(open('car.js').read(),['car_sed',700,900])
    print(p.ev('''()=>{const h=HW,c=K;h.S.flags.nocop=0;const o=[];for(let i=0;i<5;i++)h.step(1/60,1/60);
     const E=h.W.edges.filter(e=>(e.c===1||e.c===0)&&e.len>140&&h.W.nodes[e.b].sig&&h.W.nodes[e.b].cam&&Math.hypot(e.P[0],e.P[2])<7000);const e=E[3];const a=h.W.at(e,e.len-e.t1-24,-e.hw*.5,{});h.W.stream(a.x,a.y,a.z,true);
     c.p.set(a.x,a.y+c.sp.cg+.1,a.z);c.q.setFromAxisAngle(new h.V3(0,1,0),a.h);c.h=a.h;o.push([e.i,e.len,e.t1,a.h,h.S.opt.law,h.G.want,c.eng,c.siren]);
     for(let i=0;i<240;i++){c.v.x=Math.sin(a.h)*14;c.v.z=Math.cos(a.h)*14;h.step(1/60,1/60);if(i%16===0)o.push([c.s.toFixed(1),c.h.toFixed(2),h.law.e&&h.law.e.i,h.law.A.toFixed(1),h.law.rt&&h.law.rt.t.toFixed(2),(c.p.x-a.x).toFixed(1),(c.p.z-a.z).toFixed(1)])}return JSON.stringify(o)}'''))
    print(p.ev('()=>HW.G.mode')); p.pg.keyboard.down('w'); print(p.ev('()=>{for(let i=0;i<200;i++)HW.step(1/60,1/60);return [K.s,K.thr,K.hb,K.gear]}')); p.pg.keyboard.up('w')
