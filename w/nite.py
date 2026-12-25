from base import *
import sys
# 도로 위 차 흐름 보기
with P() as p:
    start(p,1280,720); p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
    for i,a in enumerate(sys.argv[1:]):
        c,mn,we,H=map(float,a.split(','))
        print(p.ev("""async()=>{const h=HW,x=h.x_;h.S.min=%d;const W=x('Se');W.next=%d;W.t=600;W.cl=[.28,.62,.95,.95,.8][W.next];W.rain=W.next==2?1:0;x('Jn').uWet.value=W.rain;const E=x('yi').filter(e=>e.c===%d&&e.len>220&&(%d===3||Math.hypot(e.P[0]-900,e.P[2]-1100)<900)).sort((a,b)=>b.len-a.len)[0];const f=x('fe');x('te')(E,E.len*.5,0,f);h.G.noMe=1;h.P.hide=1;await go(f.x,f.z,f.y);x('te')(E,E.len*.5,0,f);const q={x:f.x,y:f.y,z:f.z,h:f.h};h.G.cine=(e,k)=>{k.position.set(q.x,q.y+%f,q.z);k.up.set(0,1,0);k.fov=58;k.updateProjectionMatrix();k.lookAt(q.x+Math.sin(q.h)*30,q.y+1,q.z+Math.cos(q.h)*30);h.P.p.set(q.x,q.y+30,q.z)};await R(500);await shot();return [x('hwxHlM')&&x('hwxHlM').count,x('hwxTsM')&&x('hwxTsM').count,x('an').length,h.G.R.info.render.triangles,h.G.errN||0]}"""%(mn,we,c,c,H))); p.shot('n%d'%i)
