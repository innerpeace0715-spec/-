from base import *
with P() as p:
  start(p,960,540)
  print('\n'.join(p.ev("""async()=>{const x=HW.x_,o=[];for(const t of [...Object.keys(x('wC')),'a_rbn','a_clo','a_brd','a_bnr','a_phb','a_cct','a_bbs']){const t0=performance.now(),q=x('hxqSh')(t),d=performance.now()-t0;o.push(t+' '+(q?q.R.length+'개 far '+q.far.toFixed(1)+' h '+q.h.toFixed(1)+' '+d.toFixed(0)+'ms':'원'))}
   // 정류장 안에 서 보기
   let b=null;for(const [k,L] of x('Vg'))for(const f of L)if(f[0]==='busstop'&&Math.hypot(f[1]-875,f[2]-1125)<900){b=f;break}
   const ty=x('ty'),r=[];for(const [u,w] of [[0,.2],[0,.6],[0,-.3],[0,-.8],[2.2,0],[-2.2,0],[1.2,.3]]){const h=b[4],C=Math.cos(h),D=Math.sin(h),e={x:b[1]+u*C+w*D,y:b[3],z:b[2]-u*D+w*C},a={...e};ty(e,.25);r.push(`(${u},${w}) 밀림 ${Math.hypot(e.x-a.x,e.z-a.z).toFixed(2)}`)}o.push('정류장 '+r.join(' '));return o}""")))
