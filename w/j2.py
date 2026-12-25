from t import *
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot2.js').read()); p.ev(open('lib.js').read())
    e=lambda js:print(p.ev('async()=>{const h=HW;try{'+js+'}catch(e){return String(e.stack||e).slice(0,400)}}'),flush=True)
    e('''h.emit('tp',{x:700,z:900});h.close();h.G.inside=null;h.S.cheat=false;h.S.flags.nocop=0;h.S.flags.god=1;h.S.money=1e9;h.S.weps={rifle:400,gun:90,c4:5};h.G.wep='rifle';h.G.sp=20;window.M0=h.S.money;const o=[];for(let i=0;i<12;i++){const a=h.x_('hwxUi')(700,900,2300,3600);o.push([a.x|0,a.z|0,Math.hypot(a.x-700,a.z-900)|0,h.x_('Fr')(700,900,a.x,a.z)?.len|0])}return JSON.stringify(o)''')
    for k in (1,3):
        e('await car("car_gt3");h.start(h.x_("hwxStr")(...h.x_("hwxSR")[%d]));'%k+'''await R(30);let T=h.HUD.task;await go(T.x,T.z,T.y);await R(10);const o=[[h.G.car.p.x|0,h.G.car.p.z|0]];for(let i=0;i<240;i++){await R(60);if(i%20===0)o.push(h.HUD.sub+' '+h.Q.cars.map(c=>(c.s*3.6|0)+'/'+(c.body|0)).join(','));if(!h.Q.on)break}const r=[o,St(),h.S.money-M0];M0=h.S.money;h.close();return JSON.stringify(r)''')
    e('''await foot();h.start(h.x_('hwxSky')());await R(10);await sl(900);const o=[];for(let i=0;i<20;i++){o.push([h.P.p.y|0,h.P.v.y.toFixed(1),h.P.par,h.HUD.sub]);if(i===4){h.P.auto=1}if(i===5){await shot()}await R(i<8?120:600);if(!h.Q.on)break}const r=[o,St(),h.S.money-M0];M0=h.S.money;return JSON.stringify(r)''')
