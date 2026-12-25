from t import *
import time,json
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot.js').read())
    st=lambda n,r=0:p.ev('([n,r])=>{const h=HW;for(let i=0;i<n;i++)h.step(1/60,1/60);if(r){h.G.noR=false;h.step(1/60,1/60);h.G.noR=true}}',[n,r])
    print(p.ev('''()=>{const h=HW,r=[];for(const s of h.W.shops)if(/deal|tune/.test(s.shop))r.push(s.t+':'+s.br+':'+s.nm);return r.join(' | ')}'''))
    # brand shop
    p.ev('''()=>{const h=HW;h.S.cheat=false;h.S.money=9e9;const s=h.W.shops.find(s=>s.nm.includes('볼타'));window.SH=s;h.emit("tp",{x:s.x,z:s.z});h.close();for(let i=0;i<40;i++)h.step(1/60,1/60);
      const u=s.m.use,c=Math.cos(s.h),q=Math.sin(s.h);h.P.p.set(s.x+u[0]*c+u[2]*q,s.y+.1,s.z-u[0]*q+u[2]*c);for(let i=0;i<40;i++)h.step(1/60,1/60)}''')
    p.ev('()=>{const h=HW;h.G.noR=false;h.step(1/60,1/60);h.G.noR=true}');p.shot('h0')
    print('prompt',p.ev('()=>document.querySelector("#pr").innerText'))
    p.pg.keyboard.down('e'); st(3); p.pg.keyboard.up('e'); st(40,1); p.shot('h1'); print(p.ev('()=>document.querySelector("#mn").innerText.slice(0,400)'))
    p.pg.keyboard.press('ArrowDown'); 
    p.ev('()=>{HW.close();HW.G.cine=null;HW.G.show=[]}'); st(5)
    # tune shop
    print(p.ev('''()=>{const h=HW;const s=h.W.shops.find(s=>s.nm.includes('오토랩'));h.emit("tp",{x:s.x,z:s.z});h.close();h.S.cars[0].m='car_evs';h.emit('callCar',0);for(let i=0;i<20;i++)h.step(1/60,1/60);const u=s.m.use,c=Math.cos(s.h),q=Math.sin(s.h);const X=s.x+u[0]*c+u[2]*q,Z=s.z-u[0]*q+u[2]*c;const C=h.G.own;C.p.set(X,s.y+C.sp.cg+.2,Z);C.v.set(0,0,0);h.P.p.set(X,s.y+.1,Z);C.p.x+=4;for(let i=0;i<30;i++)h.step(1/60,1/60);return [s.nm,!!h.G.own,document.querySelector('#pr').innerText]}'''))
    p.pg.keyboard.down('e'); st(3); p.pg.keyboard.up('e'); st(30,1); p.shot('h2')
    print(p.ev('()=>document.querySelector("#mn").innerText.slice(0,900)'))
    print(p.ev('''async()=>{const h=HW,b=[...document.querySelectorAll('#mn [data-i]')].find(b=>b.textContent.includes('전용 무늬'));if(!b)return 'none';b.click();for(let i=0;i<5;i++)h.step(1/60,1/60);return document.querySelector("#mn").innerText.slice(0,300)}'''))
    p.ev('()=>{const b=[...document.querySelectorAll("#mn [data-i]")].find(b=>b.textContent.includes("홀로"));b.click()}'); st(20,1); p.shot('h3')
