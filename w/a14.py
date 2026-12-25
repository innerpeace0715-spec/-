from t import *
import time,json
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot.js').read())
    p.ev('''()=>{const h=HW;h.S.cheat=false;h.S.weps={gun:60,rifle:200,shot:40,snip:20,smg:120,c4:5,nade:4,gl:12};h.S.amo={rifle:{ap:60,inc:30,tr:40},gun:{hp:30}};h.emit("tp",{x:560,z:-380});h.close();h.G.wep='rifle';h.S.min=700;for(let i=0;i<60;i++)h.step(1/60,1/60)}''')
    st=lambda n,r=0:p.ev('([n,r])=>{const h=HW;for(let i=0;i<n;i++)h.step(1/60,1/60);if(r){h.G.noR=false;h.step(1/60,1/60);h.G.noR=true}}',[n,r])
    info=lambda:p.ev('()=>({yaw:+HW.P.yaw.toFixed(3),pit:+HW.P.pit.toFixed(3),fov:+HW.G.cam.fov.toFixed(1),src:HW.I.src,mode:HW.CAM.mode,cur:document.querySelector("#gl").style.cursor,clip:HW.G.clip&&HW.G.clip.rifle,aim:HW.P.aim,scope:HW.P.scope,err:HW.G.errN})')
    p.pg.mouse.move(640,360); p.pg.keyboard.down('v'); st(2); p.pg.keyboard.up('v'); st(2); p.pg.keyboard.down('v'); st(2); p.pg.keyboard.up('v'); st(10)
    print('fp',info())
    p.pg.mouse.move(700,330); st(20,1); print('near',info()); p.shot('f1')
    p.pg.mouse.move(1150,300); st(20,1); print('edge',info()); p.shot('f2')
    p.pg.mouse.move(760,380); st(20); a=info(); p.pg.mouse.down(); st(20,1); p.shot('f3'); p.pg.mouse.up(); print('fire',a['clip'],info())
    p.pg.mouse.down(button='right'); st(30,1); print('ads',info()); p.shot('f4'); p.pg.mouse.up(button='right'); st(20)
    p.pg.keyboard.down('k'); st(2); p.pg.keyboard.up('k'); st(10,1); p.shot('g1'); print('list',info())
    p.pg.keyboard.down('ArrowDown'); st(2); p.pg.keyboard.up('ArrowDown'); st(4); p.pg.keyboard.down('ArrowUp'); st(2); p.pg.keyboard.up('ArrowUp'); st(4); p.pg.keyboard.down('ArrowRight'); st(2); p.pg.keyboard.up('ArrowRight'); st(8,1); p.shot('g2')
    print(p.ev('()=>[HW.G.wep,JSON.stringify(HW.S.amt),JSON.stringify(HW.S.amo),HW.S.weps.rifle,HW.G.map,HW.G.ui]'))
    p.pg.keyboard.down('o'); st(2); p.pg.keyboard.up('o'); st(4,1); p.shot('g3')
