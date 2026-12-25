from base import *
with P() as p:
    start(p); p.ev(open('bot.js').read())
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G,V=h.V3;const L=[];G.crowd=1;h.S.cheat=0;
    const E=x('yi').filter(e=>e.sw>=2&&e.len>260&&e.c<3).sort((a,b)=>Math.hypot(a.P[0]-S.p.x,a.P[2]-S.p.z)-Math.hypot(b.P[0]-S.p.x,b.P[2]-S.p.z))[0];const f=x('te')(E,E.len*.35,3,{});await go(f.x,f.z,f.y+1);
    const m=x('iR')(E,1,Math.max(0,(E.ln||1)-1),E.len*.35,'car_bus');window.m_=m;m.v=0;m.buT=G.t+12;await R(30);const b=m.car;window.b_=b;
    const q=b.toW(-2.1,0,2.6,new V());S.p.set(q.x,x('Ue')(q.x,q.z,b.p.y+1)+.05,q.z);await R(12);L.push('승객'+x('hwxBuP')(b).length,JSON.stringify(x('Cw')),m.v.toFixed(1));await tap('KeyE');await R(10);L.push('탑승',!!x('hxu').ride,h.HUD.ob);const p0=b.p.clone();
    for(let i=0;i<5;i++){await R(150);L.push([m.v.toFixed(1),b.p.distanceTo(p0).toFixed(0),h.HUD.sub].join(' '))}window.L_=L;return L}"""),flush=True)
    p.ev("async()=>{await shot()}");p.shot('bus3a')
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G,L=[];await tap('KeyE');L.push(x('hxu').ride&&x('hxu').ride.bell);for(let i=0;i<24&&x("hxu").ride;i++)await R(60);L.push('내림',!x('hxu').ride,G.mode,S.p.distanceTo(b_.p).toFixed(1),h.HUD.ob);
    /* 탈취 */
    const V=h.V3;x('yo')().god=0;h.S.hp=100;m_.buT=G.t+8;m_.v=0;b_.v.set(0,0,0);await R(20);const q=b_.toW(1.9,0,4.4,new V());S.p.set(q.x,x('Ue')(q.x,q.z,b_.p.y+1)+.05,q.z);await R(10);L.push(JSON.stringify(x('Cw')),m_.v.toFixed(1));await tap('KeyF');for(let i=0;i<12&&G.mode!=='car';i++){await R(20);if(document.body.classList.contains('dlg'))await dlg()}
    L.push(G.mode,G.car===b_,'맞서는 손님'+x('hxu').L.length,'별'+G.want.toFixed(1));kd('KeyW',1);for(let i=0;i<8;i++){await R(120);L.push([h.S.hp|0,'손님'+x('hwxBuP')(b_).length,'맞섬'+x('hxu').L.length,(b_.s*3.6|0)+'km/h'].join(' '));if(i===4){kd('KeyW',0);kd('KeyS',1)}if(i===5)kd('KeyS',0)}
    return L}"""))
    p.ev("async()=>{await shot()}");p.shot('bus3b')
