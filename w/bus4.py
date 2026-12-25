from base import *
with P() as p:
    start(p); p.ev(open('bot.js').read())
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G,V=h.V3;const L=[];G.crowd=1;h.S.cheat=0;
    const E=x('yi').filter(e=>e.sw>=2&&e.len>260&&e.c<3).sort((a,b)=>Math.hypot(a.P[0]-S.p.x,a.P[2]-S.p.z)-Math.hypot(b.P[0]-S.p.x,b.P[2]-S.p.z))[0];const f=x('te')(E,E.len*.35,3,{});await go(f.x,f.z,f.y+1);
    const m=x('iR')(E,1,Math.max(0,(E.ln||1)-1),E.len*.35,'car_bus');window.m_=m;m.v=0;m.buT=G.t+12;await R(30);const b=m.car;window.b_=b;
    const q=b.toW(-2.1,0,2.6,new V());S.p.set(q.x,x('Ue')(q.x,q.z,b.p.y+1)+.05,q.z);await R(12);L.push('승객'+x('hwxBuP')(b).length,JSON.stringify(x('Cw')),m.v.toFixed(1));await tap('KeyE');await R(10);L.push('탑승',!!x('hxu').ride,h.HUD.ob);const p0=b.p.clone();
    for(let i=0;i<8;i++){await R(150);L.push([m.v.toFixed(1),b.p.distanceTo(p0).toFixed(0),h.HUD.sub].join(' '))}L.push(JSON.stringify(Object.fromEntries(Object.entries(m).filter(([k,v])=>typeof v!=='object'))),'bo'+b.bo+' bd'+b.bd,G.t.toFixed(1),x('hwxBuA').toString().length);return L}"""),flush=True)
