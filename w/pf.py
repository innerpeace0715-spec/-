from t import *
import sys
# 성능 비교: pf.py 포트... (같은 자리, 같은 화질)
for port in sys.argv[1:]:
  with P() as p:
    p.dpr(960,540,1); p.load(f'http://127.0.0.1:{port}/index.html'); p.ev(open('boot2.js').read()); p.ev(open('lib.js').read())
    print(port,p.ev("""async()=>{const h=HW,G=h.G,o={};G.noR=true;h.S.min=720;h.x_('xs')(true);G.inside=null;for(const [n,X,Z] of [['도심',906,1110],['주택가',-1600,2600]]){h.emit('tp',{x:X,z:Z});await R(300);const t=[];for(let k=0;k<3;k++){const a=performance.now();for(let i=0;i<120;i++)h.step(1/60,1/60);t.push(+((performance.now()-a)/120).toFixed(2));await sl(0)}for(const q of [1,2]){h.S.opt.q=q;h.x_('eF')();await R(20);G.noR=false;await R(4);const I=G.R.info.render;G.noR=true;o[n+q]=[t.join('/'),I.calls,I.triangles]}}return JSON.stringify(o)+' heap '+(performance.memory.usedJSHeapSize/1e6|0)}"""))
