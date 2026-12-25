from base import *
with P() as p:
  start(p,960,540)
  print(p.ev("""async()=>{const h=HW,x=h.x_;await go(875,1125);const T=[];for(let i=0;i<120;i++){const t=performance.now();h.step(1/60,1/60);T.push(performance.now()-t);if(i%20===19)await sl(0)}T.sort((a,b)=>a-b);return ['중앙 '+T[60].toFixed(2),'95% '+T[114].toFixed(2),x('Wt').length,x('an').length]}"""))
