from t import *
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot2.js').read()); p.ev(open('lib.js').read())
    e=lambda js:print(p.ev('async()=>{const h=HW;try{'+js+'}catch(e){return String(e.stack||e).slice(0,400)}}'),flush=True)
    e('''h.emit('tp',{x:700,z:900});h.close();h.G.inside=null;h.S.cheat=false;h.S.flags.god=1;h.S.money=1e9;h.G.sp=20;window.M0=h.S.money;await car("car_gt3");h.start(h.x_("hwxStr")(...h.x_("hwxSR")[1]));await R(30);let T=h.HUD.task;await go(T.x,T.z,T.y);const o=[];for(let i=0;i<230;i++){await R(60);if(i%8===0)o.push(h.Q.cars.map(c=>[c.p.x|0,c.p.z|0,c.h.toFixed(1),(c.s*3.6)|0,c.thr.toFixed(1),c.brkI.toFixed(1),c.done?1:0].join('/')).join('  '));if(!h.Q.on)break}const q=h.HUD.task;return [q&&[q.x|0,q.z|0],...o].join('\\n')''')
