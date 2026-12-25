from base import *
# 거리 물건 상호작용: 종류별로 앞에 서서 안내가 뜨는지, 눌러서 오류가 없는지
with P() as p:
  start(p,640,360)
  print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,out=[];const U=x('hwtUse');h.G.free=0;h.G.mode='foot';const seen={};let cnt=0;
  const spots=[];for(const q of x('Nn').slice(0,60))spots.push([q.x,q.z]);const Dp=x('Dp');
  for(const [X,Z] of spots){Dp(X,Z,160,r=>{if(U[r.t]&&!seen[r.t]&&!r.down)seen[r.t]={t:r.t,x:r.x,y:r.y,z:r.z,h:r.h||0,o:r}});if(Object.keys(seen).length>=Object.keys(U).length-1)break}
  for(const k in seen){const q=seen[k];try{const L=U[k](q);S.p.set(q.x+Math.sin(q.h)*.9,q.y,q.z+Math.cos(q.h)*.9);S.h=q.h+Math.PI;x('Hr');x('(Hr={},Cw=[])');let got=null;x('hwtPr')((l,t,f)=>{got=(got||'')+t+';'});for(const a of L){a[1]();await R(1);x('qt')();S.hold=0;S.sitF=void 0}out.push(k+':'+got)}catch(e){out.push(k+' ERR '+e.message)}}
  return [out.join('\\n'),h.G.errN]}"""))
