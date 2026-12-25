from t import *
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot2.js').read()); p.ev(open('lib.js').read())
    e=lambda js:print(p.ev('async()=>{const h=HW;try{'+js+'}catch(e){return String(e.stack||e).slice(0,400)}}'),flush=True)
    e('''h.emit('tp',{x:700,z:900});h.close();h.G.inside=null;h.S.cheat=false;h.S.flags.god=1;h.S.flags.nocop=1;h.S.weps={rifle:400,gun:90,rpg:5,nade:3,c4:3};h.G.sp=20;const b=h.W.blds.find(b=>b.t==='house');window.B=b;h.x_('Ad')(b,0,'lobby');await R(20);window.dummy=async(d=5)=>{h.peds.forEach(q=>q.dead=1);await R(3);const a=h.P.yaw;const q=h.x_('Cs')(h.P.p.x+Math.sin(a)*d,h.P.p.y,h.P.p.z+Math.cos(a)*d,a+3.14,{stay:true,st:'post',post:[h.P.p.x+Math.sin(a)*d,h.P.p.z+Math.cos(a)*d,a+3.14,0],hp:500,inn:1});return q};return JSON.stringify([!!h.G.inside,h.G.inside.W,h.P.p])''')
    p.pg.mouse.move(640,350)
    for w,ams in (('rifle',['hp','hp','hp','std','std','tr','tr']),('shot',['bird']),('gun',['std','std','std'])):
      for am in ams:
        e("""h.S.weps['%s']=90;h.G.wep='%s';h.S.amo={};h.S.amo['%s']={hp:60,ap:60,rub:60,inc:60,tr:60,slug:60,bird:60};h.S.amt={};h.S.amt['%s']='%s';h.P.rl=0;window.q_=await dummy(4);q_.hp=500;await R(30);if(h.G.clip)h.G.clip['%s']=8;h.P.rl=0;const d=q_.p;h.P.pit=Math.atan2(h.P.p.y+1.64-(d.y+1.15),4);await R(4);return ''"""%(w,w,w,w,am,w))
        p.pg.keyboard.down('q'); e('await R(2)'); p.pg.keyboard.up('q'); e('await R(8);return "%s %s "+[500-q_.hp|0,h.G.dn.map(d=>d.v)]'%(w,am)); e("return JSON.stringify([h.G.clip,h.P.rl,h.S.weps,h.S.amo,q_.st,q_.D,h.P.stag,h.P.down])"); e('await R(40)')
