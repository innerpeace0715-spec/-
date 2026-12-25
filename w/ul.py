from base import *
with P() as p:
    start(p)
    for i,q in enumerate([2,3]):
        print(p.ev("""async()=>{const h=HW,x=h.x_;h.S.min=17*60+20;h.S.opt.q=%d;x('rt')('opt','q');h.x_('Bs');const c=h.G;await car('car_por');h.G.rain=0;await R(20);const t=performance.now();await shot();h.G.noR=false;await R(3);const a=performance.now()-t;h.G.noR=true;return [a|0,h.G.q,x('Qs'),x('Bs').shadow.mapSize.x,h.G.errN,h.G.R.info.render.calls]}"""%q)); p.shot('q%d'%i); p.ev("()=>foot()")
