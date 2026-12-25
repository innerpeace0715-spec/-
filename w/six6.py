from base import *
with P() as p:
  start(p,960,540)
  print('\n'.join(map(str,p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G,M=x('M'),o=[];M.six=0;M.flags.nocop=0;x('yo')().god=1;await go(875,1125);const sn=x('Sn'),W=x('hwxW');
   let n=0,t0=G.t,at={};x('hwxVs');const eye0=x('hwxEye');x('hwxEye=()=>({})');
   for(let i=0;i<60*170;i++){if(i%60===0){/* 1초마다 총격, 4초마다 살인 */sn(1,'총격'+(i%600));if(i%240===0)sn(1.4,'살인'+i)}x('hwn');const w=Math.floor(G.want);if(!(w in at)){at[w]=((G.t-t0)|0)}if(w>=6)break;G.t+=1/60;x('hxpTick')(1/60,S.p.x,S.p.y,S.p.z)}
   o.push('별마다 걸린 시간(초) '+JSON.stringify(at));o.push(JSON.stringify(x('hxp')));
   for(let i=0;i<5;i++)h.step(1/60,1/60);x('bs')();o.push('돈으로 지우기 뒤 별 '+G.want.toFixed(2));G.want=2;for(let i=0;i<3;i++)h.step(1/60,1/60);o.push('강제로 낮춘 뒤 '+G.want.toFixed(2)+' six '+M.six);x('bs')(6);o.push('끝 '+G.want+' '+M.six);return o}"""))))
