from base import *
W="()=>{const h=HW,W=h.W2;return {want:+h.G.want.toFixed(2),st:W.st,seen:W.seen,un:+W.un.toFixed(1),R:W.R|0,rec:+W.rec.toFixed(2),mt:W.mt,calls:W.calls.length,heat:W.heat&&[W.heat.lv,W.heat.t|0,W.heat.R],cps:W.cps.length,blk:W.blk.length,hel:!!W.hel,cops:h.x_('Bi').length,ped:h.x_('Wt').filter(p=>p.cop).length,V:W.V.length,err:h.G.errN,kn:Object.keys(W.kn).join(),pos:[h.G.car?h.G.car.p.x|0:h.P.p.x|0,h.G.car?h.G.car.p.z|0:h.P.p.z|0]}}"
with P() as p:
    start(p)
    p.ev("async()=>{const h=HW;h.S.flags.nocop=0;await R(300)}"); print(p.ev(W))
    p.ev("async()=>{const h=HW;h.P.p.y+=0;h.x_('Sn')(1.6,'폭행');await R(5)}"); print('crime',p.ev(W), p.ev("()=>document.querySelector('#ts').innerText")); p.ev("async()=>{await shot()}"); p.shot('p1')
    p.ev("async()=>{await R(420)}"); print('called',p.ev(W)); p.ev("async()=>{await shot()}"); p.shot('p2')
    p.ev("async()=>{await R(600)}"); print('10s',p.ev(W)); p.ev("async()=>{await shot()}"); p.shot('p3')
    p.ev("async()=>{HW.G.want=3.1;const c=await car('car_por');await R(400)}"); print('w3',p.ev(W)); p.ev("async()=>{await shot()}"); p.shot('p4')
    p.ev("async()=>{HW.G.want=5.1;await R(900)}"); print('w5',p.ev(W)); p.ev("async()=>{await shot()}"); p.shot('p5')
