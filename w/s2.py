from base import *
import sys
JS="""async()=>{const h=HW,x=h.x_,G=h.G,S=h.P,HT=x('ht');x("Yo=async(e,t,n={})=>{(window.dl=window.dl||[]).push([e,t]);return n.ch?0:-1}");x("ls=async(ms)=>{}");x("Lt=(o)=>{window.lt=[o.title,o.sub];const b=o.items&&(typeof o.items==='function'?o.items():o.items).find(q=>q&&/계속|확인/.test(q.t));setTimeout(()=>b&&b.act&&b.act(),0)}");
h.S.flags.god=1;h.S.cheat=false;h.S.flags.s2_law=1;const I=%d;h.S.s2={i:I,ev:9,tr:1,end:%d,ch:%d};const Q=x('HWQ')[I];if(!G.car){await car('car_suv')}G.car.own=0;const out=[];let fin=0;window.dl=[];x("Fc=()=>1");const oe=Q.end;let ok=0;Q.end=()=>{ok=1;oe()};let fail=null;x('Mi')(Q).then(()=>fin=1);
const MV=async(t)=>{const y=(t.y??0);if(G.mode==='car'&&G.car){const c=G.car;const Y=x('fh')(t.x,t.z,Math.max(y,x('Ue')(t.x,t.z))+3,2);c.p.set(t.x+1,Y+c.sp.cg+.2,t.z+1);c.v.set(0,0,0);c.w.set(0,0,0);c.eng=100;c.body=Math.max(c.body,90)}else{const Y=x('fh')(t.x,t.z,(t.y??x('Ue')(t.x,t.z))+2,1);S.p.set(t.x+.7,Y+.05,t.z+.7);S.v.set(0,0,0)}};
let last='',st=0;
const T0=performance.now();for(let i=0;i<%d&&!fin&&performance.now()-T0<32e3;i++){S.hp=100;h.S.hp=100;
 const ob=HT.ob+'|'+(HT.task&&HT.task.n);if(ob!==last){last=ob;out.push(ob)}
 if(/임무 실패/.test((window.lt||[])[0]||'')){fail=window.lt;break}
 if(G.want>0&&/따돌리/.test(HT.ob||'')){x('bs')();}
 if(G.work){await sl(60);G.workWin&&G.workWin(1);await R(6);continue}
 const q=G.qact;if(q){out.push('E:'+q.label);q.f();await R(10);continue}
 if(G.mode==='jet'){const M=x('Zt').me;const mk=HT.marks.find(m=>m.ring);if(/이륙/.test(HT.ob||'')){M.p.y=Math.max(M.p.y,x('Ue')(M.p.x,M.p.z)+400);M.air=5;M.v.set(0,2,90);await R(5);continue}if(mk){M.p.set(mk.x,mk.y,mk.z);await R(4);continue}if(/착륙/.test(HT.ob||'')){window.need=1;const G_=x('En');const T=HT.task||HT.ils;out.push('land');x("go");M.p.y=x('Ue')(M.p.x,M.p.z)+M.m.h;const E=G_.map(a=>a).sort((a,b)=>Math.hypot(a.x-M.p.x,(a.z0+a.z1)/2-M.p.z)-Math.hypot(b.x-M.p.x,(b.z0+b.z1)/2-M.p.z))[0];const TT=/동부/.test(HT.ob)?G_[1]:/남동/.test(HT.ob)?G_[5]:E;M.p.set(TT.x,x('Ue')(TT.x,(TT.z0+TT.z1)/2)+M.m.h+.02,(TT.z0+TT.z1)/2);M.v.set(0,0,.5);M.q.setFromAxisAngle(new h.V3(0,1,0),0);M.thrS=0;M.thr=0;M.air=0;M.gear=1;M.gd=1;await R(30);continue}for(const w of x('gr'))if(w.foe)w.kill&&w.kill();await R(10);continue}
 if(G.track){const d=x('di');if(d.on&&!d.fin&&d.t>1){d.fin=d.t;d.cls=1;d.pen=0;d.place=1;d.order=[{c:null,d:9e9},...d.cars.map(c=>({c,d:0}))]}const pd=x('hwrPd');if(pd)pd.t=30;await R(20);continue}
 const E=h.Q.peds.filter(p=>p.hg&&!p.dead&&p.st!=='down');if(E.length&&/제압|지키|쓰러/.test(HT.ob||'')){for(const p of E){p.hp=0;p.post=null;p.st='down';p.tilt=0;p.v3=new h.V3(0,1,0);p.hurt=2;p.t=50}await R(12);continue}
 const T=HT.task;if(T){window.tn=window.tl===HT.ob+T.n?(window.tn||0)+1:0;window.tl=HT.ob+T.n;if(window.tn>4&&G.mode==='car')await foot();else if(window.tn>9&&G.mode!=='car')await car('car_suv');await MV(T);await R(10);continue}
 if(/세우세요|막으/.test(HT.ob||'')){const c=h.Q.cars[0];if(c){c.body=20}await R(12);continue}
 if(/미행/.test(HT.ob||'')){const c=h.Q.cars[h.Q.cars.length-1];c.done=1;await R(5);continue}
 if(/따돌리/.test(HT.ob||'')&&h.Q.cars.length){const g_=x('hwxUi')(G.car.p.x,G.car.p.z,600,900);await MV(g_);await R(200);continue}
 if(/타세요|달아나|벗어나|차로 빠/.test(HT.ob||'')){const c=h.Q.cars.find(c=>c.m==='car_trk')&&/트럭/.test(HT.ob)?h.Q.cars.find(c=>c.m==='car_trk'):(h.phys.find(c=>c.hxq&&/타세요/.test(HT.ob)&&/car_evs/.test(c.m)))||null;if(c){G.car=c;G.mode='car';await R(5)}else if(G.mode!=='car')await car('car_suv');if(/벗어/.test(HT.ob)){const g_=x('hwxUi')(G.car.p.x,G.car.p.z,300,500);await MV(g_)}await R(10);continue}
 if(/걸어 들어/.test(HT.ob||'')){const b=x('hwqTw')().b;if(G.mode==='car')await foot();const m=x('me')(b,0,b.d/2-3);S.p.set(m[0],b.y+.2,m[1]);await R(20);continue}
 if(/나가세요/.test(HT.ob||'')){if(G.inside)x('xs')(true);await R(10);continue}
 if(/멀리/.test(HT.ob||'')){if(G.mode==='car'){const g_=x('hwxUi')(G.car.p.x,G.car.p.z,300,500);await MV(g_)}else S.p.x+=30;await R(10);continue}
 const mk=HT.marks.filter(m=>m.p).sort((a,b)=>Math.hypot(a.x-S.p.x,a.z-S.p.z)-Math.hypot(b.x-S.p.x,b.z-S.p.z))[0];if(mk){if(G.mode==='car')await foot();const Y=x('fh')(mk.x,mk.z,(mk.p.y??S.p.y)+1.6,1);S.p.set(mk.x+.4,Y+.05,mk.z+.4);await R(8);continue}
 await R(8)}
return JSON.stringify([I,Q.t,ok?'OK':'미완',fail,out.slice(-14),HT.sub,G.mode,G.errN||0,window.dl.length,x('hwq')().i,window.lt&&window.lt[1]])}"""
with P() as p:
    for a in sys.argv[1:]:
        i,*r=a.split(':');e=int(r[0]) if r else 1;c=int(r[1]) if len(r)>1 else 0
        start(p,480,270); print(p.ev(JS%(int(i),e,c,900)),flush=True)
