from base import *
with P() as p:
  start(p,844,390)
  print(p.ev("""async()=>{const h=HW,x=h.x_,o=[],S=h.P,M=h.S;const nm=x('hwcNm');for(const n of ['김하늘','지우','박서준','Alex'])  {M.name=n;o.push(nm('한도윤으로 / 우리 도윤이. / 도윤이가 / 도윤아 / 한도윤은 / 도윤이는'))}M.name='';
  // 옛 옷
  M.outfit={top:3,shirt:'#22262c',pants:'#2c3646',shoe:'#e8e8e8',pat:0,skin:1,hair:'#17120f',fat:0,face:41,hd:2};M.clothes=[1,3,5];delete M.cl2;x('hc')();x('hwcWr')(0,'옷장');await R(2);o.push('cl2 '+JSON.stringify(M.cl2));o.push(document.querySelector('#mn').innerText.replace(/\\n/g,' ').slice(0,260));x('qt')();
  // 카지노 한도
  M.money=9e9;M.cheat=0;M.cs=null;let c=0;while(c<20&&x('hwfPay')(-1e7))c++;o.push('한도 '+c);M.cheat=1;
  // 와이드바디
  const c0=new h.Car('car_mus',S.p.x+9,S.p.y,S.p.z,0,{m:'car_mus',color:'#f00',kt:{}});const K=x('hwvKt')(c0.u,c0,()=>{});
  o.push('full before '+x('hwvFull')(c0.u));c0.u.kt={lip:2,skr:2,fen:2,dif:2,wng:3,hod:2,rof:2,sid:2};o.push('after '+x('hwvFull')(c0.u));
  // 겁먹은 실내 사람
  const b=x('hwfS')().casino.b;x('oa')(b);await R(5);const n=x('Wt').find(q=>q.inn);x('_i')(n);await R(3);x('vf')(n);await R(20);o.push('post '+n.st+JSON.stringify(n.post)+' err '+h.G.errN);x('xs')(true);await R(3);
  // 오두막
  const hu=x('is').find(b=>b.t==='hut');const [hx,hz]=x('me')(hu,0,5.9);await go(hx,hz,x('Ue')(hx,hz)+.1);S.h=hu.h+Math.PI;x('IJ')();const f=x('Hr').x;o.push('hut '+x('Cw').map(q=>q.t).join());if(f){f();for(let i=0;i<40&&!h.G.inside;i++){await R(3);await sl(60)}o.push('in '+!!h.G.inside+' '+(h.G.inside?.kind));x('xs')(true);await R(10);const l=x('Pn')(hu,S.p.x,S.p.z);o.push('out '+l.map(v=>v.toFixed(1)))}
  return [o.join('\\n'),h.G.errN]}"""))
  print(p.ev("""async()=>{const h=HW,x=h.x_,B=x('B');B.src='touch';B.touch=true;document.body.classList.add('touch');x('Sc')(x('hwfBJg')());await R(5);await shot();const r=document.querySelector('#wk').getBoundingClientRect();const k=[...document.querySelectorAll('#wk button')].map(b=>{const q=b.getBoundingClientRect();return b.textContent+':'+(q.top|0)+'-'+(q.bottom|0)});return [r.top,r.bottom,k]}"""));p.shot('fx1')
