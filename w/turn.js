([ids,speeds])=>{const h=HW,G=h.G,D=h.I,A=h.W.airs[0];G.cine=null;G.show=[];const out=[];
 G.hold=true;h.S.opt.diff=1;
 const X=A.x,Z=A.z0+2300,Y=h.W.ground(X,Z);h.W.stream&&h.W.stream(X,Y,Z,true);
 for(const m of ids){const row=[m];for(const v of speeds){const c=new h.Car(m,X,Y,Z,0,null);c.p.y=Y+c.sp.cg;c.player=true;const vs=v/3.6;c.v.set(0,0,vs);c.wl.forEach(w=>{w.sp=vs/w.r;w.c=1});
  c.gear=1;for(let i=0;i<c.sp.gears.length;i++)if(vs>c.sp.gears[i]*.7)c.gear=Math.min(i+2,c.sp.gears.length);
  const dt=1/60;let h0=0,last=0,tot=0,yr1=0,y90=0,maxR=0,maxS=0,rel=0;const tr=[];
  const st=(lx,thr)=>{D.src='key';D.kb=true;D.kw=thr>0;D.ks=false;D.lx=lx;D.lt=0;D.rt=thr;D.b={};D.hit={};h.driveT(c,dt);c.thr=thr;c.step(dt);const d=Math.atan2(Math.sin(c.h-last),Math.cos(c.h-last));last=c.h;tot+=d;
   const up=new h.V3(0,1,0).applyQuaternion(c.q);maxR=Math.max(maxR,Math.acos(Math.min(1,up.y))*57.3);const sl=Math.abs(Math.atan2(c.v.x*Math.cos(c.h)-c.v.z*Math.sin(c.h),Math.max(1,c.s)))*57.3;maxS=Math.max(maxS,sl);return Math.abs(d)/dt};
  for(let i=0;i<20;i++)st(0,c.s<vs?.6:0); tot=0;maxS=0;
  for(let i=0;i<180;i++){const y=st(-1,c.s<vs?1:0);tr.push(y);if(i===59)yr1=Math.abs(tot)}
  const pk=tr.slice(90,180).reduce((a,b)=>a+b)/90;const i90=tr.findIndex(y=>y>pk*.8)/60;const vend=c.v.length();
  const T3=Math.abs(tot);let q=0;for(let i=0;i<120;i++){const y=st(0,c.s<vs?1:0);if(y>.06)q=i/60}
  row.push([v,'1s',Math.round(yr1*57.3)+'°','3s',Math.round(T3*57.3)+'°','R',(vend/Math.max(pk,.01)).toFixed(1),'t80',i90.toFixed(2),'rel',q.toFixed(2),'roll',maxR.toFixed(0),'slip',maxS.toFixed(0),'ve',Math.round(vend*3.6)].join(' '))}
 out.push(row.join('\n   '))}return out.join('\n')}
