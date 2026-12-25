from base import *
# 휴대폰 가로·세로 화면
with P() as p:
  start(p,844,390)
  print(p.ev("""async()=>{const h=HW,x=h.x_,B=x('B');B.src='touch';B.touch=true;document.body.classList.add('touch');h.S.min=700;const c=new h.Car('car_kgt',h.P.p.x+6,h.P.p.y+.4,h.P.p.z,h.P.h,{m:'car_kgt',color:'#1c5aa0'});h.phys.push(c);x('sn').push(c);h.G.car=c;h.G.mode='car';c.on=!0;await R(60);await shot();return [document.body.className,h.G.errN]}"""));p.shot('mb0')
  print(p.ev("""async()=>{const h=HW,x=h.x_;h.G.car=null;h.G.mode='foot';await R(10);x('NE')();await R(6);await shot();return h.G.errN}"""));p.shot('mb1')
  p.dpr(390,844,1)
  print(p.ev("""async()=>{const h=HW,x=h.x_;x('qt')();window.dispatchEvent(new Event('resize'));await R(6);await shot();return h.G.errN}"""));p.shot('mb2')
  print(p.ev("""async()=>{const h=HW,x=h.x_;x('hwcWr')(1,'오늘옷장');await R(6);await shot();return h.G.errN}"""));p.shot('mb3')
