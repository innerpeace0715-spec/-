from base import *
import sys
# 모델 가까이 보기
def bld(p,t,name,k=1,dist=.95,ang=.6,H=6,ty=4,mn=9*60+30,fov=50):
    p.ev("""async()=>{const h=HW,x=h.x_;h.S.min=%d;const L=x('is').filter(b=>b.t==='%s').sort((a,b)=>Math.hypot(a.x-900,a.z-1100)-Math.hypot(b.x-900,b.z-1100)),b=L[Math.min(%d,L.length-1)];await go(b.x+Math.sin(b.h)*(b.d/2+9),b.z+Math.cos(b.h)*(b.d/2+9),b.y+1);h.G.noMe=1;const D=Math.max(b.w,b.d)*%f+5,a=b.h+%f;h.G.cine=(e,c)=>{c.position.set(b.x+Math.sin(a)*D,b.y+%f,b.z+Math.cos(a)*D);c.up.set(0,1,0);c.fov=%f;c.updateProjectionMatrix();c.lookAt(b.x,b.y+%f,b.z)};await R(40);await shot()}"""%(mn,t,k,dist,ang,H,fov,ty)); p.shot(name)
if __name__=='__main__':
  with P() as p:
    start(p,1280,720)
    p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>#hud,#mm,.hud{opacity:0!important}</style>')}")
    for i,t in enumerate(['shop3','of_mid','house','row2']): bld(p,t,'c%d'%i,1,.7,.45,5,4)
    p.ev("""async()=>{const h=HW,x=h.x_;const q=x('bi')(875,1125);await go(q.x,q.z,q.y);await car('car_sed');const c=h.G.car;h.G.cine=(e,k)=>{k.position.set(c.p.x+Math.sin(c.h+.7)*5.2,c.p.y+.7,c.p.z+Math.cos(c.h+.7)*5.2);k.up.set(0,1,0);k.fov=42;k.updateProjectionMatrix();k.lookAt(c.p.x,c.p.y,c.p.z)};await R(30);await shot()}"""); p.shot('c4')
    p.ev("""async()=>{const h=HW,x=h.x_;await foot();h.G.noMe=0;const q=x('bi')(875,1125);await go(q.x+6,q.z,q.y);const P=h.P;h.G.cine=(e,k)=>{k.position.set(P.p.x+Math.sin(P.h+.4)*1.3,P.p.y+1.62,P.p.z+Math.cos(P.h+.4)*1.3);k.up.set(0,1,0);k.fov=40;k.updateProjectionMatrix();k.lookAt(P.p.x,P.p.y+1.5,P.p.z)};await R(30);await shot()}"""); p.shot('c5')
