from base import *
# 새 차 5종: 가속, 코너, 문, 사고팔기
with P() as p:
  start(p,480,270)
  print(p.ev("""async()=>{const h=HW,x=h.x_,o=[],B=x('B');const ap=x('En')[0];await go(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1);for(const m of ['car_vlt','car_kgt','car_ksx','car_nc4','car_kr7','car_trk','car_bug','car_mon']){const u=x('ic')(m,{});const c=new h.Car(m,h.P.p.x+4,ap.h+.8,h.P.p.z,0,u);c.own=c.u=u;h.phys.push(c);h.G.own=c;h.G.car=c;h.G.mode='car';await R(20);c.on=!0;const z0=c.p.z;x('ks').KeyW=!0;await R(300);const v=c.s*3.6;x('ks').KeyD=!0;await R(40);const h1=c.h;x('ks').KeyD=!1;x('ks').KeyW=!1;const nan=[...c.p.toArray(),c.h,...c.wl.map(w=>w.an)].some(v=>!isFinite(v));o.push(m+' 5초 '+v.toFixed(0)+'km/h 회전 '+h1.toFixed(2)+' NaN '+nan+' 기어수 '+c.sp.gears.length);h.G.car=null;h.G.mode='foot';h.phys.splice(h.phys.indexOf(c),1)}return [o.join('\\n'),h.G.errN]}"""))
