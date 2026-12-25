from base import *
import sys
with P() as p:
  start(p,960,540)
  p.ev("()=>{HW.x_('(()=>{const w=Ws;Ws=k=>{try{return w(k)}catch(e){throw Error(k+e.message)}}})()')}")
  for k in sys.argv[1].split(','):
    print(k,p.ev("""async(k)=>{const h=HW,x=h.x_;h.S.min=700;h.G.car=null;h.G.mode='foot';const q=x('hwfS()')[k];if(!q.b)return 'no b';const f=x('ds')(q.b);await go(f.x+Math.sin(q.b.h)*13,f.z+Math.cos(q.b.h)*13,f.y);h.P.h=h.P.yaw=q.b.h+Math.PI;h.P.pit=-.05;await R(70);await shot();return [q.b.t,q.b.w,q.b.d,q.b.H,h.G.errN]}""",k));p.shot('k_'+k+'0')
    print(p.ev("""async(k)=>{const h=HW,x=h.x_;const q=x('hwfS()')[k];x('oa')(q.b,0);await R(8);const I=h.G.inside;h.P.pit=.12;h.G.cine=(e,c)=>{const W=I.W;const[a,b]=x('me')(q.b,W[1]-1.2,W[3]-1.2);const[u,v]=x('me')(q.b,W[0]+3,W[2]+2);c.position.set(a,I.y+I.H-.5,b);c.up.set(0,1,0);c.fov=72;c.updateProjectionMatrix();c.lookAt(u,I.y+.6,v)};await R(40);await shot();h.G.cine=null;return [I.kind,I.W,I.spots.length,h.G.errN]}""",k));p.shot('k_'+k+'1');p.ev("async()=>{HW.x_('xs')(true);await R(5)}")
