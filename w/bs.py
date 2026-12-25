from base import *
import sys
S="async()=>{await shot()}"
D="window.btn=t=>{const b=[...document.querySelectorAll('#mn button,#mn [data-i]')].find(b=>b.textContent.includes(t));b&&b.click();return !!b};window.mn=()=>document.querySelector('#mn').innerText.slice(0,700)"
with P() as p:
    start(p); p.ev("()=>{"+D+"}")
    print(p.ev("""async()=>{const h=HW,x=h.x_;const c=await car('car_bus');window.b=c;await R(30);
      x('Mi')(x('hwxBJ')());await R(30);const o=[];
      for(let k=0;k<7&&h.Q.on;k++){for(let j=0;j<200&&!(h.HUD.marks&&h.HUD.marks[0]);j++)await R(5);const m=h.HUD.marks[0]||h.HUD.way;o.push(JSON.stringify(m).slice(0,90));if(!m)break;const q=x('xi')(m.x,m.z),f=x('fe');x('te')(q.e,q.s,0,f);
        await go(m.x,m.z,m.y);c.p.set(m.x,c.p.y,m.z);c.h=f.h;c.q.setFromAxisAngle(new h.V3(0,1,0),f.h);c.v.set(0,0,0);let sh=0;for(let i=0;i<1300;i++){c.v.multiplyScalar(.9);await R(1);if(k===1&&i===200){window._k=[c.bd,c.px.map(p=>p.st).join()];break}if(c.bo===0&&i>200&&c.bd<.1&&(!h.HUD.marks[0]||h.HUD.marks[0].x!==m.x))break}
        o.push([c.px.length,St().slice(0,3).join('|')].join(' '));if(k===1)break}
      return [o,window._k]}""")); 
    p.ev("()=>{const c=b;HW.G.cine=(a,m)=>{const q=c.toW(-7,1.2,6.5,new HW.V3);m.position.copy(q);m.up.set(0,1,0);m.fov=45;m.updateProjectionMatrix();const t=c.toW(-1,.3,2,new HW.V3);m.lookAt(t)}}"); p.ev(S); p.shot('b1')
    p.ev("async()=>{await R(150)}"); p.ev(S); p.shot('b2'); print(p.ev("()=>[b.px.map(p=>p.st).join(),St()]"))
    p.ev("async()=>{HW.G.cine=null;await R(200);HW.x_('B').hit.view=1;await R(10)}"); p.ev(S); p.shot('b3')
    print(p.ev("()=>HW.G.errN"))
