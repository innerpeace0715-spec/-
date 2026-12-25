from t import *
import sys
for port in (8128,8127):
  with P() as p:
    p.dpr(960,540,1); p.load(f'http://127.0.0.1:{port}/index.html'); p.ev(open('boot2.js').read()) 
    print(port,p.ev("""async()=>{const h=HW,G=h.G;const R=async n=>{for(let i=0;i<n;i++){h.step(1/60,1/60);if(i%30==29)await new Promise(r=>setTimeout(r,0))}};G.noR=true;h.S.min=720;h.emit('tp',{x:906,z:1110});h.close&&h.close();G.inside=null;await R(700);const o=[];for(let k=0;k<3;k++){const a=performance.now();for(let i=0;i<200;i++)h.step(1/60,1/60);o.push(+((performance.now()-a)/200).toFixed(2))}G.noR=false;await R(3);const I=G.R.info.render;return [G.q,o,I.calls,I.triangles,h.P.p.toArray().map(v=>v|0),G.state,performance.memory.usedJSHeapSize/1e6|0]}"""))
