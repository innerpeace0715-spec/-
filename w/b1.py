from t import *
import json
with P() as p:
    p.dpr(1280,720,1); p.load(); print(p.ev(open('boot2.js').read()))
    print(p.ev(open('car.js').read(),['car_sed',700,900]))
    print(p.ev('''()=>{const h=HW;h.S.cheat=false;h.S.flags.nocop=0;h.S.flags.god=1;for(let i=0;i<40;i++)h.step(1/60,1/60);
      const E=h.W.edges,c={};for(const e of E){const k=e.c+':'+e.lm+(e.sz?'S':'');c[k]=(c[k]||0)+1}
      return JSON.stringify([h.G.mode,c,h.W.nodes.filter(n=>n.sig).length,h.W.nodes.filter(n=>n.cam).length,document.querySelector('#sp').innerText])}'''))
    print(p.ev('''async()=>{const h=HW,c=K,out=[];window.TS=[];const T=h.U.toast;
     const mo=new MutationObserver(m=>{for(const r of m)for(const n of r.addedNodes)n.textContent&&TS.push(n.textContent.slice(0,120))});mo.observe(document.body,{childList:true,subtree:true});
     const run=(cam,red,turn,stop,v,sz)=>{const E=h.W.edges.filter(e=>(e.c===1||e.c===0)&&e.len>140&&!!e.sz===!!sz&&h.W.nodes[e.b].sig&&!!h.W.nodes[e.b].cam===cam&&Math.hypot(e.P[0],e.P[2])<7000);
      if(!E.length)return 'none';const e=E[(Math.random()*E.length)|0],N=h.W.nodes[e.b],a=h.W.at(e,e.len-e.t1-24,-e.hw*.5,{});
      h.G.want=0;h.S.bills.length=0;h.S.lic=null;
      // 신호 위상: Aw 를 직접 못 부르므로 시간 34초 주기를 훑으며 정한다
      const idx=h.W.adj[N.i].findIndex(q=>q.e===e&&q.d===-1);window.LX=[e,N,idx];
      c.p.set(a.x,a.y+c.sp.cg+.1,a.z);c.q.setFromAxisAngle(new h.V3(0,1,0),a.h);c.h=a.h;c.w.set(0,0,0);const vs=v/3.6;
      const dir=()=>[Math.sin(c.h),Math.cos(c.h)];h.W.stream(a.x,a.y,a.z,true);h.cars.forEach(q=>q.dead=1);
      const n0=TS.length;let yaw=0;
      for(let i=0;i<Math.round(11*60);i++){let sp=vs;if(stop&&i<130)sp=i<70?6:0; if(turn&&i>(stop?150:90)&&Math.abs(yaw)<1.5){yaw-=.02;}
        const H=a.h+yaw;c.q.setFromAxisAngle(new h.V3(0,1,0),H);c.v.x=Math.sin(H)*sp;c.v.z=Math.cos(H)*sp;h.cars.forEach(q=>{if(Math.hypot(q.car.p.x-c.p.x,q.car.p.z-c.p.z)<40)q.dead=1});h.step(1/60,1/60);if(h.U.opened())break}
      const o=[cam,red,turn,stop,v,TS.slice(n0).filter(t=>/위반|단속|침범|과속|정차|벌점|방해/.test(t)).slice(0,4),h.S.bills.map(b=>[b.n,b.a]),h.S.lic&&h.S.lic.log,h.U.opened()];h.close();h.phys.filter(q=>q.pol).forEach(q=>{q.leave=1});return o};
     const R=[];for(let k=0;k<4;k++)R.push(run(true,1,0,0,50));for(let k=0;k<3;k++)R.push(run(false,1,0,0,50));R.push(run(true,1,0,0,95));R.push(run(true,1,0,0,50,1));for(let k=0;k<2;k++)R.push(run(false,1,1,0,30));for(let k=0;k<2;k++)R.push(run(false,1,1,1,30));return JSON.stringify(R)}''').replace('],[','],\n['))
    p.ev('()=>{HW.G.noR=false;for(let i=0;i<4;i++)HW.step(1/60,1/60)}'); p.shot('b1')
