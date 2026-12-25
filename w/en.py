from base import *
import sys
with P() as p:
  start(p,960,540)
  r=p.ev("""async(ty)=>{const h=HW,x=h.x_,o=[];const T=ty?ty.split(','):[...new Set(x('is').map(b=>b.t))];for(const t of T){try{const b=x('is').find(b=>b.t===t&&!b.gone);if(!b){o.push(t+' none');continue}const f=x('ds')(b);await go(f.x,f.z,f.y);h.P.p.set(f.x,f.y+.05,f.z);let e0='';try{b.shop?x('oa')(b):x('hwxInto')(b)}catch(e){e0=e.message}await R(6);const J=h.G.inside;o.push([t,b.shop||'',!!J,J?.kind||J?.k||'',J?.W?.map(v=>v.toFixed(0)).join(',')||'',J?.spots?.length,J?.spots?.map(s=>s.n||s.t||s.k||s.l||'').slice(0,6).join('/'),e0].join(' | '));if(J)x('xs')(true);await R(3)}catch(e){o.push(t+' ERR '+e.message.slice(0,120))}}return o}""",sys.argv[1] if len(sys.argv)>1 else '')
  print('\n'.join(r))
