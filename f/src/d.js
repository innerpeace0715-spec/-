/* ===== 신호 지키기 =====
 교통 법규는 빨간불 하나만 본다. 경찰 눈앞이면 세우고, 단속 카메라가 있는 교차로면 고지서가 온다 */
var hwxL={e:null,d:0,A:1e9,rt:null,stop:null,cd:-99,off:0},hwxRdy=0,
hwxLaw=()=>M.opt.law!==0&&M.opt.law!==!1&&!hwxL.off;
function hwxRoads(){hwxRdy=1;for(let n of pn)if(n.sig)n.cam=(Math.imul(n.i+17,2654435761)>>>0)%100<24?1:0}
function hwxVio(cam){if(hwxL.cd>g.t||hwxL.stop||Xt.on&&!Xt.on.job)return;let p=hwxEye();if(p){hwxL.cd=g.t+14;hwxPull(p);return}if(cam){hwxL.cd=g.t+14;M.bills.push({c:"fine",n:"신호 위반 과태료",a:7e4,d:M.day,due:M.day+10,late:0});V("beep");g.camF=g.t+.18;ot("신호 위반이 단속 카메라에 찍혔습니다. 과태료 7만 원 고지서가 왔습니다.",1)}}
function hwxPull(p){let c=g.car,f=p.car;if(!c||!f)return;hwxToCop(p);f.hwp=1;hwxL.stop={c:f,t:0,ok:0};V("warn");Ee("경찰이 정차를 요구합니다","빨간불을 지나쳤습니다. 길가에 세우세요")}
function hwxStop(e,c){let s=hwxL.stop;if(!s)return;let f=s.c,D=f.p.distanceTo(c?c.p:S.p);
if(!Bi.includes(f)){hwxL.stop=null;return}
if(g.want>=1||g.inside){f.hwp=0;hwxL.stop=null;return}
s.t+=e;let v=c?Math.abs(c.s):0;v>5?(s.mv=(s.mv||0)+e,s.id=0):s.id=(s.id||0)+e;
if(c&&s.id>7&&D>22){let p=c.toW(0,0,-c.sp.M.L/2-5.5,tt());f.p.set(p.x,fh(p.x,p.z,c.p.y+1.5,1)+f.sp.cg+.05,p.z);f.v.set(0,0,0);f.w.set(0,0,0);f.q.copy(c.q);f.h=c.h;s.id=3}
s.ok=D<24&&v<1.2?s.ok+e:0;
if(s.ok>1.1&&!g.ui){hwxL.stop=null;hwxTk(f);return}
if(D>220||(s.mv||0)>26&&v>5||!c&&s.t>14&&D>14){f.hwp=0;hwxL.stop=null;Sn(1.25,"정차 명령 불응",{force:1})}}
function hwxTk(f){if(hwxCheckId(f,1))return;let end=p=>{qt();f.hwp=0;f.leave=1;p||M.bills.push({c:"fine",n:"신호 위반 범칙금",a:6e4,d:M.day,due:M.day+10,late:0})};
Lt({title:"신호 위반",sub:"다음부터는 빨간불에 멈추세요",lock:1,noBack:1,items:[{t:"그 자리에서 내기",r:lt(6e4),act:()=>{Ae(6e4,"fine","신호 위반 범칙금")&&end(1)}},{t:"고지서로 받기",d:"열흘 안에 냅니다",act:()=>end(0)},{t:"그대로 달아나기",d:"수배됩니다",act:()=>{qt();f.hwp=0;Sn(1.25,"단속 중 도주",{force:1})}}]})}
function hwxCrs(c,z,d,N,al,v){if(!(al>.7)||!N.sig||v<1.5)return;let i=mn[N.i].findIndex(q=>q.e===z&&q.d===-d);if(S8(N,Math.max(i,0))===2)hwxL.rt={t:0,h:c.h,cam:N.cam}}
function hwxRoad(e,c){hwxRdy||yi.length&&hwxRoads();if(!hwxRdy)return;let H=hwxL;hwxStop(e,c);
let P=c.p,ok=Fi(P.x,P.z,P.y+1.2)>-1e8&&ve.e,v=Math.abs(c.s),nd=ve.node,law=hwxLaw()&&g.want<1&&!c.siren;
/* 빨간불에 들어간 뒤 우회전으로 빠지면 봐준다 */
if(H.rt){let r=H.rt;r.t+=v>1?e:0;let dh=ke(c.h-r.h);r.w=(r.w||0)+e;if(r.w>45)H.rt=null;else if(r.t>4.2||Math.abs(dh)>.95){H.rt=null;law&&!(dh<-.95)&&hwxVio(r.cam)}}
if(!ok){if(nd&&H.e&&H.A>-1&&H.A<14&&nd===pn[H.d>0?H.e.b:H.e.a]&&law)hwxCrs(c,H.e,H.d,nd,Math.cos(c.h-(H.w||0))*H.d,v);H.A=1e9;if(!nd)H.e=null;return}
let z=ve.e,o=ve.o,w=te(z,o,0,fe).h,d=Math.cos(c.h-w)>0?1:-1,al=Math.cos(c.h-w)*d;H.w=w;if(z!==H.e||d!==H.d){H.e=z;H.d=d;H.A=1e9}
let N=pn[d>0?z.b:z.a],A=(d>0?z.len-o-z.t1:o-z.t0)-c.sp.M.L/2;if(law&&H.A>-1&&H.A<40&&A<=-1)hwxCrs(c,z,d,N,al,v);H.A=A}

/* ===== F1: 친구가 만든 피트·타이어 규칙 위에 2026년 규정을 얹는다 ===== */
var hwxPen=(t,s,w)=>{t.pen+=s;V("no");rt("note",`경기 위원회: ${w}. ${s}초 벌칙`)},hwxTot=m=>m.lap*je.L+m.s;
function hwxFi(t){t.hx=t.me;t.hold=t.solo?0:_(.4,2.6);t.t=t.solo?t.t:-(5.2+t.hold)-1;t.js=0;t.g0=[t.me.p.x,t.me.p.z];t.ovt=0;t.hc=0;t.blu=0;t.gb=null;t.offP=null}
/* 빨간불이 꺼지기 전에 움직이면 부정 출발 */
function hwxJs(t,n){if(!(n.thr>.35)||g.ui)return 0;if(!t.js&&Math.hypot(n.p.x-t.g0[0],n.p.z-t.g0[1])>.5){t.js=1;hwxPen(t,5,"부정 출발")}return 1}
/* 추월 모드: 결승선에서 앞차와 1초 안이면 그 바퀴 동안 배터리가 덜 닳고 높은 속도까지 민다 */
function hwxF1(t,o,e){let n=t.me;t.hc-=e;if(t.t<=0||t.fin||!o)return;
if(t.cut>.35&&!t.cp_&&t.t>8&&!t.pt){t.cp_=1;t.offP=t.pos}else if(!t.cut&&t.cp_){t.cp_=0;t.pos<t.offP&&(t.gb={p:t.offP,t:10})}
if(t.gb){t.gb.t-=e;if(t.pos>=t.gb.p){t.gb=null;rt("note","순위를 돌려줬습니다. 벌칙이 없습니다.")}else if(t.gb.t<=0){t.gb=null;hwxPen(t,10,"트랙 밖에서 추월")}}
let me=hwxTot(t),L=je.L,bl=0;if(t.t>20)for(let m of t.cars)if(!m.out&&!m.fin&&!m.pt&&hwxTot(m)-me>L*.6){let q=((t.s-m.s)%L+L)%L;q<60&&(bl=1)}
if(bl){t.blu+=e;t.blu>9&&(t.blu=-12,hwxPen(t,5,"청색기 무시"))}else t.blu=t.blu<0?Math.min(0,t.blu+e):0;
if(!t.hud)t.hud=t.gb?`추월한 자리를 돌려주세요 ${Math.ceil(t.gb.t)}`:bl?"청색기: 뒤차에 길을 내주세요":""}
var hwxOv=t=>{let was=t.ovt,g_=t.gap?parseFloat(t.gap):99;t.ovt=!t.solo&&t.lap>=1&&!t.fin&&!t.flag&&g_<1?1:0;t.ovt&&!was&&rt("note","앞차와 1초 안입니다. 이번 바퀴에 추월 모드를 쓸 수 있습니다.")},
hwxErs=(t,n)=>{let v=Math.abs(n.s);return t.ovt?1-F((v-93.6)/5,0,1):1-F((v-80.6)/15.3,0,1)},
hwxHitF=(t,w,b)=>{w>7&&b>0&&t.hc<0&&t.t>15&&!t.fin&&(t.hc=18,hwxPen(t,10,"추돌 유발"))};
var hwxF1R=()=>`<h3>F1 규칙</h3>${ho([["출발","빨간불 5개가 모두 꺼지면"],["부정 출발","5초"],["트랙 이탈","세 번에 5초"],["트랙 밖 추월","자리를 돌려주지 않으면 10초"],["추돌 유발","10초"],["청색기","한 바퀴 빠른 차에 양보"],["피트 제한속도","80km/h"],["8바퀴부터","피트에 한 번은 들러야 함"],["직선 모드","누구나 직선에서 저절로"],["추월 모드","결승선에서 앞차와 1초 안"],["점수","25-18-15-12-10-8-6-4-2-1"]])}<p>2026년부터 DRS와 최고 랩 보너스 점수가 없습니다. 세이프티카와 적기는 넣지 않았습니다.</p>`;
