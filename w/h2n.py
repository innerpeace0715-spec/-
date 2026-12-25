from t import *
import sys
which=sys.argv[1:]
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot2.js').read()); p.ev(open('lib.js').read())
    e=lambda js:print(p.ev('async()=>{const h=HW;try{'+js+'}catch(e){return String(e.stack||e).slice(0,400)}}'),flush=True)
    e('''h.emit('tp',{x:700,z:900});h.close();h.G.inside=null;h.S.cheat=false;h.S.flags.nocop=0;h.S.flags.god=1;h.S.money=3e9;h.S.weps={rifle:400,gun:90,c4:5};h.G.wep='rifle';h.G.sp=20;window.M0=h.S.money;h.S.hs={done:{jewel:1,truck:1,bank:1,gold:1},prep:{jewel:{scope:1,car:1},bank:{scope:1},truck:{scope:1},gold:{scope:1},tower:{scope:1}},cd:{},crew:{h:1,g:1,d:1}};window.begin=async i=>{h.start(h.x_('hwxHQ')(h.x_('HWH')[i]));await R(30);await sl(400);await car('car_suv');await R(20);const T=h.HUD.task;if(T){await go(T.x,T.z,T.y);await R(30)}return St()};window.finish=async()=>{const o=[];await R(20);if(h.G.mode!=='car')await car('car_suv');await R(20);o.push(St());h.G.want=0;await R(20);o.push(St());const T=h.HUD.task;if(T){await go(T.x,T.z,T.y);await R(60)}await sl(2800);o.push(St(),h.S.money-M0);M0=h.S.money;h.close();await foot();return o};return h.S.day''')
    aim=lambda:(p.pg.mouse.move(640,360),p.pg.mouse.down(button='right'),e('await R(40);return JSON.stringify(St())'),p.pg.mouse.up(button='right'))
    if 'truck' in which:
        e('return JSON.stringify(await begin(1))')
        e('''const t=h.Q.cars[0];t.body=20;await R(20);await foot();const s=St();const q=t.p;await go(q.x+3,q.z+3,q.y);const n=h.peds.filter(p=>p.hg).length;await R(60);const f=h.peds.filter(p=>p.hg&&p.st==='fight').length;killall();await R(20);const s2=St();const m=h.HUD.marks.filter(m=>m.p)[0];await go(m.x,m.z,m.p.y);const l=await act(60);await R(120);const s3=St();await sl(400);await R(40);return JSON.stringify([s,n,f,s2,l,s3,St()])''')
        p.ev('()=>shot()'); p.shot('h2')
        e('''const o=[];for(let q=0;q<6;q++){const m=h.HUD.marks.filter(m=>m.p)[0];if(!m)break;await go(m.x+.4,m.z+.4,m.p.y);o.push(await act(30));await R(45)}return JSON.stringify([o,await finish()])''')
    if 'bank' in which:
        e('return JSON.stringify(await begin(2))')
        e('''const A=h.x_('HWH')[2].at(),o=A.b;await foot();const[i,k]=h.x_('me')(o,0,2);await go(i,k,o.y);h.P.h=h.P.yaw=o.h+Math.PI;await R(20);return JSON.stringify(St())'''); aim()
        e('''const o=[];const near=async()=>{const m=h.HUD.marks.filter(m=>m.p)[0];if(!m)return 'nomark';await go(m.x+1.2,m.z+1.2,m.p.y);return await act(60)};o.push(await near());await R(50);o.push(h.G.work);window.wk=1;return JSON.stringify([o,St()])''')
        p.ev('()=>shot()'); p.shot('h3')
        e('''const o=[];await win(1);await R(20);o.push(St());const m=h.HUD.marks.filter(m=>m.p)[0];await go(m.x+1.2,m.z+1.2,m.p.y);o.push(await act(60));await R(50);return JSON.stringify(o)''')
        p.ev('()=>shot()'); p.shot('h4')
        e('''const o=[];await win(1);await R(20);for(let q=0;q<12;q++){const l=await act(40);await R(100);if(!l)break;o.push(l)}const s=St();await sl(0);return JSON.stringify([o,s,await finish()])''')
    if 'gold' in which:
        e('return JSON.stringify(await begin(3))')
        e('''await foot();await R(40);const n=h.peds.filter(p=>p.hg).length,s=St();return JSON.stringify([n,s])''')
        p.ev('()=>shot()'); p.shot('h5')
        e('''killall();await R(20);const o=[];for(let q=0;q<5;q++){const m=h.HUD.marks.filter(m=>m.p)[0];if(!m)break;await go(m.x+.5,m.z+.5,m.p.y);o.push(await act(40));await R(100)}const s=St();const t=h.phys.find(c=>c.m==='car_trk'&&c.col==='#2f5d4a');h.G.car=t;h.G.mode='car';await R(30);const s2=St();const T=h.HUD.task;await go(T.x,T.z,T.y);await R(40);await sl(2800);return JSON.stringify([o,s,s2,St(),h.S.money-M0])''')
    if 'tower' in which:
        e('h.close();M0=h.S.money;return JSON.stringify(await begin(4))')
        e('''await foot();const m=h.x_('HWH')[4].at();await go(m.x,m.z,m.y);await R(20);const l=await act(60);await R(30);const w=h.G.work;await win(1);await R(10);await sl(1200);await R(40);return JSON.stringify([l,w,!!h.G.inside&&h.G.inside.kind,h.peds.filter(p=>p.hg).length,h.peds.filter(p=>p.palx).length,St()])''')
        p.ev('()=>shot()'); p.shot('h6')
        e('''await R(120);const fi=h.peds.filter(p=>p.hg&&p.st==='fight').length;killall();await R(20);const o=[fi,St()];const near=async()=>{const m=h.HUD.marks.filter(m=>m.p)[0];if(!m)return 'nomark';h.P.p.x=m.x+1.6;h.P.p.z=m.z+1.4;await R(5);return await act(60)};o.push(await near());await R(50);o.push(await win(1));await R(20);o.push(await near());await R(50);o.push(await win(1));await R(20);for(let q=0;q<16;q++){const l=await near();await R(85);if(q%5===0)o.push(l)}o.push(St());const sp=h.G.inside.spots;o.push(sp.map(q=>q.label+q.act));h.P.p.x=sp[0].x;h.P.p.z=sp[0].z;await R(20);o.push(document.querySelector('#pr').innerText);window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e',bubbles:true}));await R(4);window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',key:'e',bubbles:true}));await sl(900);await R(30);await sl(500);o.push(St(),h.G.inside&&1);return JSON.stringify([o,await finish()])''')
