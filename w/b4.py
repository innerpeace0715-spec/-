from t import *
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot2.js').read()); p.ev(open('car.js').read(),['car_sed',700,900])
    print(p.ev('''async()=>{const h=HW,c=K,o=[];h.S.cheat=false;h.S.money=5e8;h.S.flags.nocop=0;h.S.flags.god=1;const R=(n,f)=>{for(let i=0;i<n;i++){f&&f(i);h.step(1/60,1/60)}};R(20);
      // 우회전 판정 4가지: 정지 안 함/함, 직진
      const go=(turn,stop)=>{const n0=h.S.stat.viol||0;h.law.cd={};h.law.stop=null;for(const q of h.phys)q.pol&&(q.leave=1);const E=h.W.edges.filter(e=>(e.c===1||e.c===0)&&e.len>140&&!e.sz&&h.W.nodes[e.b].sig&&!h.W.nodes[e.b].cam&&Math.hypot(e.P[0],e.P[2])<6000);const e=E[(Math.random()*E.length)|0],N=h.W.nodes[e.b],idx=h.W.adj[N.i].findIndex(q=>q.e===e&&q.d===-1),a=h.W.at(e,e.len-e.t1-20,-e.hw*.5,{});h.W.stream(a.x,a.y,a.z,true);
       c.p.set(a.x,a.y+c.sp.cg+.1,a.z);c.h=a.h;c.w.set(0,0,0);let yaw=0;
       // 통과 시각이 빨강이 되도록 시간 이동
       const Aw=h.x_('Aw');const tc=(stop?4.5:20/9);for(let k=0;k<34;k++){const t0=h.G.t;h.G.t=t0+tc;const p=Aw(N,idx);h.G.t=t0;h.G.t=t0+tc+1.5;const p2=Aw(N,idx);h.G.t=t0;if(p===2&&p2===2)break;h.G.t+=1}
       R(620,i=>{const t=i/60;let v=9;if(stop){v=t<1.9?9:t<3.6?0:7}const cross=stop?4.3:2.3;if(turn&&t>cross&&yaw>-1.5)yaw-=.022;if(turn&&yaw<=-1.4)v=3;c.q.setFromAxisAngle(new h.V3(0,1,0),a.h+yaw);c.w.set(0,0,0);c.v.x=Math.sin(a.h+yaw)*v;c.v.z=Math.cos(a.h+yaw)*v;for(const q of h.cars)if(Math.hypot(q.car.p.x-c.p.x,q.car.p.z-c.p.z)<45)q.dead=1;h.G.want=0});
       return [turn,stop,(h.S.stat.viol||0)-n0,Object.keys(h.law.cd)]};
      for(const [a,b] of [[0,0],[0,0],[1,0],[1,0],[1,1],[1,1],[1,1],[1,1],[1,1],[1,1]])o.push(go(a,b));h.close();return JSON.stringify(o)}'''))
    # 정차 요구 → 범칙금
    print(p.ev('''async()=>{const h=HW,c=K,o=[];const R=(n,f)=>{for(let i=0;i<n&&!h.U.opened();i++){f&&f(i);h.step(1/60,1/60)}};h.close();h.law.stop=null;h.S.lic=null;h.S.bills.length=0;
      for(const q of h.phys)q.pol&&(q.leave=1);const E=h.W.edges.filter(e=>e.c===0&&e.len>300);const e=E[2],a=h.W.at(e,150,-e.hw*.5,{});c.p.set(a.x,a.y+c.sp.cg,a.z);c.q.setFromAxisAngle(new h.V3(0,1,0),a.h);c.v.set(0,0,0);R(10);
      h.x_('hwxPull')({k:'spd',n:'속도위반(60–80km/h)',f:12e4,p:60,over:65,v:125,lim:60});const s=h.law.stop;o.push(!!s);R(60*30,()=>{c.v.x*=.5;c.v.z*=.5});o.push(s&&s.t.toFixed(1),h.U.opened(),document.querySelector('#mn').innerText.slice(0,400));return JSON.stringify(o)}'''))
    p.ev('()=>{HW.G.noR=false;for(let i=0;i<4;i++)HW.st0(1/60,1/60)}'); p.shot('b4')
    print(p.ev('''()=>{const h=HW;[...document.querySelectorAll('#mn [data-i]')].find(b=>b.textContent.includes('고지서로')).click();return JSON.stringify([h.S.lic,h.S.bills,h.U.opened(),h.S.day])}'''))
    p.ev('()=>HW.x_("hwxLicM")()'); p.shot('b5')
