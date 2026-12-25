from base import *
import sys
with P() as p:
  start(p,720,720)
  p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
  p.ev("""async()=>{const h=HW,x=h.x_;h.S.min=640;const W=x('Se');W.next=0;W.t=900;W.cl=.3;W.rain=0;const q=x('bi')(1000,1150);const e=x('xi')(q.x,q.z),f=x('fe');x('te')(e.e,e.e.len*.4,e.e.hw+1.6,f);await go(f.x,f.z,f.y);h.G.car=null;h.G.mode='foot';h.P.h=h.P.yaw=.9;window.cam=(a,d,y,ly,fov)=>{h.G.cine=(E,k)=>{const o=h.P.p;k.position.set(o.x+Math.sin(h.P.h+a)*d,o.y+y,o.z+Math.cos(h.P.h+a)*d);k.up.set(0,1,0);k.fov=fov;k.updateProjectionMatrix();k.lookAt(o.x,o.y+ly,o.z)}};window.x=x;}""")
  for i,(a,d,y,ly,fov) in enumerate([(.35,3.2,1.3,.92,36),(.3,.95,1.66,1.60,26),(3.5,3.2,1.5,.92,36)]):
    p.ev("async(v)=>{cam(...v);await R(40);await shot()}",[a,d,y,ly,fov]);p.shot(f'pc{i}')
  g=sys.argv[1] if len(sys.argv)>1 else 'ak'
  print(p.ev("""async()=>{const ee=x('ee');return Object.keys(ee).map(k=>k+':'+ee[k].n+(ee[k].gun?'*':'')).join(' ')}"""))
