(ids)=>{const h=HW,G=h.G,A=h.W.airs[0];G.hold=true;
 document.querySelectorAll('#hud,#ov').forEach(e=>e.style.display='none');
 h.S.min=11*60;
 h.P.p.set(A.x,A.h+.1,A.z0+2300);h.P.v.set(0,0,0);
 const Y=h.W.ground(A.x,A.z0+2300);
 G.show=ids.map((o,i)=>{const [m,ang,u]=o;const c=new h.Car(m,A.x+(i%3-1)*6.6,Y,A.z0+2300+Math.floor(i/3)*-6.5,ang??.6,null);Object.assign(c.u,u||{});c.col=(u&&u.col)||['#b3322a','#2b5f9a','#d9a520','#8b9096','#1f4a38','#f1f1ee'][i%6];c.wl.forEach(w=>{w.c=1;w.y=0});c.p.y=Y+c.sp.cg;c.on=false;c.demo=1;return c});
 h.P.p.set(A.x+30,Y,A.z0+2300);
 const n=Math.ceil(ids.length/3);
 G.cine=(e,c)=>{c.position.set(A.x-1,Y+5.2+n*1.2,A.z0+2300+9.5+n*1.5);c.up.set(0,1,0);c.lookAt(A.x,Y+.3,A.z0+2300-(n-1)*3);};
 G.fovSet=52;G.noR=true;for(let i=0;i<40;i++)h.step(1/30,1/30);G.noR=false;h.step(1/60,1/60);h.step(1/60,1/60);G.noR=true;return [G.errN,G.mode]}
