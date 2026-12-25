from base import *
with P() as p:
  start(p,960,540)
  print('\n'.join(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G,M=x('M');M.six=0;M.flags.nocop=0;M.flags.god=0;(x('yo')()).god=0;M.cheat=0;await go(875,1125);G.want=6.05;M.six=1;let nx=0,ns=0;x('hxp').hg=0;const xh=x('hxpHg');h.x_('hxpHg=(i,e)=>{const r=(window.__xh||0)(i,e);window.__n=(window.__n||0)+1;window.__r=(window.__r||0)+(r?1:0);return r}');window.__xh=xh;const o=[JSON.stringify([M.cheat,M.flags,M.armor])];
   for(let k=0;k<4;k++){const L=x('dr')(k*9+3);const q=x('vs')(S.p.x+6+k,S.p.y,S.p.z+k*2,0,x('hxpSw')(L,{L,cop:1}));x('_i')(q)}x('hwxW').lk={x:S.p.x,z:S.p.z};
   for(let i=0;i<60*10;i++){h.step(1/60,1/60);if(i%30===29)await sl(0);if(i%60===59){const q=x('Wt').filter(q=>q.sw_)[0];o.push(JSON.stringify([q&&[q.D.toFixed(1),q.cd,q.nl,q.pose,q.stag,q.st],M.hp,M.armor,window.__n,window.__r,G.t,x('hxp').hg,G.dead,x('hwxW').st,x('Wt').filter(q=>q.sw_).length]))}}
   return o}""")))
