from base import *
with P() as p:
    start(p); p.ev(open('bot.js').read())
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G;x('Mi')(x('hxtQ')(8));for(let i=0;i<30&&!h.HUD.task;i++)await R(20);await put(h.HUD.task);await R(120);await sl(1000);await R(60);
    const q=x('Xt').peds.at(-1);const L=[[q.p.x-S.p.x,q.p.z-S.p.z,q.hp,q.st,q.foe,x('ri')()]];for(let i=0;i<26;i++){S.p.set(q.p.x+.95,q.p.y+.05,q.p.z);const a=Math.atan2(q.p.x-S.p.x,q.p.z-S.p.z);S.h=a;S.yaw=a;await tap('KeyQ');await R(26);L.push([q.hp|0,q.st,q.foe,S.atk&&1])}return [L,h.HUD.ob]}"""))
