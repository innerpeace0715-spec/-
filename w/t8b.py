from base import *
with P() as p:
    start(p); p.ev(open('bot.js').read())
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G;x('Mi')(x('hxtQ')(8));for(let i=0;i<30&&!h.HUD.task;i++)await R(20);await put(h.HUD.task);await R(120);await sl(1000);await R(60);
    const q=x('Xt').peds.at(-1);const L=[[x('ee').fist.r,x('Wt').includes(q)]];for(let i=0;i<3;i++){S.p.set(q.p.x+.95,q.p.y+.05,q.p.z);S.v.set(0,0,0);const a=Math.atan2(q.p.x-S.p.x,q.p.z-S.p.z);S.h=a;S.yaw=a;x('ks').M0=1;await R(5);x('ks').M0=0;for(let k=0;k<8;k++){L.push([S.atk?S.atk.t.toFixed(2)+S.atk.h:0,(q.p.x-S.p.x).toFixed(2),(q.p.z-S.p.z).toFixed(2),(q.p.y-S.p.y).toFixed(2),(Math.atan2(q.p.x-S.p.x,q.p.z-S.p.z)-S.h).toFixed(2),q.hp|0]);await R(2)}}
    L.push(x('Oa')(q,13,1,0,'me',{}),q.hp);return L}"""))
