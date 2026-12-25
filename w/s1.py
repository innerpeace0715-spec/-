from t import *
import json,sys
with P() as p:
    p.dpr(1280,720,1)
    p.load('http://127.0.0.1:8123/index.html'); print(p.ev(open('boot2.js').read())); p.ev(open('lib.js').read()); print(p.ev('()=>HW.G.errN'))
    print(p.ev("""async()=>{const h=HW;await foot();const n=h.W.nodes?.length;await go(700,900);h.S.flags.nocop=0;const c=await car('car_sed');await R(60);await shot();return [c.p.x,c.p.z,h.G.errN,h.S.flags.nocop,Object.keys(h.W).join(' ').slice(0,400)]}""")); p.shot('m1')
