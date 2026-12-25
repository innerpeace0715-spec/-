from base import *
with P() as p:
    start(p)
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G;x('yo')().god=0;h.S.hp=100;const L=[];const Q=[];for(let i=0;i<6;i++){const q=x('vs')(S.p.x+4+i*.3,S.p.y,S.p.z+i-3,0,{L:x('dr')(i*91+5),stay:!0,st:'idle',t:99,hp:90,bold:.6,brave:1});Q.push(q);x('_i')(q)}
    let dg=0,min=9;for(let i=0;i<16;i++){x('ks').M0=1;await R(5);x('ks').M0=0;await R(20);for(const a of Q)for(const b of Q)if(a!==b&&!a.dead)min=Math.min(min,Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z));if(i%2===1)L.push([S.hp??h.S.hp|0,Q.map(q=>[q.st[0],Math.hypot(q.p.x-S.p.x,q.p.z-S.p.z).toFixed(1),(q.dgS?1:0)+''+(q.hz_?1:0)].join(' ')).join(' | ')])}return [L,min.toFixed(2),h.S.hp,G.errN||0]}"""))
