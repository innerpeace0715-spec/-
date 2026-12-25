from base import *
import json,sys
L=json.load(open('/home/user/-/rd/layout1.json'))
# 나들목을 하늘에서, 그리고 갈라지는 곳을 운전 눈높이에서
def shots(p,J,tag):
  kb=next(i for i in L['nt'] if L['edges'][i][0]==J);
  a=L['edges'][kb][5];m=len(a)//6*3;cx,cy,cz=a[m:m+3]
  Na=[int(k) for k,v in L['icg'].items() if v==J and int(k) in L['icn']]
  n=L['nodes'][Na[0]]
  print(p.ev("""async([cx,cy,cz,nx,ny,nz,t])=>{const h=HW,x=h.x_;h.S.min=700;const W=x('Se');W.t=900;W.cl=.25;W.rain=0;await go(cx,cz+6,cy+1);const V=(ax,ay,az,bx,by,bz,f)=>async()=>{h.G.cine=(E,k)=>{k.position.set(ax,ay,az);k.up.set(0,1,0);k.fov=f;k.updateProjectionMatrix();k.lookAt(bx,by,bz)}};window._V=V;await V(cx+(cx-nx)*.2-300,cy+260,cz+300,cx,cy,cz,50)();await R(20);await shot();return h.G.errN||0}""",[cx,cy,cz,*n[:3],0]));p.shot(tag+'a')
  p.ev("""async([cx,cy,cz,nx,ny,nz])=>{const d=Math.hypot(cx-nx,cz-nz),ux=(cx-nx)/d,uz=(cz-nz)/d;await go(nx,nz,ny+1);await _V(nx-ux*60-uz*-8,ny+9,nz-uz*60+ux*-8,nx+ux*120,ny+1,nz+uz*120,58)();await R(20);await shot()}""",[cx,cy,cz,*n[:3]]);p.shot(tag+'b')
if __name__=='__main__':
  with P() as p:
    start(p,1000,560,out=1);p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
    for J,t in [(int(sys.argv[1]),'ic')]:shots(p,J,t)
