from base import *
import sys
# bv.py 이름,종류,순번,시각,날씨,각도,거리,높이,시야 ...
with P() as p:
    start(p,1280,720); p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
    for a in sys.argv[1:]:
        n,t,i,mn,we,yaw,D,H,fov=a.split(',')
        r=p.ev("""async()=>{const h=HW,x=h.x_;h.S.min=%s;const W=x('Se');W.next=%s;W.t=600;W.cl=[.28,.62,.95,.95,.8][W.next];W.rain=W.next==2?1:0;W.fog=W.next==4?1:0;x('Jn').uWet.value=W.rain;const L=x('is').filter(b=>new RegExp('%s').test(b.t));const b=L[%s%%L.length];const w=%s,D=%s+Math.max(b.w,b.d)*.5,X=b.x+Math.sin(b.h+w)*D,Z=b.z+Math.cos(b.h+w)*D;h.G.noMe=1;h.P.hide=1;await go(X,Z,x('Ue')(X,Z,200));const Y=x('Ue')(X,Z,200);h.G.cine=(e,k)=>{k.position.set(X,Y+%s,Z);k.up.set(0,1,0);k.fov=%s;k.updateProjectionMatrix();k.lookAt(b.x,b.y+Math.min(b.H*.45,9),b.z)};await R(130);await shot();const c={};for(const [k,q] of Object.entries(x('Kn')))if(/^n_/.test(k)&&q.count)c[k]=q.count;return [b.t,L.length,h.G.R.info.render.calls,h.G.R.info.render.triangles,h.G.errN||0,JSON.stringify(c)]}"""%(mn,we,t,i,yaw,D,H,fov)); print(n,r); p.shot(n)
