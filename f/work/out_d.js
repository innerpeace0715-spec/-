/* ===== 도로교통법 =====
 제한속도: 도로교통법 시행규칙 19조. 범칙금: 시행령 별표 8·10. 벌점: 시행규칙 별표 28 */
var hwxLB=[60,50,30,100,50,60],hwxRdy=0,
hwxL={e:null,d:0,A:1e9,cd:{},ov:0,wr:0,sw:0,rt:null,stop:null,cam:0,sl:99,roll:0},
hwxVT={sig:["신호·지시 위반",6e4,15,12e4,30],rtn:["우회전 전 일시정지 위반",6e4,15,12e4,30],cen:["중앙선 침범",6e4,30],wal:["보도 침범(통행구분 위반)",6e4,10],ped:["횡단보도 보행자 횡단방해",6e4,10,12e4,20]},
hwxLic0=()=>M.lic||={p:0,log:[],su:0,rv:0,ed:-999,n:0},
hwxLaw=()=>M.opt.law!==0&&M.opt.law!==!1&&!hwxL.off,
hwxSzT=()=>M.min>=480&&M.min<1200;
function hwxRoads(){hwxRdy=1;let S0=is.filter(z=>z.t==="school");for(let z of yi){let L=hwxLB[z.c]??50;if(z.c!==3&&z.c!==4)for(let s of S0){let R=z.c===0?130:230,hit=0;for(let k=0;k<z.n&&!hit;k++){let X=z.P[k*3]-s.x,Z=z.P[k*3+2]-s.z;X*X+Z*Z<R*R&&(hit=1)}if(hit){z.sz=1;L=30;break}}z.lm=L;z.v=L/3.6}
for(let n of pn)if(n.sig){let h=(Math.imul(n.i+17,2654435761)>>>0)%100;n.cam=h<26||mn[n.i].some(q=>q.e.sz)?1:0}}
/* 빗길은 20% 줄여서 달려야 한다 (시행규칙 19조 2항) */
var hwxLim=z=>g.rain>.35?Math.round(z.lm*.8):z.lm;
function hwxSpdT(o,sz){let t=o<=20?["속도위반(20km/h 이하)",3e4,0,6e4,15]:o<=40?["속도위반(20–40km/h)",6e4,15,9e4,30]:o<=60?["속도위반(40–60km/h)",9e4,30,12e4,60]:o<=80?["속도위반(60–80km/h)",12e4,60,15e4,120]:o<=100?["초과속운전(80–100km/h)",3e5,80,3e5,120]:["초과속운전(100km/h 넘음)",1e6,100,1e6,120];return t}
/* 위반 처리: 무인카메라는 과태료(벌점 없음), 경찰관 단속은 범칙금+벌점 */
function hwxVio(k,o={}){let z=hwxL.e,sc=z?.sz&&hwxSzT(),t=k==="spd"?hwxSpdT(o.over):hwxVT[k];if((hwxL.cd[k]||-99)>g.t)return;hwxL.cd[k]=g.t+(k==="spd"?14:9);let f=sc&&t[3]?t[3]:t[1],p=sc&&t[4]?t[4]:t[2],n=t[0]+(sc?" · 어린이보호구역":"");Ke("viol");
if(o.cam){let a=k==="spd"&&o.over>60?(sc?16e4:13e4):f+1e4;M.bills.push({c:"fine",n:`과태료 ${t[0]}`,a,d:M.day,due:M.day+10,late:0});V("beep");g.camF=g.t+.18;ot(`무인 단속: ${n}${o.v?` ${Math.round(o.v)}km/h (제한 ${o.lim})`:""}. 과태료 ${lt(a)} 고지서가 왔습니다.`,1);return}
let main=Xt.on&&!Xt.on.job;
if(!main&&!hwxL.stop&&!g.grab&&Math.random()<(o.ch??.4)){hwxPull({k,n,f,p,...o});return}
k!=="spd"&&ot(`${n}. 이번에는 단속에 걸리지 않았습니다.`,1)}
function hwxCop(X,Y,Z,H){let f=new oo("car_sed",X,Y,Z,H);f.pol=1;f.siren=1;f.col="#f1f1ee";f.u.wrap=10;f.u.wcol="#173a78";f.u.eng=3;f.u.tire=1;f.sp=Object.assign({},f.sp,{hp:380,mu:1.12});Bi.push(f);sn.push(f);return f}
function hwxPull(v){let c=g.car;if(!c)return;let P=c.p,o=null;for(let i=0;i<14&&!o;i++){let r=Wi(P.x,P.z,45,110),B=(r.x-P.x)*Math.sin(c.h)+(r.z-P.z)*Math.cos(c.h);(B<10||i>9)&&Math.abs(r.y-P.y)<12&&(o=r)}if(!o)return;let f=hwxCop(o.x,o.y,o.z,Math.atan2(P.x-o.x,P.z-o.z));f.hwp=1;hwxL.stop={c:f,v,t:0,ok:0};V("warn");Ee("경찰이 정차를 요구합니다",`${v.n}. 길가에 세우세요`)}
function hwxStop(e,c){let s=hwxL.stop;if(!s)return;let f=s.c,D=f.p.distanceTo(c?c.p:S.p);
if(!Bi.includes(f)){hwxL.stop=null;return}
if(g.want>=1||g.inside){f.hwp=0;hwxL.stop=null;return}
s.t+=e;let v=c?Math.abs(c.s):0;v>5?(s.mv=(s.mv||0)+e,s.id=0):s.id=(s.id||0)+e;
/* 세웠는데 순찰차가 못 오면 가까이 옮긴다 */
if(c&&s.id>7&&D>22){let p=c.toW(0,0,-c.sp.M.L/2-5.5,tt());f.p.set(p.x,fh(p.x,p.z,c.p.y+1.5,1)+f.sp.cg+.05,p.z);f.v.set(0,0,0);f.w.set(0,0,0);f.q.copy(c.q);f.h=c.h;s.id=3}

s.ok=D<24&&v<1.2?s.ok+e:0;
if(s.ok>1.1&&!g.ui){hwxL.stop=null;hwxTk(s);return}
if(D>220||(s.mv||0)>26&&v>5||!c&&s.t>14&&D>14){f.hwp=0;hwxL.stop=null;Sn(1.25,"정차 명령 불응",{force:1})}}
var hwxBAC=()=>g.drunk?.02+.022*g.drunk:0;
function hwxTk(s){let v=s.v,L=hwxLic0(),c=s.c,ls$=[[v.n,v.f,v.p]],B=hwxBAC();
if(v.k==="spd")ls$[0][0]+=` ${Math.round(v.v)}km/h (제한 ${v.lim})`;
if(B>=.08)ls$.push([`음주운전 혈중알코올 ${B.toFixed(3)}%`,1e7,-1]);else if(B>=.03)ls$.push([`음주운전 혈중알코올 ${B.toFixed(3)}%`,5e6,100]);
if(L.su||L.rv)ls$.push(["무면허 운전",3e6,0]);
let sum=ls$.reduce((a,r)=>a+r[1],0),done=(pay)=>{qt();c.hwp=0;c.leave=1;for(let r of ls$)hwxPt(r[2],r[0]);pay||M.bills.push({c:"fine",n:"교통 범칙금",a:sum,d:M.day,due:M.day+10,late:0})};
Lt({title:"교통 단속",sub:"면허증을 보여 주세요",lock:1,noBack:1,items:[
{t:"그 자리에서 내기",r:lt(sum),act:()=>{Ae(sum,"fine","교통 범칙금")&&done(1)}},
{t:"고지서로 받기",d:"열흘 안에 냅니다",act:()=>done(0)},
{t:"그대로 달아나기",d:"수배됩니다",act:()=>{qt();c.hwp=0;Sn(1.25,"단속 중 도주",{force:1})}}],
pane:()=>`<h3>단속 내용</h3>${ho(ls$.map(r=>[r[0],`${lt(r[1])}${r[2]>0?` · 벌점 ${r[2]}`:r[2]<0?" · 면허 취소":""}`]))}<p>지금 벌점 ${L.p}점. 40점이면 면허가 정지됩니다.</p>`})}
/* 벌점: 40점 이상이면 1점당 1일 정지, 누산 1년 121·2년 201·3년 271점이면 취소. 게임의 한 달은 7일이라 같은 비율로 줄인다 */
var hwxSum=y=>hwxLic0().log.reduce((a,r)=>a+(M.day-r[0]<84*y?r[1]:0),0);
function hwxPt(p,n){let L=hwxLic0();L.n=M.day;if(p<0){L.log.unshift([M.day,0,n]);L.rv||(L.rv=1,L.su=0,Ee("운전면허 취소","면허 시험을 다시 봐야 합니다"));return}L.log.unshift([M.day,p,n]);L.log.length>80&&(L.log.length=80);if(!p||L.rv)return;L.p+=p;
if(hwxSum(1)>=121||hwxSum(2)>=201||hwxSum(3)>=271){L.rv=1;L.su=0;L.p=0;Ee("운전면허 취소",`누산 벌점 ${hwxSum(1)}점`);V("lose");return}
if(L.p>=40){let d=Math.max(1,Math.ceil(L.p*7/30));L.su=Math.max(L.su,M.day)+d;Ee("운전면허 정지",`벌점 ${L.p}점 → ${L.p}일 (게임 시간 ${d}일)`);L.p=0;V("lose")}else ot(`벌점 ${p}점을 받았습니다. 지금 ${L.p}점입니다.`,1)}
zt("day",()=>{let L=M.lic;if(!L)return;if(L.su&&M.day>=L.su){L.su=0;ot("면허 정지 기간이 끝났습니다.")}if(L.p&&M.day-L.n>84){L.p=0;ot("1년 동안 위반이 없어 벌점이 사라졌습니다.")}});
/* 정지선을 넘는 순간: 카메라 과속, 빨간불 */
function hwxCrs(c,z,d,N,al,v){if(!(al>.7)||!N.sig||v<1.5)return;let i=mn[N.i].findIndex(q=>q.e===z&&q.d===-d),lim=hwxLim(z),kv=v*3.6;if(kv>lim+10&&N.cam)hwxVio("spd",{cam:1,over:kv-lim,v:kv,lim});if(S8(N,Math.max(i,0))===2)hwxL.rt={t:0,h:c.h,st:g.t-(hwxL.stT??-99)<7,cam:N.cam,N,i:Math.max(i,0)}}
/* 주행 감시 */
function hwxRoad(e,c){hwxRdy||yi.length&&hwxRoads();if(!hwxRdy)return;let H=hwxL;hwxStop(e,c);
let P=c.p,ok=Fi(P.x,P.z,P.y+1.2)>-1e8&&ve.e,v=Math.abs(c.s),nd=ve.node;
if(H.rt){let r=H.rt;/* 정지선을 조금 넘어서 멈춘 것도 멈춘 것으로 본다 */r.w=(r.w||0)+e;v<.6&&r.w<1.6&&(r.st=1);r.t+=v>1?e:0;if(r.st&&S8(r.N,r.i)===0||r.w>45)H.rt=null;let dh=ke(c.h-r.h);if(H.rt&&(r.t>4.5||Math.abs(dh)>.95)){H.rt=null;if(hwxLaw()&&g.want<1&&!c.siren){let R=dh<-.95;R&&r.st||hwxVio(R?"rtn":"sig",{cam:r.cam&&!R,ch:.45})}}}
if(!ok){nd&&v<.6&&H.A<8&&(H.stT=g.t);if(nd&&H.e&&H.A>-1&&H.A<14&&nd===pn[H.d>0?H.e.b:H.e.a]&&hwxLaw()&&g.want<1&&!c.siren)hwxCrs(c,H.e,H.d,nd,Math.cos(c.h-(H.w||0))*H.d,v);H.A=1e9;H.wr=H.sw=0;if(!nd)H.e=null;H.cam=0;return}
let z=ve.e,la=ve.la||0,o=ve.o,w=te(z,o,0,fe).h,d=Math.cos(c.h-w)>0?1:-1,al=Math.cos(c.h-w)*d;
H.w=w;if(z!==H.e||d!==H.d){H.e=z;H.d=d;H.A=1e9;H.mid=null}
let N=pn[d>0?z.b:z.a],A=(d>0?z.len-o-z.t1:o-z.t0)-c.sp.M.L/2,law=hwxLaw()&&g.want<1&&!c.siren&&c.eng>0,lim=hwxLim(z),kv=v*3.6;
H.cam=0;if(N.sig&&N.cam&&A>0&&A<320)H.cam=A;let md=z.c===3&&z.len>700?(d>0?z.len/2-o:o-z.len/2):-1;md>0&&md<500&&(H.cam=md);
A<14&&A>-3&&v<.6&&(H.stT=g.t);
if(law){
/* 교차로 정지선 */
if(H.A>-1&&H.A<40&&A<=-1)hwxCrs(c,z,d,N,al,v);
if(H.mid>0&&md<=0&&H.mid<60&&kv>lim+10)hwxVio("spd",{cam:1,over:kv-lim,v:kv,lim});
/* 과속 */
if(kv>lim+20){H.ov+=e;if(H.ov>4){H.ov=-6;hwxVio("spd",{over:kv-lim,v:kv,lim,ch:.3})}}else H.ov=Math.max(H.ov<0?H.ov+e:0,H.ov-e);
/* 중앙선·역주행: 우측통행 */
if(z.c!==2&&z.c!==4&&!z.one&&v>4&&al>.6&&la*d>1&&A>6&&A<z.len-z.t0-z.t1-14){H.wr+=e;if(H.wr>1.1){H.wr=-5;hwxVio("cen",{ch:.4})}}else H.wr=H.wr<0?Math.min(0,H.wr+e):0;
/* 보도 */
if(ve.k===2&&z.sw&&v>3){H.sw+=e;if(H.sw>1.6){H.sw=-6;hwxVio("wal",{ch:.35})}}else H.sw=H.sw<0?Math.min(0,H.sw+e):0;
/* 보행자 */
if(v>4)for(let p of Wt)if(p.D<13&&p.st==="walk"&&!p.stay&&!p.inn){let X=p.p.x-P.x,Z=p.p.z-P.z,f=X*Math.sin(c.h)+Z*Math.cos(c.h),g$=Math.abs(X*Math.cos(c.h)-Z*Math.sin(c.h));if(f>c.sp.M.L/2&&f<c.sp.M.L/2+3+v*.25&&g$<1.7){let k=Fi(p.p.x,p.p.z,p.p.y+1)>-1e8?ve.k:0;if(k===1&&(A<26||nd)){hwxVio("ped",{ch:.35});break}}}}
H.A=A;H.mid=md;
if((M.lic?.su||M.lic?.rv)&&v>3&&!(H.lw>g.t)){H.lw=g.t+90;ot(M.lic.rv?"면허가 취소된 상태입니다. 단속되면 무면허 운전입니다.":"면허 정지 중입니다. 단속되면 무면허 운전입니다.",1)}}
var hwxDui=()=>{if(!hwxLaw()||hwxL.stop||hwxBAC()<.03)return;hwxPull({k:"dui",n:"비틀거리는 운전",f:0,p:0})};
/* 계기판 표지 */
function hwxSign(c){if(!hwxRdy||g.track||!hwxLaw())return"";let z=hwxL.e;if(!z)return"";let l=hwxLim(z),v=Math.abs(c.s)*3.6,H=hwxL;return`<div class="lm${v>l+3?" ov":""}"><b>${l}</b><span>${z.sz?"어린이보호구역":g.rain>.35?"빗길 20% 감속":["간선도로","일반도로","생활도로","고속도로","연결로","지방도로"][z.c]||""}${H.cam?`<br><u>단속 카메라 ${Math.round(H.cam/10)*10}m</u>`:""}${H.stop?"<br><u>경찰 정차 요구</u>":""}</span></div>`}
/* 면허 메뉴 */
var hwxQZ=[["어린이보호구역에서 정해진 속도는 보통 얼마입니까?",["30km/h","50km/h","60km/h"]],["빨간불에서 우회전하려면 어떻게 해야 합니까?",["정지선 앞에 완전히 멈춘 뒤 돈다","천천히 돌면 멈추지 않아도 된다","경적을 울리고 돈다"]],["벌점이 몇 점이면 면허가 정지됩니까?",["40점","100점","121점"]],["비가 와서 노면이 젖었을 때 속도는?",["제한속도에서 20% 줄인다","그대로 달린다","절반으로 줄인다"]],["1년 누산 벌점이 몇 점이면 면허가 취소됩니까?",["121점","40점","271점"]],["중앙선을 넘어 달리다 단속되면 벌점은?",["30점","10점","0점"]],["혈중알코올농도 몇 %부터 음주운전입니까?",["0.03%","0.08%","0.10%"]],["무인카메라 과태료에는 벌점이 붙습니까?",["붙지 않는다","15점이 붙는다","30점이 붙는다"]],["신호위반 벌점은 몇 점입니까?",["15점","30점","5점"]],["횡단보도에 사람이 건너고 있으면?",["앞에서 멈춰 기다린다","빨리 지나간다","옆으로 피해 간다"]]];
function hwxExam(){let L=hwxLic0(),Q0=[...hwxQZ].sort(()=>Math.random()-.5).slice(0,5),g$=0,n=0,nx=()=>{if(n>=5){qt();if(g$>=4){L.rv=0;L.su=0;L.p=0;L.log=[];V("win");Ee("운전면허 합격",`5문제 가운데 ${g$}개를 맞혔습니다`)}else{V("lose");Ee("불합격",`${g$}개를 맞혔습니다. 4개를 넘겨야 합니다`)}return}let[t,a]=Q0[n];Lt({title:`필기시험 ${n+1}/5`,sub:t,lock:1,noBack:1,items:a.map((s,i)=>({s,i})).sort(()=>Math.random()-.5).map(r=>({t:r.s,act:()=>{r.i===0?(g$++,V("ok")):(V("no"),ot(`정답은 '${a[0]}'입니다.`));n++;on();nx()}}))})};nx()}
var hwxRule=()=>`<h3>도로교통법</h3>${ho([["간선도로 / 일반도로","60 / 50km/h"],["생활도로 / 어린이보호구역","30km/h"],["고속도로 / 지방도로","100 / 60km/h"],["속도위반","3만·6만·9만·12만 원"],["속도위반 벌점","0·15·30·60점"],["신호위반","6만 원 · 15점"],["중앙선 침범","6만 원 · 30점"],["보행자 횡단방해","6만 원 · 10점"],["어린이보호구역 8–20시","금액과 벌점이 무거워짐"],["음주 0.03% / 0.08%","벌점 100 / 면허 취소"]])}<p>우측통행입니다. 빨간불 우회전은 정지선 앞에서 완전히 멈춘 뒤에 할 수 있습니다. 카메라에 찍히면 벌점 없는 과태료, 경찰에게 걸리면 범칙금과 벌점입니다.</p>`;
function hwxLicM(){let L=hwxLic0();Lt({title:"운전면허",sub:()=>L.rv?"취소됨":L.su?`정지 중 · ${L.su-M.day}일 남음`:`유효 · 벌점 ${L.p}점`,items:()=>[
L.rv&&{t:"면허 시험 다시 보기",d:"필기 5문제 가운데 4문제",r:lt(12e4),act:()=>{Ae(12e4,"car","운전면허 시험")&&hwxExam()}},
!L.rv&&L.p>0&&L.p<40&&{t:"벌점 줄이는 교육",d:"벌점 20점을 줄입니다. 1년에 한 번",r:lt(4e4),off:M.day-L.ed<84,why:"1년에 한 번만 받을 수 있습니다.",act:()=>{Ae(4e4,"car","벌점감경교육")&&(L.p=Math.max(0,L.p-20),L.ed=M.day,ue(240),V("ok"),Fn())}},
!L.rv&&L.su&&{t:"정지 기간 줄이는 교육",d:"정지 기간을 20일(게임 5일) 줄입니다",r:lt(48e3),off:M.day-L.ed<84,why:"1년에 한 번만 받을 수 있습니다.",act:()=>{Ae(48e3,"car","교통소양교육")&&(L.su=Math.max(0,L.su-5),L.su<=M.day&&(L.su=0),L.ed=M.day,ue(360),V("ok"),Fn())}},
{t:"교통법규 단속",d:"끄면 신호나 속도를 어겨도 걸리지 않습니다",r:hwxLaw()?"켜짐":"꺼짐",lr:()=>{M.opt.law=hwxLaw()?0:1;hwxL.stop&&(hwxL.stop.c.leave=1,hwxL.stop.c.hwp=0,hwxL.stop=null)}},
{h:"최근 위반"},...(L.log.length?L.log.slice(0,8).map(r=>({t:r[2],r:r[1]?`${r[1]}점`:"-",d:`${r[0]}일째`,act:()=>{}})):[{t:"위반이 없습니다",act:()=>{}}])].filter(Boolean),pane:hwxRule})}

/* ===== F1 2026 규정 ===== */
var hwxRO={},hwxTY={S:["소프트","#e0483c",.03,1.9],M:["미디엄","#e8c23a",0,1.15],H:["하드","#e9ebe6",-.022,.7],I:["인터미디어트","#3fae5a",-.075,1]},
hwxPen=(t,s,w)=>{if(!t.gp){ot(`${w}. 정식 그랑프리라면 ${s}초 벌칙입니다.`,1);return}t.pen+=s;t.pl_.push([s,w]);V("no");ot(`${w}: ${s}초 벌칙`,1)};
function hwxFi(t){let o=hwxRO;t.hx=1;for(let k of['rows','dq','off','gb','js','bw','srv','bad','pw','pv','offP','bf','raw'])t[k]=null;t.done=0;t.pgr=-9;t.gN=99;t.hc=0;t.gp=o.gp?1:0;t.sol=o.solo?1:0;t.hold=o.solo?0:_(.4,2.6);t.t=o.solo?-.01:-(5+t.hold)-1.2;t.pen=t.sg=0;t.pl_=[];t.stk=0;t.wet=g.rain>.35;t.cmp=o.cmp||(t.wet?"I":"M");t.nx=t.cmp==="M"?"H":"M";t.used=[t.cmp];t.ovt=0;t.blu=0;t.vsc=null;t.vP=!o.solo&&(o.gp?Math.random()<.45:!1)&&t.laps>2?_(1.15,t.laps-1.4):0;t.g0=[t.me.p.x,t.me.p.z];if(o.solo)t.cars.length=0;
t.cars.forEach((m,i)=>{m.i_=i;m.pen=0;m.cmp=i%3?"M":"S";m.pp=o.gp&&!t.wet?1+Je(Math.max(1,t.laps-2)):-9;o.gp&&Math.random()<.12&&(m.pen=5)});
o.gp&&setTimeout(()=>ot("빨간불 다섯 개가 모두 꺼질 때까지 가속하지 마세요. 먼저 움직이면 벌칙입니다."),500)}
var hwxTot=m=>m.lap*je.L+m.s;
function X6(e){let t=di;if(!t.on)return;t.hx||hwxFi(t);let{me:n,cars:i}=t,L=je.L;t.t+=e;
/* 출발: 1초마다 빨간불 하나, 무작위로 기다린 뒤 모두 꺼지면 출발 */
if(!t.sol){let s=t.t<0?F(Math.floor(t.t+5+t.hold+.2),0,5):9;s!==t.lights&&(t.lights=s,rt("light",s))}else t.lights=9;
if(t.t<0){let go=t.gp&&n.thr>.35&&!g.ui;if(!go){n.v.multiplyScalar(0);n.w.set(0,0,0);n.hb=1}else if(!t.js&&Math.hypot(n.p.x-t.g0[0],n.p.z-t.g0[1])>.4){t.js=1;hwxPen(t,5,"부정 출발")}else if(t.js===1&&Math.hypot(n.p.x-t.g0[0],n.p.z-t.g0[1])>6){t.js=2;hwxPen(t,5,"부정 출발 이득")}}
let r=je.near(n.p.x,n.p.z);
if(r){let m=r.s-t.ls;m<-L/2?(t.lap++,gF(t)):m>L/2&&t.lap--;t.ls=t.s=r.s;t.la=r.la;t.cut=Math.abs(r.la)<vi+1.4?0:t.cut+e;t.wrong=Math.cos(n.h-je.hd[r.i])<-.3&&Math.abs(n.s)>5}else{let[m,y,g$]=je.at(t.s,0);n.p.set(m,je.hf(m,y)+1,y);n.v.set(0,0,0);n.q.setFromAxisAngle(tt(0,1,0),g$)}
if(t.reset){let[m,y,g$]=je.at(t.s,0);n.p.set(m,je.hf(m,y)+.5,y);n.v.set(0,0,0);n.w.set(0,0,0);n.q.setFromAxisAngle(tt(0,1,0),g$);t.reset=0}
let A=0;for(let m of n.wl)A+=m.slip;let T=hwxTY[t.cmp];
t.tyre=F(t.tyre-e*T[3]*(85e-5+A*.0016)*(Math.abs(n.s)>5?1:0),.12,1);
let str=r&&[0,10,25,45,65].every(m=>Math.abs(je.cu[(r.i+m)%je.n])<.0028),me=hwxTot(t),pit=r&&r.la<-vi-4&&(r.s<215||r.s>L-60);
/* 직선 모드: 2026년부터 앞차와의 거리에 상관없이 누구나 쓴다 */
t.drsOk=str&&Math.abs(n.s)>40&&n.brkI<.1&&!pit;t.drs=Vt(t.drs,t.drsOk?1:0,6,e);
/* 배터리: 290km/h부터 전기 출력이 줄고, 추월 모드면 337km/h까지 유지 */
let l=t.boost&&t.ers>.02&&n.thr>.5&&!t.vsc,v0=Math.abs(n.s),tp=t.ovt?1-F((v0-93.6)/5,0,1):1-F((v0-80.6)/15.3,0,1);
t.ers=F(t.ers+(l?-e*.085:n.brkI>.2?e*.075:e*.006)*(t.ovt&&!l?1.06:1),0,1);
let f=n.b0||={hp:n.sp.hp,mu:n.sp.mu,cd:n.sp.cd},wm=t.cmp==="I"?1-g.rain*.03:1-g.rain*.16;
n.sp.hp=f.hp*(l?1+.17*tp:1);n.sp.mu=f.mu*(1+T[2])*(.8+.2*Math.pow(t.tyre,.7))*wm;n.sp.cd=f.cd*(1-t.drs*.17);
/* 트랙 리밋: 세 번째에 흑백기, 네 번째부터 5초씩. 예선에서는 그 바퀴 기록이 지워진다 */
if(r&&t.t>0&&!t.fin){pit&&(t.pgr=t.t+5);let off=Math.abs(r.la)>vi+1&&t.t>t.pgr&&!(r.la<0&&(r.s<262||r.s>L-190));if(off&&!t.off&&v0>14){t.off=1;t.offP=t.pos;if(t.sol){t.bad=1;ot("트랙을 벗어나 이번 바퀴 기록은 지워집니다.",1)}else{t.stk++;t.stk<3?ot(`트랙 리밋 위반 ${t.stk}회. 네 번째부터 5초 벌칙입니다.`,1):t.stk===3?(t.bw=t.t+6,ot("트랙 리밋 3회. 흑백기 경고를 받았습니다.",1)):hwxPen(t,5,"트랙 리밋")}}else if(!off&&t.off){t.off=0;if(!t.sol&&t.pos<t.offP&&t.t>8)t.gb={p:t.offP,t:10}}
if(t.gb){t.gb.t-=e;t.pos>=t.gb.p?(t.gb=null,ot("순위를 돌려줬습니다. 벌칙이 없습니다.")):t.gb.t<=0&&(t.gb=null,hwxPen(t,10,"트랙 밖에서 추월"))}}
/* 피트 레인: 제한 80km/h */
if(pit){t.inPit=!0;let m=n.v.length()*3.6;if(!t.pv){t.pv={st:0,t:0,x:0};}let V$=t.pv;V$.t+=e;if(V$.t>.35&&!V$.chk&&t.t>0){V$.chk=1;let o=m-80;o>15?(hwxPen(t,30,"피트 과속 15km/h 넘게(정지 벌칙 환산)")):o>6?(hwxPen(t,20,"피트 과속(드라이브 스루 환산)")):o>1&&hwxPen(t,5,"피트 과속")}
m>80&&n.v.multiplyScalar(1-Math.min(.5,e*(m>90?3:9)));
if(m<4.3&&t.t>5){t.pitT+=e;let need=2.4+(V$.st?0:Math.min(t.pen,10));V$.need=need;if(t.pitT>need&&!V$.st){V$.st=1;if(t.pen){let p=Math.min(10,t.pen);t.pen-=p;t.srv=(t.srv||0)+p;ot(`벌칙 ${p}초를 피트에서 치렀습니다.`)}t.tyre=1;t.cmp=t.gp?t.nx:t.cmp;t.used.includes(t.cmp)||t.used.push(t.cmp);t.gp&&(t.nx=t.cmp==="H"?"M":"H");n.body=Math.min(100,n.body+50);n.eng=100;n.dents=[0,0,0,0];rt("pit")}}else t.pitT=0}else{t.inPit=!1;t.pv=null;t.pitT=0}
if(t.gp&&r&&t.t>0&&!t.fin&&r.s>L-420&&r.s<L-80&&t.pw!==t.lap&&t.lap>=0){t.pw=t.lap;t.used.length<2&&!t.wet&&ot(t.lap>=t.laps-2?"아직 타이어를 바꾸지 않았습니다. 마른 노면에서 두 종류를 쓰지 않으면 실격입니다.":`피트는 결승선 직전 오른쪽입니다. 80km/h 아래로 들어가세요. 다음 타이어: ${hwxTY[t.nx][0]}`)}
/* 가상 세이프티카 */
let pg=t.lap+t.s/L;if(t.vP&&pg>t.vP&&!t.fin){t.vP=0;let c=i.filter(m=>!m.fin&&!m.pit&&hwxTot(m)<Math.max(...i.map(hwxTot))-20);if(c.length){let m=gt(c);m.ret=1;m.rs=m.la>0?1:-1;t.vsc={t:_(14,20),d:0,g:2.5,a:i.filter(q=>!q.ret&&hwxTot(q)>me)};V("warn");Ee("가상 세이프티카",`${m.g[0]} 차가 멈췄습니다. 속도를 줄이고 추월하지 마세요`)}}
if(t.vsc){let V$=t.vsc;V$.t-=e;V$.g-=e;let R=je.v[r?r.i:0]*.64+3;V$.d=V$.g>0?0:Math.max(0,V$.d+e*(n.s-R)/Math.max(R,14));if(V$.t<=0){t.vsc=null;V$.d>5?hwxPen(t,20,"가상 세이프티카 속도 위반"):V$.d>3?hwxPen(t,10,"가상 세이프티카 속도 위반"):V$.d>.4&&hwxPen(t,5,"가상 세이프티카 속도 위반");V$.a.some(m=>!m.ret&&!m.pit&&hwxTot(m)<me)&&hwxPen(t,10,"가상 세이프티카 중 추월");V("go");ot("가상 세이프티카가 끝났습니다. 다시 경주합니다.")}}
/* 청색기 */
let bl=null;if(t.t>20&&!t.fin)for(let m of i)if(!m.ret&&!m.fin&&hwxTot(m)-me>L*.6){let g$=((t.s-m.s)%L+L)%L;g$<60&&(bl=m)}
if(bl){t.blu+=e;t.blu>9&&(t.blu=-12,hwxPen(t,5,"청색기 무시"))}else t.blu=t.blu<0?Math.min(0,t.blu+e):0;t.bf=!!bl;
t.hc=(t.hc||0)-e;
for(let m of i){if(t.t<0){w5(m,e);continue}
let y=Math.floor(m.s/je.st)%je.n,g$=je.v[(y+2)%je.n]*m.sk*(.985+.015*Math.sin(t.t*.3+m.sl))*(1-g.rain*.09);
if(m.ret){m.v=Math.max(0,m.v-9*e);m.la=Vt(m.la,m.rs*(vi+6),.8,e);m.s=(m.s+m.v*e)%L;w5(m,e);continue}
t.vsc&&(g$*=.62);t.lap<0&&m.lap<0&&(g$=Math.min(g$,70));
/* 상대 차의 피트 스톱 */
if(m.pp===m.lap&&!m.pd&&!m.fin&&m.s>L-150){g$=Math.min(g$,Math.sqrt(484+2*26*Math.max(0,L-62-m.s)));m.s>L-62&&(m.pit=1)}
if(m.pit){let bx=30+m.i_*15,s0=m.s>L/2?m.s-L:m.s;g$=22;m.la+=F(-vi-(m.ps?7:11)-m.la,-4.5,4.5)*e*Math.min(1.6,1.6);if(!m.ps&&s0>bx-14){g$=Math.max(0,(bx-s0)*1.8);if(s0>bx-.6){m.pw=(m.pw||0)+e;m.v=0;if(m.pw>(m.pt_||=_(2.1,3.3))+m.pen){m.ps=1;m.pen=0;m.cmp=m.cmp==="H"?"M":"H"}}}
if(m.ps&&s0>215){m.pit=0;m.pd=1}m.v=m.v<g$?Math.min(g$,m.v+9*e):Math.max(g$,m.v-34*e);m.s+=m.v*e;m.s>=L&&(m.s-=L,m.lap++);w5(m,e);continue}
let p=je.off[y],mt=hwxTot(m);
for(let M$ of i){if(M$===m||M$.pit||M$.ret)continue;let a=hwxTot(M$)-mt;a>0&&a<26&&(a<9&&Math.abs(M$.la-m.la)<1.9&&(g$=Math.min(g$,M$.v+(a-6)*1.2)),m.v>M$.v-1&&!t.vsc&&(p=M$.la+(M$.la>0?-3.4:3.4)))}
let v=me-mt;
v>-4&&v<24&&!pit&&Math.abs((t.la||0)-m.la)<2.3&&(v>3&&(g$=Math.min(g$,Math.max(n.s,0)+(v-6.5)*1.1)),p=t.la+(t.la>0?-3.3:3.3));
/* 한 바퀴 뒤진 차는 비켜 준다 */
if(v>L*.6){let q_=((m.s-t.s)%L+L)%L;q_<45&&(g$*=.9,p=(t.la||0)>0?-vi+1.4:vi-1.4)}
m.fin&&(g$=30);
let w=m.v<g$?Math.max(1.2,(m.lap<0&&m.v<20?9.5:13.6)-m.v*.13):-34;
m.v=m.v<g$?Math.min(g$,m.v+w*e):Math.max(g$,m.v+w*e);m.hit>0&&(m.hit-=e,m.v*=1-e*.5);
let nl=m.la+F((F(p,-vi+1.1,vi-1.1)-m.la)*1.1,-4.5,4.5)*e*Math.min(1,m.v/20);m.la=m.la<-vi+.9?nl:F(nl,-vi+.9,vi-.9);
m.s+=m.v*e;m.s>=L&&(m.s-=L,m.lap++,m.lap>=t.laps&&!m.fin&&(m.fin=t.t,t.done=(t.done||0)+1,m.place=t.done));w5(m,e);
if(Math.abs(v)<12){let M$=ry(n,m.k);if(M$>.3){let a=je.near(m.k.p.x,m.k.p.z);a&&(m.la=F(a.la,-vi+.9,vi-.9));m.v*=1-Math.min(.3,M$*.02);m.hit=.6;if(M$>7&&v<0&&t.hc<0&&t.t>15&&!t.fin){t.hc=18;t.gp&&hwxPen(t,10,"추돌 유발")}}m.k.body=100}}
let u=i.map(m=>({c:m,d:m.ret?-1e6+hwxTot(m):m.fin?1e7-m.place:hwxTot(m)}));u.push({c:null,d:t.fin?1e7-t.place:hwxTot(t)});u.sort((m,y)=>y.d-m.d);t.order=u;t.pos=u.findIndex(m=>!m.c)+1;
let h=u[t.pos-2],d=u[t.pos];t.gN=h?.c&&!t.fin?(h.d-u[t.pos-1].d)/Math.max(n.s,18):99;t.gap=t.gN<99?"+"+t.gN.toFixed(1):"";t.gapB=d?.c&&!t.fin&&!d.c.ret?((u[t.pos-1].d-d.d)/Math.max(d.c.v,18)).toFixed(1):"";t.lt+=t.t>0?e:0}
/* 결승선을 지날 때: 앞차와 1초 안이면 다음 한 바퀴 동안 추월 모드 */
function gF(e){if(e.lap>=1){let ok=!(e.sol&&e.bad);ok&&(e.times.push(e.lt),(!e.best||e.lt<e.best)&&(e.best=e.lt));rt("lap",e.lap,e.lt)}let was=e.ovt;e.ovt=!e.sol&&e.lap>=1&&!e.vsc&&!e.fin&&e.gN<1?1:0;e.ovt&&!was&&ot("앞차와 1초 안입니다. 이번 바퀴에 추월 모드를 쓸 수 있습니다.");e.bad=0;e.lt=0;
if(e.lap>=e.laps&&!e.fin){e.fin=e.t;e.done=(e.done||0)+1;e.place=e.done;rt("raceEnd",e)}}
/* 벌칙을 더한 최종 순위 */
function hwxFin(t){let D0=t.laps*je.L,T=m=>m.fin||t.t+Math.max(0,D0-hwxTot(m))/Math.max(20,(hwxTot(m)+100)/Math.max(t.t,5)),R=t.cars.map(m=>({c:m,n:m.g[0],tm:T(m)+m.pen,pen:m.pen,ret:m.ret?1:0}));let dq=t.gp&&!t.wet&&t.used.length<2;R.push({c:null,n:"한도윤",tm:t.fin+t.pen,pen:t.pen,dq:dq?1:0});R.sort((a,c)=>(a.dq||0)-(c.dq||0)||(a.ret||0)-(c.ret||0)||a.tm-c.tm);t.rows=R;t.raw=t.place;t.order=R;t.place=R.findIndex(r=>!r.c)+1;t.dq=dq;dq?ot("마른 노면에서 타이어를 한 종류만 써서 실격입니다.",1):t.pen&&ot(`벌칙 ${t.pen}초를 더해 최종 ${t.place}위입니다.`,1)}
var hwxRt=a=>{let T=hwxTY[a.cmp];if(!T)return"";let f=a.vsc?`<p style="background:#e8c23a;color:#1b1b16">가상 세이프티카 · 초과 +${a.vsc.d.toFixed(1)}초</p>`:a.bf?'<p style="background:#2f6fe0">청색기 · 뒤차에 길을 내주세요</p>':a.gb?`<p style="background:#e8c23a;color:#1b1b16">추월한 자리를 돌려주세요 ${Math.ceil(a.gb.t)}</p>`:a.bw&&a.bw>a.t?'<p style="background:linear-gradient(135deg,#111 50%,#eee 50%);color:#e33">흑백기 경고</p>':a.inPit?`<p style="background:#3c5a78">피트 레인 80km/h${a.pitT>0?` · ${Math.max(0,(a.pv?.need||2.4)-a.pitT).toFixed(1)}초`:""}</p>`:"";return`<div><small>컴파운드</small><b style="color:${T[1]}">${T[0]}</b></div>${a.sol?"":`<div><small>경고 / 벌칙</small>${a.stk||0}회 / ${a.pen||0}초</div>`}${f}`};
var hwxTP=e=>{let t=di;t.on&&t.gp&&!t.fin&&e("x",`다음 타이어: ${hwxTY[t.nx][0]}`,()=>{let k=["S","M","H"];g.rain>.2&&k.push("I");t.nx=k[(k.indexOf(t.nx)+1)%k.length];V("ui")})};
/* Go: 규칙을 넘기고 최종 순위로 돌려준다 */
async function Go(e,t={}){hwxRO=t;await wn(()=>{g.inside&&xs(!0);g.car&&rt("leaveCar");qs();g.track&&e1();hL(e,{car:wl().car,...t});di.hx=0;hwxFi(di);yt.cy=yt.cp=0;yt.h=void 0});Fe.mood="race";Ee(t1[e].n,t.solo?"예선 · 시간 기록":`${di.laps}바퀴 · ${di.pos}번째 출발`);
let n=await $n(()=>{if(!di.on)throw new qn("경주를 포기했습니다.");return di.fin&&di.t>di.fin+3?di:0});if(!t.solo)hwxFin(n);let i=n.place,s=n.order.map(o=>o.c?o.c.g[0]:"한도윤"),r=n.best;Fe.mood=null;!t.solo&&i===1&&(Ke("wins"),V("win"));let a=`r${e}`;r&&(!M.best[a]||r<M.best[a])&&(M.best[a]=r);return{pl:i,ord:s,best:r,rows:n.rows,dq:n.dq,pen:n.pen}}
/* 예선: 상대 기록은 각자의 속도로 한 바퀴를 적분해서 구한다 */
function hwxAIlap(k){let T=0,d=je.L/je.n;for(let i=0;i<je.n;i++)T+=d/(je.v[i]*k*.99);return T}
async function hwxQual(e){let r=await Go(e,{solo:1,laps:3,grid:0,cmp:"S"}),ts_=S5.map(u=>[u[0],hwxAIlap(u[3]*vn("rival",[.86,.905,.955,.985,1.01,1.035]))*_(.996,1.008)]).sort((a,c)=>a[1]-c[1]),p=r.best?ts_.filter(a=>a[1]<r.best).length:11;
let R=[...ts_.map(a=>[a[0],pc(a[1])])];R.splice(p,0,["<b>한도윤</b>",r.best?pc(r.best):"기록 없음"]);return{p,R}}
var hwxTbl=(R)=>`<h3>최종 결과</h3>${ho(R.map((r,i)=>[`${i+1}. ${r.c?r.n:"<b>한도윤</b>"}`,r.dq?"실격":r.ret?"리타이어":`${pc(r.tm)}${r.pen?` (+${r.pen}초)`:""}`]))}`;
var hwxF1R=()=>`<h3>F1 2026 규칙</h3>${ho([["출발","빨간불 5개가 모두 꺼지면"],["부정 출발","5초부터"],["트랙 리밋","3회 흑백기, 4회부터 5초"],["피트 제한속도","80km/h"],["마른 노면 타이어","두 종류 필수, 어기면 실격"],["직선 모드","누구나 직선에서 저절로"],["추월 모드","결승선에서 앞차와 1초 안"],["청색기","한 바퀴 빠른 차에 양보"],["가상 세이프티카","감속, 추월 금지"],["점수","25-18-15-12-10-8-6-4-2-1"]])}<p>2026년부터 DRS와 최고 랩 보너스 점수가 없습니다. 연습 바퀴(포메이션 랩), 실제 세이프티카, 적기는 넣지 않았습니다.</p>`;
async function ig(){let e=wl(),t=O0[e.r%O0.length],g$=F(11-e.car-Je(2),0,11);
if(hwxGO.q){let r=await hwxQual(t);g$=r.p;await wn(()=>{});Ee(`예선 ${g$+1}위`,"곧 결승이 시작됩니다");await ls(2600)}
let n=await Go(t,{grid:g$,gp:1,laps:Math.max(4,t1[t].laps),cmp:g.rain>.35?"I":hwxGO.c});n.ord.forEach((i,s)=>{n.rows[s].ret||n.rows[s].dq||(e.pts[i]=(e.pts[i]||0)+sA[s])});e.r++;await Js();
let pz_=n.dq?0:T5[n.pl-1];pz_&&An(pz_,"prize",`${t1[t].n} ${n.pl}위`);!n.dq&&n.pl===1&&e.wins++;Ee(n.dq?"실격":`${n.pl}위`,`상금 ${lt(pz_)} · ${n.dq?0:sA[n.pl-1]}점`);ue(240);
if(e.r>=O0.length){let i=e.pts.한도윤||0,s=1+Object.entries(e.pts).filter(([r,a])=>r!=="한도윤"&&a>i).length;s===1?(An(1e9,"prize","시즌 챔피언"),Ee("시즌 챔피언","상금 10억 원"),M.flags.champ=1):ot(`시즌을 ${s}위로 마쳤습니다.`);e.r=0;e.pts={};e.season++}
let P=hwxTbl(n.rows);setTimeout(()=>{g.ui||g.track||Lt({title:"경기 결과",items:[{t:"확인",act:()=>qt()}],pane:()=>P})},3200);return n.pl}
var hwxGO={q:1,c:"M"};
setTimeout(function hx(){window.HW?Object.assign(window.HW,{law:hwxL,f1:di,go:Go,x_:n=>eval(n)}):setTimeout(hx,500)},500);
