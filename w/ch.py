from base import *
import sys
# 캐릭터 만들기·옷장·색상판·이름 시험
with P() as p:
  p.pg.set_viewport_size({'width':960,'height':540})
  start(p,960,540)
  print(p.ev("""async()=>{const h=HW,x=h.x_;x('hwcWr')(1,'오늘옷장');await R(5);await shot();return [document.querySelector('#menu,.menu')?.innerText?.slice(0,600),h.G.errN]}"""));p.shot('c1')
  print(p.ev("""async()=>{const it=[...document.querySelectorAll('*')].filter(e=>e.children.length<4&&/^윗옷 색/.test(e.textContent)).pop();(it.closest('button,li,[data-i]')||it).click();await R(5);await shot();return HW.G.errN}"""));p.shot('c2')
  print(p.ev("""async()=>{const c=document.querySelector('canvas[width="300"]');const r=c.getBoundingClientRect();for(const [t,u,v] of [['pointerdown',.85,.15],['pointerup',.85,.15]])c.dispatchEvent(new PointerEvent(t,{clientX:r.left+r.width*u,clientY:r.top+r.height*v,pointerId:1,bubbles:true}));await R(3);await shot();return [HW.x_('M').outfit.shirt,HW.G.errN]}"""));p.shot('c3')
