from base import *
import sys,json
only=sys.argv[1:] 
PRE="""()=>{const h=HW,x=h.x_,S=h.P,N=x('N');document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>');
 h.S.cheat=1;x('yo')().god=1;
 const X=window.X={D:[],M:[],C:[]};const mt=(c,o={})=>new N.MeshStandardMaterial({color:c,roughness:.6,...o});
 X.clr=()=>{for(const q of X.D)q.dead=1;X.D=[];for(const m of X.M)h.G.scene.remove(m);X.M=[];for(const c of X.C){const i=x('sn').indexOf(c);i>=0&&x('sn').splice(i,1)}X.C=[]};
 X.at=async(xx,z,y,min=660,o={})=>{h.G.cine=null;X.clr();const W=x('Se');W.next=0;h.S.min=min;W.t=900;W.cl=o.cl??.3;W.rain=o.rain||0;h.G.rain=o.rain||0;h.G.wetT=o.rain?1:0;await go(xx,z,y);X.o=S.p.clone();X.h=o.h||0;h.G.crowd=o.crowd??0.01;for(const q of x('Wt'))if(Math.hypot(q.p.x-xx,q.p.z-z)<40){q.dead=1}X.clean=1;for(const q of x('an'))if(o.nocar!==0&&Math.hypot(q.x-xx,q.z-z)<60)q.dead=1;S.hide_=1};
 X.w=(u,v,y=0)=>{const c=Math.cos(X.h),s=Math.sin(X.h);return new N.Vector3(X.o.x+u*c+v*s,X.o.y+y,X.o.z-u*s+v*c)};
 X.ped=(L,u,v,a,pose,o={})=>{const w=X.w(u,v);const LL=typeof L==='string'?(L==='doyun'?{...S.look}:x('XA')[L]):x('dr')(L);const q=x('vs')(w.x,w.y,w.z,a+X.h,{L:LL,stay:!0,st:'idle',t:9999,...o});q._s=[a+X.h,pose,o.ph||0,o.am||0,o.fph||0,o.lean||0];X.D.push(q);return q};
 X.car=(m,u,v,a,col)=>{const w=X.w(u,v),c=new h.Car(m,w.x,w.y,w.z,a+X.h);if(col)c.col=col;c.hb=1;x('sn').push(c);X.C.push(c);return c};
 X.box=(sx,sy,sz,c,u,v,y,a=0,o)=>{const m=new N.Mesh(new N.BoxGeometry(sx,sy,sz),mt(c,o));m.position.copy(X.w(u,v,y));m.rotation.y=a+X.h;m.castShadow=m.receiveShadow=!0;h.G.scene.add(m);X.M.push(m);return m};
 X.cyl=(r,H,c,u,v,y,o={})=>{const m=new N.Mesh(new N.CylinderGeometry(r,o.r2??r,H,24),mt(c,o.m));m.position.copy(X.w(u,v,y));if(o.rx)m.rotation.set(o.rx,X.h,o.rz||0,'YXZ');if(o.ry)m.rotation.y=o.ry+X.h;m.castShadow=!0;h.G.scene.add(m);X.M.push(m);return m};
 X.kart=(u,v,a,c1,c2,L,num)=>{const G=new N.Group,b=(sx,sy,sz,c,px,py,pz,rx=0)=>{const m=new N.Mesh(new N.BoxGeometry(sx,sy,sz),mt(c,{roughness:.3}));m.position.set(px,py,pz);m.rotation.x=rx;m.castShadow=!0;G.add(m);return m},cy=(r,H,c,px,py,pz,rz=Math.PI/2,rx=0)=>{const m=new N.Mesh(new N.CylinderGeometry(r,r,H,22),mt(c));m.position.set(px,py,pz);m.rotation.set(rx,0,rz);m.castShadow=!0;G.add(m)};
  b(.62,.06,1.5,'#22262b',0,.12,0);for(const s of[-1,1]){b(.24,.22,.86,c1,s*.5,.22,.02);b(.05,.24,.7,c2,s*.625,.23,.02);cy(.14,.2,'#0e0f11',s*.55,.14,.72);cy(.15,.28,'#0e0f11',s*.55,.15,-.62);cy(.07,.21,'#b9bec4',s*.55,.14,.72);cy(.075,.29,'#b9bec4',s*.55,.15,-.62)}b(1.02,.2,.2,c1,0,.2,1.0);b(.34,.34,.5,c1,0,.34,.62,-.45);b(.3,.02,.3,'#ffffff',0,.52,.66,-.45);b(.46,.44,.08,'#1a1d21',0,.44,-.36,-.2);b(.46,.08,.42,'#1a1d21',0,.22,-.16);cy(.02,.5,'#777',0,.45,.33,0,.9);const T=new N.Mesh(new N.TorusGeometry(.14,.02,8,24),mt('#111'));T.position.set(0,.62,.18);T.rotation.x=-.7;G.add(T);b(.3,.28,.3,'#555b61',.34,.32,-.42);b(1.1,.1,.08,'#22262b',0,.24,-.86);
  const w=X.w(u,v);G.position.copy(w);G.scale.setScalar(1.18);G.rotation.y=a+X.h;h.G.scene.add(G);X.M.push(G);if(L){const q=X.ped(L,u-Math.sin(a)*.18,v-Math.cos(a)*.18,a,26,{});q.p.y=w.y-.42;q._y=q.p.y}return G};
 X.helm=(q,c)=>{q._hm=c};
 X.cam=async(u,v,y,tu,tv,ty,f,roll=0,n=22)=>{const a=X.w(u,v,y),b=X.w(tu,tv,ty);h.G.cine=(E,k)=>{S.p.copy(X.o);S.hide=1;k.position.copy(a);k.up.set(Math.sin(roll),Math.cos(roll),0);k.fov=f;k.updateProjectionMatrix();k.lookAt(b);for(const q of x('Wt'))if(!X.D.includes(q)&&X.clean&&Math.hypot(q.p.x-X.o.x,q.p.z-X.o.z)<30)q.p.y=-500;for(const q of X.D){q.h=q._s[0];q.pose=q._s[1];q.ph=q._s[2];q.am=q._s[3];q.fph=q._s[4];q.lean=q._s[5];q.v=0;q.D=5;if(q._y!==void 0)q.p.y=q._y}};await R(n);await shot()};
 const nf0=x('nf');x('nf=(function(o){return function(e,t,n,i,...r){if(e===S.look&&window.X&&window.X.on)return;return o(e,t,n,i,...r)}})(nf)');X.on=1}"""
R=open('/home/user/-/w/cmcp.js').read()
import re
P_={m[1]:m[2] for m in re.finditer(r'//@(\w+)\n(.*?)(?=//@|\Z)',R,re.S)}
with P() as p:
  start(p,1120,752,out=1);p.ev(PRE)
  for k,b in P_.items():
    if only and k not in only:continue
    r=p.ev("async()=>{const h=HW,x=h.x_,S=h.P,N=x('N');"+b+";return h.G.errN||0}");p.pg.screenshot(path=f'/home/user/-/cmc/{k}.png',timeout=120000);print(k,r,flush=True)
