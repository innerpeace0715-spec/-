from base import *
with P() as p:
    start(p); p.ev(open('bot.js').read())
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G,V=h.V3;const J=x('hxsJ')[2];x('Mi')({t:J.t,sub:J.d,job:1,async run(){await J.run()}});await R(30);const L=[];for(let i=0;i<8&&!/밀/.test(h.HUD.ob);i++){if(h.HUD.task)await put(h.HUD.task);await R(20)}
    const c=x('Xt').cars[0];L.push(Object.entries(c).filter(([k,v])=>typeof v!=='object').map(([k,v])=>k+':'+v).join(','));for(let j=0;j<360&&x('Xt').on&&!tt_();j++){const q=c.toW(0,0,-2.4,new V());S.p.set(q.x,x('Ue')(q.x,q.z,c.p.y+1)+.05,q.z);S.yaw=S.h=c.h;kd('KeyW',1);await R(20);if(j%24===0)L.push([c.v.length().toFixed(2),c.p.x.toFixed(1),c.p.z.toFixed(1),h.HUD.sub])}kd('KeyW',0);L.push(tt_(),h.HUD.ob,h.S.money);return L}"""))
