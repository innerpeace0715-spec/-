from t import *
import time
with P() as p:
    p.load(); print(p.ev(open('boot.js').read()))
    print(p.ev('''()=>{const h=HW;h.emit('tp',{x:1200,z:1200});h.close();const r=[];for(let i=0;i<30;i++){h.step(1/60,1/60)};const A=h.W.airs&&h.W.airs[0];return [h.G.mode,!!h.G.inside,h.P.p.toArray(),h.G.errN,h.G.ui,A&&JSON.stringify(A)]}'''))
    t=time.time(); p.ev('()=>{HW.G.noR=false;HW.step(1/60,1/60);HW.G.noR=true}'); print(time.time()-t)
    p.shot('c')
