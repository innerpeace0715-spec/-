from base import *
import sys
K=[int(a) for a in sys.argv[1:]] or range(13)
with P() as p:
    start(p); p.ev(open('bot.js').read())
    m0=p.ev("()=>{const M=HW.x_('M');return JSON.stringify({m:M.money,w:M.weapons||M.guns,f:M.food,p:M.pos,c:(M.cars||[]).length,fl:M.flags})}")
    for k in K:
        r=p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G,k=%d;let lg=[],last='',stuck=0;x('Xt').on&&0;say.length=0;x('Mi')(x('hxtQ')(k===0?-1:k));await R(30);
        if(k===0){for(let i=0;i<60&&tt_()!=='공터 연습장';i++)await R(10);mi('걷기와 시점');await R(5)}
        const t0=performance.now();let done=0;for(let i=0;i<500&&performance.now()-t0<95000;i++){
          if(document.body.classList.contains('dlg')){await dlg();continue}
          if(!x('Xt').on){done='ended';break}
          if(tt_()==='공터 연습장'){done='ok';break}
          const T=tt_();if(T==='돈과 도시'||T==='휴대전화 둘러보기'||T==='하늘과 서킷'){const n=document.querySelectorAll('#mn [data-i]').length;lg.push(T+' '+n+'칸');mi('다 봤습니다');await R(5);continue}
          const ob=h.HUD.ob||'';if(ob!==last){lg.push(ob+(G.errN?' !err'+G.errN:''));last=ob;stuck=0}else stuck++;if(stuck>90){done='막힘: '+ob+' ['+h.HUD.sub+'] mode '+G.mode+' want '+G.want.toFixed(1)+' ui '+T;break}
          const tk=h.HUD.task;
          if(/뛰어 보세요/.test(ob)){kd('ShiftLeft',1);kd('KeyW',1);await R(150);kd('ShiftLeft',0);kd('KeyW',0)}
          else if(/뛰어오르/.test(ob))await tap('Space');
          else if(/시점을 바꾸/.test(ob))await tap('KeyV');
          else if(/샌드위치/.test(ob)){if(!T)await tap('KeyP');else if(T==='휴대전화')mi('가방');else if(!mi('샌드위치')){lg.push('메뉴 '+T);x('qt')()}await R(6)}
          else if(/휴대전화를 열/.test(ob)){if(!T)await tap('KeyP');await sl(500);x('qt')();await R(6)}
          else if(/지도를 열/.test(ob)){await tap('KeyM');await R(10);await sl(500);if(G.map)await tap('KeyM');await R(6)}
          else if(/지도를 닫/.test(ob))await tap('KeyM');
          else if(/타세요/.test(ob)&&/차/.test(ob)){const c=x('sn').filter(c=>c!==G.car).sort((a,b)=>a.p.distanceTo(S.p)-b.p.distanceTo(S.p))[0];const q=c.toW(1.6,0,.2,new h.V3());S.p.set(q.x,x('Ue')(q.x,q.z,q.y+2)+.05,q.z);await R(6);await tap('KeyF');await R(60)}
          else if(/내리세요/.test(ob)&&/F/.test(ob)){await tap('KeyF');await R(40)}
          else if(/45km/.test(ob)){kd('KeyW',1);await R(240);kd('KeyW',0)}
          else if(/멈추세요/.test(ob)){kd('KeyS',1);await R(6);while(G.car&&Math.abs(G.car.s)>.7&&i++<480)await R(6);kd('KeyS',0)}
          else if(/드리프트/.test(ob)){await put({x:-2125-60,z:7900+60,y:16});const c=G.car;c.q.setFromAxisAngle(new h.V3(0,1,0),Math.PI*.75);c.h=Math.PI*.75;kd('KeyW',1);await R(200);kd('KeyA',1);kd('Space',1);await R(150);kd('Space',0);await R(20);kd('KeyA',0);kd('KeyW',0)}
          else if(/급회전/.test(ob)){kd('KeyW',1);await R(80);kd('KeyD',1);kd('ShiftLeft',1);await R(50);kd('ShiftLeft',0);kd('KeyD',0);kd('KeyW',0)}
          else if(/부스터/.test(ob)){x('hwj').g=1;kd('KeyW',1);await R(20);kd('KeyQ',1);await R(20);kd('KeyQ',0);kd('KeyW',0)}
          else if(/초록불에/.test(ob)){const o=x('hxtO')();await put({x:o.x+40,z:o.z-68,y:o.y});const c=G.car;c.q.setFromAxisAngle(new h.V3(0,1,0),Math.PI/2);c.h=Math.PI/2;c.v.set(0,0,0);for(let j=0;j<900&&!(x('hxt').sig===2&&(G.t%%16)<10);j++)await R(3);kd('KeyW',1);await R(260);kd('KeyW',0)}
          else if(/총을 꺼내/.test(ob)){x('L0')('k2');await R(30)}
          else if(/겨누/.test(ob)){x('B').aim=1;window.dispatchEvent(new MouseEvent('mousedown',{button:2,bubbles:true}));document.querySelector('canvas').dispatchEvent(new MouseEvent('mousedown',{button:2,bubbles:true}));await R(20)}
          else if(/과녁/.test(ob)){const t=x('hxt').T.find(t=>!(t.dn>0));const c=G.cam.position;S.p.set(t.x,S.p.y,t.z+14);S.yaw=S.h=Math.PI;await R(15);const d=new h.V3(t.x-c.x,t.y-c.y,t.z-c.z);S.yaw+=Math.atan2(d.x,d.z)-Math.atan2(...(()=>{const u=new h.V3();G.cam.getWorldDirection(u);return[u.x,u.z]})());await R(8);{const u=new h.V3();G.cam.getWorldDirection(u);const e=new h.V3(t.x-G.cam.position.x,t.y-G.cam.position.y,t.z-G.cam.position.z).normalize();x('yt').y+=(Math.asin(u.y)-Math.asin(e.y))}await R(6);const cv=document.querySelector('canvas');cv.dispatchEvent(new MouseEvent('mousedown',{button:0,bubbles:true}));await R(16);cv.dispatchEvent(new MouseEvent('mouseup',{button:0,bubbles:true}));window.dispatchEvent(new MouseEvent('mouseup',{button:0,bubbles:true}));await R(10)}
          else if(/장전/.test(ob)){await tap('KeyR');await R(4)}
          else if(/때리고/.test(ob)){const q=x('Xt').peds.find(q=>q.hp<50&&!q.key)||x('Xt').peds.at(-1);S.p.set(q.p.x+.9,q.p.y+.05,q.p.z);S.h=S.yaw=-Math.PI/2;S.h=S.yaw=Math.atan2(q.p.x-S.p.x,q.p.z-S.p.z);x('ks').M0=1;await R(4);x('ks').M0=0;await R(24)}
          else if(/45m/.test(ob)){lg.push('별 '+G.want.toFixed(2));kd('ShiftLeft',1);kd('KeyW',1);S.yaw=0;await R(400);kd('KeyW',0);kd('ShiftLeft',0)}
          else if(/낙하산/.test(ob)){await R(90);await tap('KeyE');await tap('Space');lg.push('높이 '+S.p.y.toFixed(0)+' par '+S.par)}
          else if(/땅에/.test(ob))await R(300);
          else if(/말을 거세요/.test(ob)&&tk){await put(tk,1.4);await R(10);await tap('KeyE');await act(5)}
          else if(tk)await put(tk);
          else await R(20)}
        const sayN=say.length;return [k,done,'대사'+sayN,'err'+(G.errN||0),lg.join(' / ')].join(' | ')}"""%k)
        print(r,flush=True)
        if k==K[0]: p.ev("async()=>{await shot()}")
        e=p.ev("""async()=>{const x=HW.x_;x('qt')();await R(5);if(x('Xt').on&&tt_()!=='공터 연습장'){x('rt')('giveup');await R(20);mi('나중에 하기')}await R(10);await dlg();await R(5);return [x('hxt').on,!!x('Xt').on,HW.G.mode,HW.P.p.x|0,HW.P.p.z|0,tt_()]}""");print('  나옴',e,flush=True)
    m1=p.ev("()=>{const M=HW.x_('M');return JSON.stringify({m:M.money,w:M.weapons||M.guns,f:M.food,p:M.pos,c:(M.cars||[]).length,fl:M.flags})}");print(m0==m1,m0[:400],m1[:400])
