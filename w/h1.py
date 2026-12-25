from t import *
import sys
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot2.js').read()); p.ev(open('lib.js').read())
    e=lambda js:print(p.ev('async()=>{const h=HW;try{'+js+'}catch(e){return String(e.stack||e).slice(0,400)}}'))
    e('''h.emit('tp',{x:700,z:900});h.close();h.G.inside=null;h.S.cheat=false;h.S.flags.nocop=0;h.S.flags.god=1;h.S.weps={rifle:400,gun:90,c4:5};h.G.wep='rifle';h.S.cur&&0;h.G.sp=20;window.M0=h.S.money;h.S.hs={done:{jewel:1,truck:1,bank:1,gold:1},prep:{jewel:{scope:1,car:1},bank:{scope:1},truck:{scope:1},gold:{scope:1},tower:{scope:1}},cd:{},crew:{h:1,g:1,d:1}};return JSON.stringify(h.x_('HWH').map(H=>{const a=H.at();return [H.id,a.n,a.x|0,a.y|0,a.z|0]}))''')
    e('''h.x_('hwxHst')();await R(2);const a=document.querySelector('#mn').innerText;h.close();h.x_('hwxPlan')(h.x_('HWH')[0]);const b=document.querySelector('#mn').innerText;h.close();return a+'\\n---\\n'+b''')
    # 1 귀금속
    e('''const H=h.x_('HWH')[0];h.start(h.x_('hwxHQ')(H));await R(30);await sl(300);const s1=St();await car('car_suv');await R(20);const s2=St();const A=H.at();await go(A.x,A.z,A.y);await R(30);const s3=St();return JSON.stringify([s1,s2,s3])''')
    e('''const A=h.x_('HWH')[0].at(),o=A.b;await foot();const[i,k]=h.x_('en')(o,0,0);await go(i,k,o.y);h.P.h=h.P.yaw=o.h+Math.PI;await R(20);const s=St();const props=h.x_('hwxPS').length;return JSON.stringify([s,props,St(),h.x_('di')(),h.peds.filter(p=>p.palx).length])''')
    p.pg.mouse.move(640,360); p.pg.mouse.down(button='right'); e('''await R(40);return JSON.stringify([h.P.aim,St()])''')
    p.ev('()=>shot()'); p.shot('h1'); p.pg.mouse.up(button='right')
    e('''const o=[];for(let q=0;q<8;q++){const m=h.HUD.marks.filter(m=>m.p)[0];if(!m)break;await go(m.x+.6,m.z+.6,m.p.y);const l=await act(30);await R(70);o.push(l)}return JSON.stringify([o,St()])''')
    e('''const A=h.x_('HWH')[0].at();await go(A.x,A.z,A.y);await R(30);const s=St();await car('car_suv');await R(30);const s2=St();h.G.want=0;await R(20);const s3=St();const T=h.HUD.task;await go(T.x,T.z);await R(60);await sl(3000);return JSON.stringify([s,s2,s3,St(),h.S.money-M0,h.S.hs])''')
