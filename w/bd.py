from base import *
with P() as p:
  start(p,960,540)
  print(p.ev("""async()=>{const h=HW,x=h.x_,o=[],S=h.P,M=h.S;M.adR={};M.cheat=0;const A=x('An');
  // 게시판: 실제로 가서 다 뗄 때까지
  let q=null;for(const e of x('yi')){if(!e.sw||e.sw<2)continue;for(const z of x('hwaSt')(e))if(z.k==='a_brd'){q=z;break}if(q)break}
  await go(q.x+Math.sin(q.h)*1.1,q.z+Math.cos(q.h)*1.1,q.y);S.h=q.h+Math.PI;await R(5);const m0=M.adN||0;let n=0;for(let i=0;i<12;i++){h.G.noR=false;await R(1);h.G.noR=true;x('IJ')();const t=x('Cw').map(c=>c.t).join();if(i===0||i>8)o.push(t);if(!/장\\)/.test(t))break;x('Hr').x();await R(1);const b=[...document.querySelectorAll('#mn [data-i]')].find(b=>/떼어서/.test(b.textContent));b.click();await R(3);n++}
  o.push('뗀 장수 '+n+' '+((M.adN||0)-m0));return [o.join('\\n'),h.G.errN]}"""))
