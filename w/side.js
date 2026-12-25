([ids,D,top])=>{const h=HW,G=h.G,A=h.W.airs[0];G.hold=true;document.querySelectorAll('#hud,#ov').forEach(e=>e.style.display='none');h.S.min=11*60;
 const X=A.x,Z=A.z0+2300,Y=h.W.ground(X,Z);h.P.p.set(X+30,Y,Z);
 G.show=ids.map((o,i)=>{const [m,u]=Array.isArray(o)?o:[o];const c=new h.Car(m,X+(i%2?-3.2:3.2),Y,Z-Math.floor(i/2)*3,Math.PI/2,null);Object.assign(c.u,u||{});c.col=(u&&u.col)||'#b3322a';c.wl.forEach(w=>{w.c=1;w.y=0});c.p.y=Y+c.sp.cg;c.on=false;c.demo=1;return c});
 const n=Math.ceil(ids.length/2);
 G.cine=(e,c)=>{c.position.set(X,Y+(top||1.2)+n*.9,Z+D+2);c.up.set(0,1,0);c.lookAt(X,Y+.2,Z-(n-1)*1.5);};
 G.fovSet=30;G.noR=true;for(let i=0;i<60;i++)h.step(1/30,1/30);G.noR=false;h.step(1/60,1/60);h.step(1/60,1/60);G.noR=true;return G.errN}
