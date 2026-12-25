from base import *
S="async()=>{await shot()}"
D="window.btn=t=>{const b=[...document.querySelectorAll('#mn [data-i]')].find(b=>b.textContent.includes(t));b&&b.click();return !!b};window.mn=()=>document.querySelector('#mn').innerText.replace(/\\n+/g,' / ').slice(0,900);window.kd=(c,d)=>window.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}))"
with P() as p:
    start(p); p.ev("()=>{"+D+"}")
    print(p.ev("async()=>{const h=HW,x=h.x_;x('hwxF1Sh')();await R(40);const o=[mn()];return o}")); p.ev(S); p.shot('f1')
    print(p.ev("""async()=>{const h=HW,x=h.x_,o=[];const ch=async(a,b)=>{const r=btn(a);await R(3);const q=btn(b);await R(8);const n=[...document.querySelectorAll('#mn [data-i]')].length;x('on')();await R(3);o.push([a,r,q,n].join())};
      await ch('무늬','체커');await ch('앞날개','캐스케이드');o.push(btn('추가 부품'));await R(5);o.push(mn().slice(0,400));for(const b of [...document.querySelectorAll('#mn [data-i]')].keys()){const e=[...document.querySelectorAll('#mn [data-i]')][b];e&&e.click();await R(2)}x('on')();await R(3);
      btn('앞날개');await R(3);o.push(mn().slice(0,200));x('on')();await R(2);btn('세팅 묶음');await R(2);btn('도심');await R(4);o.push(JSON.stringify(x('hwxF1U')().f1).slice(0,500));o.push(h.G.errN||0);return o}""")); p.ev("async()=>{await R(20)}"); p.ev(S); p.shot('f2')
    print(p.ev("""async()=>{const h=HW,x=h.x_,o=[];x('on')();await R(5);
      const u=x('hwxF1U')();x('M').cars.push(u);x('M').cur=x('M').cars.length-1;const g8=x('hwxGts')()[1];o.push(x('hwxGts')().map(b=>[b.n,b.x|0,b.z|0].join()).join(' ; '));
      const q=g8;await go(q.x-Math.sin(q.h)*22,q.z-Math.cos(q.h)*22,q.y);const c=await car('car_f1');c.own=u;c.u=u;h.G.own=c;c.h=q.h;c.q.setFromAxisAngle(new h.V3(0,1,0),q.h);await R(30);return o}""")); p.ev(S); p.shot('f3')
    print(p.ev("""async()=>{const h=HW,x=h.x_,c=h.G.car,q=x('hwxGts')()[1];c.p.x=q.x-Math.sin(q.h)*8;c.p.z=q.z-Math.cos(q.h)*8;await R(20);const o=[x('Xt').on&&x('Xt').on.t,h.G.ui,document.querySelector('#pr')?.innerText];kd('KeyE',1);await R(3);kd('KeyE',0);for(let i=0;i<80&&!h.G.track;i++)await R(5);o.push(!!h.G.track,St().slice(0,4).join('|'));kd('KeyW',1);await R(300);kd('KeyW',0);o.push(c.s*3.6|0,JSON.stringify([h.G.want,h.G.errN]));return o}""")); p.ev(S); p.shot('f4')
    print(p.ev("""async()=>{const h=HW,x=h.x_,c=h.G.car;const o=[document.querySelector('#pr')?.innerText];x('hwxTrO')();for(let i=0;i<100&&h.G.track;i++)await R(5);await R(60);o.push(!!h.G.track,h.G.mode,h.G.car===c,c.p.x|0,c.p.y|0,c.p.z|0,St().slice(0,4).join('|'),h.G.errN||0);kd('KeyW',1);await R(150);kd('KeyW',0);o.push(c.s*3.6|0,x('fh')(c.p.x,c.p.z,c.p.y+1,1).toFixed(1),c.p.y.toFixed(1));return o}""")); p.ev(S); p.shot('f5')
