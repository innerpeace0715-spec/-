from base import *
with P() as p:
    start(p); p.ev(open('bot.js').read())
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G;x('Mi')(x('hxtQ')(8));for(let i=0;i<30&&!h.HUD.task;i++)await R(20);await put(h.HUD.task);await R(120);await sl(1000);await R(60);
    const q=x('Xt').peds.at(-1);const L=[[q.hp,q.st,q.foe,x('ri')(),q.kick,q.inv,q.stay]];for(let i=0;i<16;i++){S.p.set(q.p.x+.95,q.p.y+.05,q.p.z);S.v.set(0,0,0);const a=Math.atan2(q.p.x-S.p.x,q.p.z-S.p.z);S.h=a;S.yaw=a;x('ks').M0=1;await R(5);x('ks').M0=0;const z=S.atk?JSON.stringify(S.atk).slice(0,60):0;await R(26);L.push([q.hp|0,q.st,z,S.hp|0])}return [L,h.HUD.ob]}"""))
    print(p.ev("""async()=>{const x=HW.x_,h=HW;x('rt')('giveup');await R(20);mi('나중에 하기');await R(20);x('Mi')(x('hxtQ')(10));const L=[];for(let i=0;i<12;i++){await R(30);await sl(400);L.push([h.HUD.ob,h.P.p.y|0,h.P.gr,h.G.busy,tt_()])}return L}"""))
