from base import *
S="async()=>{await shot()}"
with P() as p:
    start(p)
    print(p.ev("""async()=>{const h=HW,x=h.x_,P=x('Pe')(),ee=x('ee'),o=[];h.S.flags.ammo=0;await R(30);
     for(const k of Object.keys(ee))if(ee[k].gun)P[k]=200;x('L0')('k2');await R(20);
     const c=document.querySelector('canvas');const ks=x('ks');
     for(const k of Object.keys(ee))if('cz75 mp5k aug gun'.split(' ').includes(k)){for(const q in P)if(ee[q]?.gun)P[q]=200;await R(2);x('L0')(k);await R(80);const a=P[k];ks.M0=1;await R(45);ks.M0=0;o.push(k+':'+(a-P[k])+' '+[x('S').rl,x('S').down,x('S').stag,h.G.mode,h.G.ui,x('xf')(k),h.G.wep])}
     return [o.join(' '),h.G.errN]}"""))
