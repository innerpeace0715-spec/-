from base import *
with P() as p:
    start(p); p.ev(open('bot.js').read())
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G;x('Mi')(x('hxtQ')(5));for(let i=0;i<40&&!/타세요/.test(h.HUD.ob||'');i++){await R(20);await dlg()}
    const o=x('hxtO')();const L=x('sn').map(c=>[c.m,c.p.x-o.x|0,c.p.z-o.z|0,(c.p.y-o.y).toFixed(2),c.on,c.lk,c.ai&&1,c.wr]);const c=x('sn').filter(c=>c!==G.car).sort((a,b)=>a.p.distanceTo(S.p)-b.p.distanceTo(S.p))[0];const q=c.toW(1.6,0,.2,new h.V3());S.p.set(q.x,x('Ue')(q.x,q.z,q.y+2)+.05,q.z);S.v.set(0,0,0);await R(20);
    const pr=document.querySelector('#pr,.pr')?.innerText;const a=[L,S.p.x-o.x,S.p.y-o.y,S.p.z-o.z,pr,document.body.innerText.slice(0,500)];await shot();return a}"""))
    p.shot('t5')
    print(p.ev("""async()=>{const h=HW,G=h.G;kd('KeyF',1);await R(3);const a=G.mode;kd('KeyF',0);await R(60);return [a,G.mode,!!G.car,h.P.enter&&1]}"""))
