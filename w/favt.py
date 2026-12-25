from base import *
import sys
K=[int(a) for a in sys.argv[1:]] or range(6)
with P() as p:
    start(p); p.ev(open('bot.js').read())
    for k in K:
        r=p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G,k=%d,V=h.V3;let lg=[],last='',stuck=0;const m0=h.S.money;if(G.mode==='car')await foot();const J=x('hxsJ')[k];
        x('Mi')({t:J.t,sub:J.d,job:1,async run(){await J.run();window._ok=1}});window._ok=0;let done='';const t0=performance.now();
        const aim=(X,Y,Z)=>{const c=G.cam.position;const u=new V();G.cam.getWorldDirection(u);S.yaw+=Math.atan2(X-c.x,Z-c.z)-Math.atan2(u.x,u.z);S.h=S.yaw;const e=new V(X-c.x,Y-c.y,Z-c.z).normalize();x('yt').y+=(Math.asin(u.y)-Math.asin(e.y))};
        for(let i=0;i<900&&performance.now()-t0<100000;i++){
          if(document.body.classList.contains('dlg')){await dlg();continue}
          if(window._ok){done='성공';break}
          if(!x('Xt').on){done='끝 '+(tt_()||'')+' '+(document.querySelector('#mn')?.innerText||'').slice(0,90);break}
          if(G.work){lg.push('작업');await win(1);continue}
          const ob=h.HUD.ob||'';if(ob!==last){lg.push(ob);last=ob;stuck=0}else stuck++;if(stuck>160){done='막힘: '+ob+' ['+h.HUD.sub+'] '+G.mode;break}
          const tk=h.HUD.task;
          if(/물을 뿌리/.test(ob)){S.yaw+=.3;S.h=S.yaw;x('ks').M0=1;await R(120);lg[9]=h.HUD.sub}
          else if(/타세요/.test(ob)){const c=x('Xt').cars[0]||x('sn').filter(c=>c!==G.car).sort((a,b)=>a.p.distanceTo(S.p)-b.p.distanceTo(S.p))[0]||await car('car_drf');if(!G.car){const q=c.toW(1.6,0,.2,new V());S.p.set(q.x,x('Ue')(q.x,q.z,q.y+2)+.05,q.z);await R(6);await tap('KeyF');await R(60)}}
          else if(/내리/.test(ob)&&G.mode==='car'&&!tk){await tap('KeyF');await R(40)}
          else if(/살살 밀어/.test(ob)){const c=x('Xt').cars[0];const m=h.HUD.marks[0];const a=Math.atan2(m.x-c.p.x,m.z-c.p.z);if(i%%30===0)lg.push(h.HUD.sub);const D=Math.hypot(m.x-c.p.x,m.z-c.p.z);c.h=a;c.q.setFromAxisAngle(new V(0,1,0),a);{const q=c.toW(0,0,-2.4,new V());S.p.set(q.x,x('Ue')(q.x,q.z,c.p.y+1)+.05,q.z)};S.yaw=S.h=a;kd('KeyW',1);await R(20);kd('KeyW',0);if(i%%30===29)lg.push('속도'+c.v.length().toFixed(1));if(i>60&&D>30&&i%%20===0){c.p.x+=Math.sin(a)*(D-20);c.p.z+=Math.cos(a)*(D-20);c.p.y=x('Ue')(c.p.x,c.p.z,c.p.y+30)+c.sp.cg+.1}}
          else if(/장면 1/.test(ob)){kd('KeyW',1);await R(30);const o=x('hxtO')();if(Math.hypot(G.car.p.x-o.x,G.car.p.z-o.z)>95){G.car.p.set(o.x,o.y+1,o.z-90);G.car.h=0;G.car.q.identity();G.car.v.set(0,0,18)}}
          else if(/장면 2/.test(ob)){kd('KeyW',1);kd('KeyA',1);kd('Space',1);await R(200);kd('Space',0);kd('KeyA',0);const o=x('hxtO')();G.car.p.set(o.x,o.y+1,o.z)}
          else if(/장면 3/.test(ob)){kd('KeyW',1);kd('KeyA',1);kd('KeyQ',1);await R(60);kd('KeyQ',0);kd('KeyA',0)}
          else if(/사진|8~18/.test(ob)){const L=x('Xt').peds;const c=L[0].p;const a=1.57+i*.05;if(i%%6===0){S.p.set(c.x+Math.sin(L[0].h+Math.PI)*16,x('Ue')(c.x+Math.sin(L[0].h+Math.PI)*16,c.z+Math.cos(L[0].h+Math.PI)*16,c.y+2)+.05,c.z+Math.cos(L[0].h+Math.PI)*16);S.v.set(0,0,0);await R(6)}aim((L[0].p.x+L[1].p.x)/2,c.y+1.2,(L[0].p.z+L[1].p.z)/2);await R(3);if(i%%12===0)lg.push(h.HUD.sub);if(G.qact){G.qact.f();await R(10)}}
          else if(tk){await put(tk,G.mode==='car'?0:1.2);await R(6);if(/여세요|열세요/.test(ob)){await tap('KeyE');await act(5)}}
          else await R(20);
          for(const c of['KeyW'])if(!/장면/.test(ob))kd(c,0)}
        x('ks').M0=0;for(const c of['KeyW','KeyA','Space','KeyQ'])kd(c,0);return [J.t,done,'+'+((h.S.money-m0)/1e4|0)+'만','err'+(G.errN||0),lg.join(' / ')].join(' | ')}"""%k)
        print(r[:1100],flush=True)
        p.ev("""async()=>{const x=HW.x_;x('qt')();await R(5);if(x('Xt').on){x('rt')('giveup');await R(20)}mi('나중에 하기');x('qt')();await R(30);HW.G.want=0}""")
