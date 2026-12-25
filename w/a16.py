from t import *
import time,json
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot.js').read())
    st=lambda n,r=0:p.ev('([n,r])=>{const h=HW;for(let i=0;i<n;i++)h.step(1/60,1/60);if(r){h.G.noR=false;h.step(1/60,1/60);h.G.noR=true}}',[n,r])
    key=lambda k,n=3:(p.pg.keyboard.down(k),st(n),p.pg.keyboard.up(k),st(1))
    print(p.ev('''()=>{const h=HW;h.S.cheat=false;h.S.weps={gun:60,rifle:300,shot:40,c4:5,nade:4,rpg:4,bat:1};h.G.wep='rifle';
      const T={};for(const b of h.W.blds)T[b.t]=(T[b.t]||0)+1;const b=h.W.blds.find(b=>/house|villa|hse|det/i.test(b.t))||h.W.blds.find(b=>!b.shop&&b.t!=='void');window.B=b;h.emit('tp',{x:b.x,z:b.z});h.close();const d=h.W.door(b);h.P.p.set(d.x,d.y+.1,d.z);for(let i=0;i<30;i++)h.step(1/60,1/60);return [b.t,JSON.stringify(T).slice(0,600),document.querySelector('#pr').innerText]}'''))
    key('e'); time.sleep(1.2); st(30,1); p.shot('i0')
    q='()=>({ins:HW.G.inside&&HW.G.inside.kind,H:HW.G.inside&&HW.G.inside.H,spots:HW.G.inside&&HW.G.inside.spots.map(s=>s.label),pr:document.querySelector("#pr").innerText,peds:HW.peds.filter(p=>p.inn).map(p=>[p.st,p.hp,p.job,+p.D?.toFixed(1),p.dead])})'
    print(p.ev(q))
    print(p.ev('''async()=>{const h=HW,I=h.G.inside;if(!I)return;const s=I.spots.find(s=>/초인종|들어|노크|문|집/.test(s.label)&&!/나가|밖/.test(s.label));if(!s)return 'no';h.P.p.set(s.x,s.y,s.z);for(let i=0;i<20;i++)h.step(1/60,1/60);return [s.label,document.querySelector('#pr').innerText]}'''))
    key('e'); time.sleep(1.2); st(30,1); p.shot('i1'); print(p.ev(q))
