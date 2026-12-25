from base import *
with P() as p:
    start(p); p.ev(open('bot.js').read())
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G;const J=x('hxsJ')[4];x('Mi')({t:J.t,sub:J.d,job:1,async run(){await J.run()}});await R(30);const L=[];for(let i=0;i<6&&!/열세요/.test(h.HUD.ob);i++){if(h.HUD.task)await put(h.HUD.task);await R(20);L.push([h.HUD.ob,h.HUD.task&&[h.HUD.task.x,h.HUD.task.y,h.HUD.task.z],S.p.x,S.p.y,S.p.z])}
    const t=h.HUD.task;await put(t,1.2);await R(20);L.push([G.qact&&G.qact.label,x('Cw'),S.p.toArray(),t&&[t.x,t.y,t.z]]);await tap('KeyE');await R(20);L.push([!!G.work,G.qact&&G.qact.label]);return JSON.stringify(L)}"""))
