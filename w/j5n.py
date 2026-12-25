from t import *
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot2.js').read()); p.ev(open('lib.js').read())
    e=lambda js:print(p.ev('async()=>{const h=HW;try{'+js+'}catch(e){return String(e.stack||e).slice(0,400)}}'),flush=True)
    e('''h.emit('tp',{x:700,z:900});h.close();h.G.inside=null;h.S.cheat=false;h.S.flags.god=1;h.S.money=1e9;h.G.sp=20;const B=h.x_('hwxHB');const o=[];for(let i=0;i<50;i+=4){const g=B[i],m=h.S.money;await go(g.x+.8,g.z,g.y);await R(60);o.push([i,h.S.money-m,h.P.p.y.toFixed(1),g.y.toFixed(1)].join())}return B.length+' '+o.join(' ')''')
    p.pg.keyboard.down('CapsLock'); e('await R(2);const t=h.G.spO;await R(30);return JSON.stringify([t,h.G.spG])'); p.pg.keyboard.up('CapsLock')
    e('''h.G.spO=false;h.start(h.x_('hwxSky')());await R(10);await sl(900);await R(300);h.P.auto=1;await R(60);const m=h.HUD.marks[0];h.P.p.y=130;for(let i=0;i<4000&&h.Q.on;i++){h.P.p.x=m.x+1.5;h.P.p.z=m.z+1.5;await R(1)}await R(30);return JSON.stringify([St(),h.S.money-1e9,h.G.dead])''')
    e('''h.x_('hwxBzM')();document.querySelectorAll('#mn [data-i]')[1].click();h.close();return JSON.stringify(h.S.hbiz)''')
    # 저장·불러오기
    e('''h.S.lic={p:15,log:[[1,15,'x']],su:0,rv:0,ed:-999,n:1};h.x_('Ii')();const k=Object.keys(localStorage).map(k=>[k,localStorage[k].length]);return JSON.stringify([k,Object.keys(localStorage).some(k=>localStorage[k].includes('hbiz')&&localStorage[k].includes('"lic"'))])''')
