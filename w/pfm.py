from base import *
with P() as p:
    start(p,960,540)
    print(p.ev("""async()=>{const h=HW,x=h.x_,o={};h.S.min=720;for(const q of [0,1,2,3]){h.S.opt.q=q;x('eF')();await R(200);let a=performance.now();h.G.noR=true;for(let i=0;i<240;i++)h.step(1/60,1/60);const ms=(performance.now()-a)/240;await shot();const I=h.G.R.info;o[q]=[+ms.toFixed(2),I.render.calls,I.render.triangles,I.memory.textures,I.memory.geometries]}return [o,performance.memory&&performance.memory.usedJSHeapSize/1e6|0]}"""))
