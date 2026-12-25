from base import *
import sys
lv=float(sys.argv[1]);mode=sys.argv[2]
with P() as p:
  start(p,960,540)
  print('\n'.join(p.ev("""async([lv,mode])=>{const h=HW,x=h.x_,S=h.P,G=h.G,M=x('M');M.six=0;M.flags.nocop=0;M.cheat=0;M.god=0;for(const k in M)if(M[k]&&M[k].god)M[k].god=0;M.ch&&(M.ch.god=0);await go(875,1125);M.hp=100;G.want=lv+.05;x('hwxW').lk={x:S.p.x,z:S.p.z};const o=[];let hp=100,hit=0,ov=0,dn=0;const t0=G.t;
   const v=mode==='walk'?1.7:mode==='run'?4.8:0;let hd=S.h;
   for(let i=0;i<60*30;i++){if(v&&!(S.down>0)){if(x('Un')(S.p.x+Math.sin(hd)*1.5,S.p.y+.9,S.p.z+Math.cos(hd)*1.5,.3))hd+=.6;S.h=hd;S.v.x=Math.sin(hd)*v;S.v.z=Math.cos(hd)*v}h.step(1/60,1/60);if(i%30===29)await sl(0);if(M.hp<hp-1){hit++}hp=M.hp;M.hp=Math.max(M.hp,60);if(S.down>0)dn++;
    const L=x('Wt').filter(q=>q.cop&&q.st!=='down');for(let a=0;a<L.length;a++)for(let b=a+1;b<L.length;b++)if(Math.hypot(L[a].p.x-L[b].p.x,L[a].p.z-L[b].p.z)<.45)ov++;
    if(i%240===239)o.push(`${(i/60)|0}s want ${G.want.toFixed(2)} ${x('hwxW').st} un ${x('hwxW').un.toFixed(1)} cars ${x('Bi').map(c=>c.p.distanceTo(S.p)|0)} cops ${L.map(q=>q.st[0]+(q.D||0).toFixed(1)+(q.sw_?'S':''))} hit ${hit} down ${dn} ov ${ov}`);if(G.busy){o.push('체포 '+(i/60).toFixed(1));break}}
   o.push('err '+(G.errN||0));return o}""",[lv,mode])))
