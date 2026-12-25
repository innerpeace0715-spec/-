from t import *
import time,json
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot.js').read())
    st=lambda n,r=0:p.ev('([n,r])=>{const h=HW;for(let i=0;i<n;i++)h.step(1/60,1/60);if(r){h.G.noR=false;h.step(1/60,1/60);h.G.noR=true}}',[n,r])
    key=lambda k,n=3:(p.pg.keyboard.down(k),st(n),p.pg.keyboard.up(k),st(1))
    p.ev('''()=>{const h=HW;h.S.cheat=false;h.S.weps={gun:60,rifle:300,shot:40,c4:5,nade:4,rpg:4,bat:1};h.S.amo={rifle:{hp:60,ap:60,rub:60,inc:60}};h.G.wep='rifle';
      const b=h.W.blds.find(b=>b.t=='villa');h.emit('tp',{x:b.x,z:b.z});h.close();const d=h.W.door(b);h.P.p.set(d.x,d.y+.1,d.z);for(let i=0;i<30;i++)h.step(1/60,1/60)}''')
    key('e'); time.sleep(1.2); st(10)
    aim='''(o)=>{const h=HW,p=h.peds.filter(p=>p.inn&&p.st!=='down'&&!p.dead).sort((a,b)=>a.D-b.D)[0];if(!p)return null;window.T=p;p.hp=500;if(o)h.P.p.set(p.p.x-Math.sin(h.P.h)*0+ (h.G.inside.b?0:0),h.P.p.y,p.p.z);const dx=p.p.x-h.P.p.x,dz=p.p.z-h.P.p.z;h.P.yaw=h.P.h=Math.atan2(dx,dz);h.P.pit=Math.atan2(h.P.p.y+1.64-(p.p.y+1.15),Math.hypot(dx,dz));return [p.job,Math.hypot(dx,dz)]}'''
    p.pg.mouse.move(640,360);key('v');key('v');st(5)
    for am in ('std','hp','ap','rub','inc'):
        p.ev('(a)=>{HW.S.amt={rifle:a};HW.S.weps.rifle=100;HW.G.clip.rifle=30;HW.P.rl=0;HW.G.dn.length=0}',am); r=p.ev(aim); st(8); p.ev('()=>{T.hp=500;T.p0=T.hp}')
        p.pg.keyboard.down('q'); st(2); p.pg.keyboard.up('q'); st(2); print(am,r,p.ev('()=>[500-T.hp,HW.G.dn.map(d=>d.v),T.st]')); st(30)
    st(1,1); p.shot('j0')
    # c4 on NPC
    p.ev("()=>{HW.G.wep='c4'}"); print(p.ev(aim)); st(10)
    print(p.ev('''()=>{const h=HW,T=window.T;const d=[T.p.x-h.P.p.x,T.p.z-h.P.p.z],l=Math.hypot(...d);h.P.p.x=T.p.x-d[0]/l*2.2;h.P.p.z=T.p.z-d[1]/l*2.2;h.P.pit=.12;return l}''')); st(5)
    p.pg.keyboard.down('q'); st(4); p.pg.keyboard.up('q'); st(60,1); p.shot('j1')
    print('shells',p.ev('()=>HW.Bm.shells.map(s=>[s.k,s.set,!!s.pd,s.p.toArray().map(v=>+v.toFixed(2)),s.pd&&s.pd.p.toArray().map(v=>+v.toFixed(2))])'))
    p.ev('()=>{T.hp=60}'); key('c'); st(12,1); p.shot('j2'); st(20); print('after',p.ev('()=>[T.st,T.hp,HW.S.hp,HW.Bm.shells.length,HW.G.errN]'))
    p.ev("()=>{HW.G.wep='rpg';HW.P.pit=.05}"); st(10); p.pg.keyboard.down('q'); st(2); p.pg.keyboard.up('q'); st(30); print('rpg',p.ev('()=>[HW.S.weps.rpg,HW.Bm.shells.length,HW.S.hp,HW.G.errN]'))
