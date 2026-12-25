from base import *
with P() as p:
    start(p)
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G;x('yo')().god=1;const Q=[];for(let i=0;i<6;i++){const q=x('vs')(S.p.x+4+i*.3,S.p.y,S.p.z+i-3,0,{L:x('dr')(i*91+5),stay:!0,st:'idle',t:99,hp:90,bold:.6,brave:1});Q.push(q);x('_i')(q)}
    await R(240);const f=G.fightAI;const L=[];let n=0;G.fightAI=(e,t,k)=>{const r=f(e,t,k);if(n++<14)L.push([Q.indexOf(e),e.hz_,x('hxz').L.length,x('hxz').L.indexOf(e),!!e.sw,e.stag>0,Math.hypot(e.p.x-S.p.x,e.p.z-S.p.z).toFixed(2),r&&r.map(v=>+v.toFixed(1)),r&&[+(e.p.x).toFixed(1),+(e.p.z).toFixed(1)]].join(' '));return r};await R(3);G.fightAI=f;return L}"""))
