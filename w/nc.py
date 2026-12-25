from base import *
with P() as p:
    start(p,1500,850); 
    p.ev("async()=>{const n=HW.x_('hwvN');for(let k=0;k<40;k++){let ok=1;for(const m of ['car_bel','car_orz','car_cun','car_alb','car_sbl','car_cu8'])ok&=!!n(m);if(ok)break;await sl(200)}}")
    print(p.ev(open('carshot.js').read(),[["car_sbl",.6,{"col":"#5c7a52"}],["car_bel",.6,{"col":"#2a6fd0"}],["car_alb",.6,{"col":"#e8701c"}],["car_cun",2.6,{"col":"#f1f1ee"}],["car_cu8",2.6,{"col":"#5d8a2c"}],["car_orz",2.6,{"col":"#c9b13a"}]]))
    p.shot('nc')
