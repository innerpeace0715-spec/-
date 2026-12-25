([m,ang,dist,hgt,door,hood,u,fov])=>{const h=HW,G=h.G,A=h.W.airs[0];G.hold=true;document.querySelectorAll('#hud,#ov').forEach(e=>e.style.display='none');h.S.min=(u&&u.min)||11*60;
 const X=A.x,Z=A.z0+2300,Y=h.W.ground(X,Z);h.P.p.set(X+30,Y,Z);
 const c=new h.Car(m,X,Y,Z,0,null);Object.assign(c.u,u||{});c.col=(u&&u.col)||'#b3322a';c.wl.forEach(w=>{w.c=1;w.y=0});c.p.y=Y+c.sp.cg;c.on=false;c.demo=1;c.dt=[door,door];c.door=[door,door];c.ht=c.hood=hood;G.show=[c];
 G.cine=(e,cc)=>{cc.position.set(X+Math.sin(ang)*dist,Y+hgt,Z+Math.cos(ang)*dist);cc.up.set(0,1,0);cc.lookAt(X,Y+.55,Z);};
 G.fovSet=fov||38;G.noR=true;for(let i=0;i<50;i++)h.step(1/30,1/30);G.noR=false;h.step(1/60,1/60);h.step(1/60,1/60);G.noR=true;return G.errN}
