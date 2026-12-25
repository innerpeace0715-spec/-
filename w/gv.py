from base import *
import sys
# 총 들기·조준 시험: gv.py out 총 pose(fp|ads|hip|aim3|low|rl|walk) [부속 s=k,...]
out,gun,md=sys.argv[1:4];cf=dict(a.split('=') for a in sys.argv[4].split(',')) if len(sys.argv)>4 else {}
with P() as p:
  start(p,1280,720)
  print(p.ev("""async([gun,md,cf])=>{const h=HW,x=h.x_;h.S.min=660;const W=x('Se');W.next=0;W.t=900;W.cl=.3;W.rain=0;const ap=x('En')[0];await go(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1);h.G.mode='foot';h.G.free=0;const S=h.P,M=h.S,B=x('B');M.guns={[gun]:200,fist:1};x('Pe')()[gun]=200;(M.gcfg||={})[gun]={...cf};x('hwxChg')(gun);h.G.wep=gun;h.G.ui=null;const yt=x('yt');yt.mode=md==='fp'?2:0;S.yaw=S.h=0;S.pit=.02;
  const q=x('vs')(S.p.x+.6,S.p.y,S.p.z+14,3.1,{stay:!0,st:'idle',t:999});
  const orig=x('ri')();const keep=()=>{B.lt=(md==='ads'||md==='aim3')?1:0;B.b.lt=!!B.lt;};
  if(md==='aim3')M.opt.ads=0;
  h.G.cine=null;window.KK=setInterval(()=>{},999);const pm=x('ks');
  const NI0=1;for(let i=0;i<50;i++){B.lt=md==='ads'||md==='aim3'?1:0;B.b.lt=!!B.lt;pm.KeyC=(md==='ads'||md==='aim3');await R(1)}
  if(md==='rl'){S.rl=.9;S.rlD=2.2;S.rk=gun}
  if(md!=='ads'&&md!=='fp'){h.G.cine=(E,k)=>{const o=S.p;k.position.set(o.x-1.5,o.y+1.5,o.z+1.7);k.up.set(0,1,0);k.fov=42;k.updateProjectionMatrix();k.lookAt(o.x,o.y+1.15,o.z+.25)};S.fireT=md==='aim3'?9:0}
  await R(6);h.G.noR=false;await R(4);h.G.noR=true;return [x('ri')(),S.aim,S.zm,S.scope,S.pose,S.hide,h.G.errN]}""",[gun,md,cf]));p.shot(out)
