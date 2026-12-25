from base import *
import sys
# 거리 보기: 이름 시각 비 [x z yaw 높이]
def view(p,out,mn,rain,yaw=0,off=(0,0),H=1.7,car=None,fov=60):
    r=p.ev("""async()=>{const h=HW,x=h.x_;h.S.min=%d;h.S.opt.q??=0;x('Se')&&0;const W=x('Se');W.next=[0,1,2,3,4][%f];W.t=600;W.cl=[.28,.62,.95,.95,.8][W.next];W.rain=%f==2?1:0;W.fog=%f==4?1:0;x('Jn').uWet.value=W.rain;const q=x('bi')(1010,1290);const e=x('xi')(q.x,q.z).e,f=x('fe');x('te')(e,e.len*.5+%f,e.hw+e.sw*.45+%f,f);h.G.noMe=1;h.P.hide=1;await go(f.x,f.z,f.y);h.G.cine=(a,k)=>{k.position.set(f.x,f.y+%f,f.z);k.up.set(0,1,0);k.fov=%f;k.updateProjectionMatrix();const Y=f.h+%f;h.P.p.set(f.x-Math.sin(Y)*6,f.y,f.z-Math.cos(Y)*6);k.lookAt(f.x+Math.sin(Y)*9,f.y+%f-.25,f.z+Math.cos(Y)*9)};await R(160);await shot();return [h.G.rain,h.G.R.info.render.calls,h.G.R.info.render.triangles,e.hw,e.sw,h.G.errN]}"""%(mn,rain,rain,rain,off[0],off[1],H,fov,yaw,H)); print(out,r); p.shot(out)
if __name__=='__main__':
  with P() as p:
    start(p,1280,720); p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
    for a in sys.argv[1:]:
        n,mn,rain,yaw,o1,o2=a.split(','); view(p,n,int(mn),float(rain),float(yaw),(float(o1),float(o2)))
