()=>{const h=HW,G=h.G,P=h.P,A=h.W.airs[0];G.cine=null;G.show=[];G.noR=true;P.p.set(A.x,A.h+.1,A.z0+2300);P.v.set(0,0,0);P.yaw=P.h=0;h.CAM.mode=0;
 for(let i=0;i<30;i++)h.step(1/60,1/60);
 const K=(c,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c}));
 const L=[];let pv=[P.v.x,P.v.z],pa=[0,0],ph=P.h,pw=0;const cam=G.cam.position;let pc=[cam.x,cam.z],pcv=[0,0];
 const S=(n,t)=>{let mj=0,mw=0,mc=0,r=[];for(let i=0;i<n;i++){h.step(1/60,1/60);const a=[(P.v.x-pv[0])*60,(P.v.z-pv[1])*60];mj=Math.max(mj,Math.hypot(a[0]-pa[0],a[1]-pa[1])*60);let w=Math.atan2(Math.sin(P.h-ph),Math.cos(P.h-ph))*60;mw=Math.max(mw,Math.abs(w-pw)*60);const cv=[(cam.x-pc[0])*60,(cam.z-pc[1])*60];mc=Math.max(mc,Math.hypot(cv[0]-pcv[0],cv[1]-pcv[1])*60);pcv=cv;pc=[cam.x,cam.z];pa=a;pv=[P.v.x,P.v.z];ph=P.h;pw=w;r.push(Math.hypot(...pv))}
   const f=r[r.length-1];const t90=r.findIndex(v=>f>.5?v>f*.9:v<.3);L.push(t+' vEnd '+f.toFixed(2)+' t90 '+(t90/60).toFixed(2)+'s jerk '+mj.toFixed(0)+' turnAcc '+mw.toFixed(0)+' camAcc '+mc.toFixed(0))};
 K('KeyW',1);S(60,'walk');K('ShiftLeft',1);S(60,'sprint');K('KeyD',1);S(30,'diag');K('KeyW',0);S(30,'right');K('KeyD',0);K('KeyA',1);S(40,'reverse');K('KeyA',0);K('ShiftLeft',0);S(40,'stop');return L.join('\n')}
