from base import *
with P() as p:
  start(p,640,360)
  print(p.ev("""async()=>{const h=HW,x=h.x_,o=[],S=h.P;const H=x('is').filter(b=>b.t==='hut');for(const hu of [H[0],H[300],H[700]]){const [hx,hz]=x('me')(hu,0,5.9);await go(hx,hz,x('Ue')(hx,hz)+.1);S.h=hu.h+Math.PI;await R(5);const d=x('ds')(hu);x('IJ')();o.push([hu.i,'dist',Math.hypot(d.x-S.p.x,d.z-S.p.z).toFixed(2),'dy',(d.y-S.p.y).toFixed(2),x('Cw').map(q=>q.t).join(),h.G.ui,!!h.G.inside,x('Pn')(hu,S.p.x,S.p.z).map(v=>v.toFixed(1))].join(' '))}
  const f=x('Hr').x;if(f){f();for(let i=0;i<60&&!h.G.inside;i++){await R(12);await sl(50)}await R(5);o.push('in '+!!h.G.inside+' '+(h.G.inside?.kind));x('xs')(true);await R(10);const l=x('Pn')(H[700],S.p.x,S.p.z);o.push('out '+l.map(v=>v.toFixed(1)));S.h=H[700].h;}
  return [o.join('\\n'),h.G.errN]}"""))
