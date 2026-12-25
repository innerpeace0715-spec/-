from base import *
import sys
m=sys.argv[1] if len(sys.argv)>1 else 'car_mus'
with P() as p:
  start(p,480,270)
  p.ev("()=>HW.x_('(()=>{const w=Ws;Ws=k=>{try{return w(k)}catch(e){throw Error(k+e.message)}}})()')");print(p.ev("""async(m)=>{const h=HW,x=h.x_;h.S.min=1290;const u=x('Nn').find(n=>n.shop==='tune');const A=x('ds')(u);const X=A.x+Math.sin(u.h)*9,Z=A.z+Math.cos(u.h)*9;await go(X,Z,A.y+.5);h.G.free=0;const o=h.S.cars[0];o.m=m;o.color='#c9a227';const c=new h.Car(m,X,A.y+.3,Z,u.h+2.6,o);c.own=o;c.u=o;h.phys.push(c);h.G.own=c;h.G.car=c;h.G.mode='car';window.C=c;await R(30);window.go1=x('hwgGo')(u,c);for(let i=0;i<75;i++)await R(1);h.G.noR=false;await R(3);h.G.noR=true;return [h.G.busy,!!x('hwgSh'),x('hwvD')[m]]}""",m));p.shot('g1')
  print(p.ev("""async()=>{const h=HW,x=h.x_;for(let i=0;i<60&&!x('hwg');i++){await R(4);await sl(60)}await sl(900);await R(80);await shot();return [h.G.ui,!!x('hwg'),x('hwvD'),h.G.errN]}"""));p.shot('g2')
  print(p.ev("""async()=>{const h=HW,x=h.x_,o=C.own;o.kt={lip:2,skr:2,fen:2,dif:2,wng:3,hod:2,rof:2,sid:2};o.color='#1c5aa0';C.col=o.color;x('hwgF')(C,'wng');x('hwgPop')(C);await R(70);await shot();return h.G.errN}"""));p.shot('g3')
  print(p.ev("""async()=>{const h=HW,x=h.x_;x('hwgF')(C,'whl');await R(110);await shot();return h.G.errN}"""));p.shot('g4')
  print(p.ev("""async()=>{const h=HW,x=h.x_;x('qt')();for(let i=0;i<40;i++){await R(3);await sl(50)}await shot();return [!!x('hwg'),h.G.busy,h.G.mode,C.p.toArray(),h.G.errN]}"""));p.shot('g5')
