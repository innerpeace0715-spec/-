/* ===== 두 번째 이야기 '잔불' ===== */
var hwqI=()=>{Object.assign(On,{gaon:["문가온","해원전력 계통운영원"],jaeha:["이재하","해원지검 검사"],seorin:["권서린","한빛에너지 대표"],cheol:["구철","한빛에너지 '현장지원실장'"]});Object.assign(Qj,{gaon:265,jaeha:180,seorin:235,cheol:130})};hwqI();
var hwq=()=>M.s2||={i:0,ev:0,tr:0},hwqBk=0,hwqTd=["꺼진 도시","한빛","갈라진 선","어둠 속에서","잔불"],hwqCh=[0,4,8,12,16];
/* 정전: 창문과 가로등이 실제로 꺼진다 */
function hwqTick(e){let u=Jn.uBlk;if(!u)return;if(hwqBk&&!Xt.on)hwqBk=0;let v=hwqBk;u.value=v?Math.min(1,u.value+e*(u.value>.4&&u.value<.6?.6:3)):Math.max(0,u.value-e*.9);g.blk=u.value}
var hwqNt=async(h=22)=>{let t=h*60,d=(t-M.min+1440)%1440;d>30&&await wn(()=>ue(d))},
hwqArm=()=>{let w=Pe();if(!Object.keys(w).some(k=>ee[k]?.gun&&w[k]>0)){w.gun=(w.gun||0)+90;g.wep="gun"}M.hp!==void 0&&0},
/* 사람을 세우고 다가가 이야기한다 */
hwqLk={gaon:4410,jaeha:8123,seorin:2297,cheol:6604},
hwqPl=(id,p,o={})=>{let l=dr(hwqLk[id]||hwuH(id));if(id==="seorin"||id==="gaon"){for(let k=0;k<200&&(!l.fem||l.old);k++)l=dr((hwqLk[id]||1)+k*17)}if(id==="cheol"||id==="jaeha"){for(let k=0;k<200&&(l.fem||l.old);k++)l=dr((hwqLk[id]||1)+k*17)}l.a=l.a.slice();l.a[0]=Xn({gaon:"#2f6fae",jaeha:"#23272e",seorin:"#e9e4da",cheol:"#1a1c1f"}[id]||"#444");l.a[1]=Xn({gaon:"#2a3440",jaeha:"#23272e",seorin:"#2b2622",cheol:"#1a1c1f"}[id]||"#333");let y=p.y??fh(p.x,p.z,30,1),q=vs(p.x,y+.03,p.z,p.h||0,{L:l,stay:!0,st:"idle",key:1,npc:1,hp:1e6,job:id,t:99,...o});Xt.peds.push(q);return q},
hwqMt=async(id,p,obj,tx,o={})=>{let y=fh(p.x,p.z,(p.y??Ue(p.x,p.z))+2,1),q=hwqPl(id,{...p,y},o);await Ci({x:p.x,z:p.z,y,n:On[id][0]},obj||`${On[id][0]}${Zo(On[id][0],"을","를")} 만나세요`,{r:3.4,foot:1});g.talk=q;S.h=Math.atan2(q.p.x-S.p.x,q.p.z-S.p.z);q.h=S.h+Math.PI;S.v.set(0,0,0);let r=await hwqCt([q.p,S.p],tx);g.talk=null;return r},
/* 컷신 카메라: 인물 둘을 번갈아 잡고 천천히 움직인다 */
hwqCt=async(P,tx,o={})=>{if(Xt.on?.again)return -1;let A=P[0],B_=P[1]||P[0],t=0,mx=(A.x+B_.x)/2,mz=(A.z+B_.z)/2,y=Math.max(A.y,B_.y),h=Math.atan2(B_.x-A.x,B_.z-A.z),D=Math.max(1.4,Math.hypot(A.x-B_.x,A.z-B_.z)),SH=o.sh||[[h+1.57,D*.6+1.7,1.55,1.35,.05],[h+.55,D+1.1,1.62,1.5,-.03],[h+Math.PI-.55,D+1.1,1.62,1.5,.03]],hud=document.body.classList;hud.add("hwqc");let old=g.cine;g.cine=(e,k)=>{t+=e;let s=SH[(t/5.2|0)%SH.length],u=t%5.2,a=s[0]+s[4]*u,d=s[1],X=mx+Math.sin(a)*d,Z=mz+Math.cos(a)*d;for(let j=0;j<6&&Un(X,y+s[2]-.3,Z,.18);j++){d*=.8;X=mx+Math.sin(a)*d;Z=mz+Math.cos(a)*d}k.position.set(X,y+s[2]+(o.up||0),Z);k.up.set(0,1,0);k.fov=o.fov||38;k.updateProjectionMatrix();k.lookAt(mx,y+s[3],mz)};try{return await Oe(null,tx)}finally{g.cine=old||null;hud.remove("hwqc")}},
/* 장소 */
hwqB=(t,x,z,i=0)=>{let L=is.filter(b=>b.t===t).sort((a,b)=>(a.x-x)**2+(a.z-z)**2-(b.x-x)**2-(b.z-z)**2);return L[Math.min(i,L.length-1)]},
hwqAt=(b,n,r=4)=>{let d=ds(b),X=d.x+Math.sin(b.h)*r,Z=d.z+Math.cos(b.h)*r;return{x:X,z:Z,y:d.y,h:b.h,n,b}},
hwqPw=i=>hwqAt(hwqB("factory",[900,-1700,2600][i],[1100,900,2900][i],i?0:1),["중앙 변전소","서부 변전소","항만 변전소"][i],6),
hwqTw=()=>hwqAt(hwqB("tw_ell",1100,700),"한빛타워",6),hwqHo=()=>hwqAt(kM("hosp")||Nn.find(s=>s.shop==="hosp")||hwqB("s_hosp",900,900),"해원종합병원",9),
hwqEv=(n,t)=>{let q=hwq();q.evs||={};if(!q.evs[t])q.evs[t]=n;q.ev=Object.values(q.evs).reduce((a,b)=>a+b,0);ot(`증거 ${q.ev}개 — ${t}`);V("ok")},
/* 변전 설비: 상자와 애자, 경고등 */
hwqTr=(x,y,z,h)=>{let c=Math.cos(h),s=Math.sin(h),A=(a,b)=>[x+a*c+b*s,z-a*s+b*c];hwxBx(1.6,1.5,1.0,"#7d8a86",x,y,z,h,{m:{metalness:.4,roughness:.5}});hwxBx(1.7,.08,1.1,"#5e6966",x,y+1.5,z,h);for(let a of[-.5,0,.5]){let[X,Z]=A(a,0);for(let k=0;k<4;k++)hwxBx(.20-.02*k,.07,.20,"#6d3b28",X,y+1.58+k*.10,Z,h,{cyl:1});hwxBx(.05,.5,.05,"#c9ccd0",X,y+1.58,Z,h,{cyl:1})}for(let k=0;k<6;k++){let[X,Z]=A(-.62+k*.25,.56);hwxBx(.05,1.1,.16,"#6b7673",X,y+.2,Z,h)}let[X,Z]=A(.9,.3);return hwxBx(.5,1.2,.4,"#d9a520",X,y,Z,h)},
hwqYd=(p,n,r=6)=>{let L=[];for(let i=0;i<40&&L.length<n;i++){let a=(p.h||0)+(i%2?1:-1)*(i>>1)*.42,d=r+(i%3)*2.2,X=p.x+Math.sin(a)*d,Z=p.z+Math.cos(a)*d,y=fh(X,Z,p.y+2,1);if(Un(X,y+.9,Z,1)||Math.abs(y-p.y)>1.6||L.some(q=>Math.hypot(q.x-X,q.z-Z)<3.2))continue;Fi(X,Z,y+1);if(ve.k===1&&ve.e&&Math.abs(ve.la)<ve.e.hw)continue;L.push({x:X,y,z:Z,h:a})}return L},
hwqDf=async(p,wv,obj)=>{for(let w=0;w<wv.length;w++){let q=hwxGd(p.x,p.y,p.z,wv[w],{r:15,hp:85+w*15,see:60,c1:"#1d2126"});for(let a of q)_i(a);_e(obj,`${w+1}/${wv.length}차`);await $n(()=>{ht.sub=`${w+1}/${wv.length}차 · 남은 상대 ${hwxUp(q)}명`;if(Math.hypot(S.p.x-p.x,S.p.z-p.z)>70)throw new qn("지켜야 할 곳을 벗어났습니다.");return!hwxUp(q)})}_e(null)},
hwqTo=(p,t,o={})=>Ci(p,t,{r:o.r||12,...o});
var HWQ=[
/* 1장 */
{t:"정전",auto:1,async run(){await _o();await hwqNt(22);hwqBk=0;await ls(900);V("warn");hwqBk=1;g.shake=.4;await Vi("sunja",`* 도시의 불이 한꺼번에 꺼졌다. 신호등도, 간판도, 창문도.
sunja2 도윤아! 냉장고가 다 섰다. 고기 상하기 전에 발전기 좀 구해 와라.
jian (다른 전화) 우리 가게에 휴대용 발전기 세 대 있어. 식당 말고 급한 데가 더 있을 거야. 병원 뒤 약국, 편의점.
? 세 군데 다 돌게. ;; 할머니부터 간다.`);await Pi("차에 타세요");let a={...se.jian,n:"지안모터스"};await hwqTo(a,"지안모터스에서 발전기를 실으세요",{r:14,stop:1});let L=[{...bi(se.sunja.x,se.sunja.z),n:"달맞이식당"},{...hwxDoor(kM("conv")),n:"편의점"},{...hwqHo(),n:"병원 뒤 약국"}];for(let i=0;i<3;i++){let p=L[i];await hwqTo(p,`${p.n}에 발전기를 내려 주세요`,{r:15,stop:1,t:lr(hwxMe().x,hwxMe().z,p.x,p.z)?.len/8+55||140,late:"너무 늦어 상황이 나빠졌습니다."});let y=fh(p.x,p.z,(p.y??3)+2,1),q=hwxUi(p.x,p.z,6,16)||p;hwxBx(.9,.6,.55,"#c8322c",p.x+2.4,fh(p.x+2.4,p.z+2.4,y+1.5,1),p.z+2.4,.4);V("ignite");ot(["식당에 불이 들어왔습니다.","편의점 냉장고가 다시 돕니다.","약국의 인슐린을 지켰습니다."][i])}await gc(`* 네 시간 뒤, 도시는 아무 일 없었다는 듯 다시 켜졌다.
sera2 이상해요. 전력공사는 '노후 설비' 때문이라는데, 꺼진 순서가 너무 깔끔해요. 부자 동네만 빼고요.`);hwqBk=0;pi(4e6,"발전기 배달")}},
{t:"조수석의 봉투",auto:1,async run(){await Vi("gaon",`* 모르는 번호다.
gaon3 한도윤 씨죠. 청문회에서 봤어요. 도망치지 않는 사람 같아서… 전화했습니다.
gaon2 저는 해원전력 관제실에서 일해요. 어젯밤 정전, 고장이 아니에요. 누가 껐어요.
? 어디 있어요? ;; 왜 경찰에 안 가고요?
1| gaon3 갔었어요. 다음 날 자리가 없어졌고요.`);await _o();await hwqNt(23);let p=hwqPw(0);await hwqMt("gaon",p,"중앙 변전소로 문가온을 만나러 가세요",`gaon2 여기 제어반에 접속 기록이 남아 있어요. 새벽이면 지워져요. 저는 출입증이 막혔고요.
? 내가 열어 볼게요. ;; 이거 불법 아닌가?
1| gaon 끈 사람들이 더 불법이죠.`);let[y0]=hwqYd(p,1,5),y=y0||p;hwqTr(y.x,y.y,y.z,y.h);await hwxAct([{x:y.x+Math.cos(y.h)*1.7,y:y.y,z:y.z-Math.sin(y.h)*1.7}],"제어반을 여세요","제어반 열기",()=>{},{r:2.6,time:.9});let r=await Sc(hwxHack(1,4));if(!r)throw new qn("제어반이 잠겼습니다.");hwqEv(1,"관제실 접속 기록");V("warn");await gc(`* 뒤에서 전조등이 켜진다.
cheol 거기 두 사람. 근무 시간 끝났는데.
gaon3 저 사람이에요. 구철. 봉투, 차에 뒀어요. 가요!`);await Pi("차로 달아나세요");let C=[0,1].map(i=>{let q=hwxUi(hwxMe().x,hwxMe().z,70,130),c=dl(i?"car_suv":"car_sed",q,{col:"#111315",hp:260});return c}),go=C.map(c=>hwqCs(c,1));_e("검은 차들을 따돌리세요","250m 넘게 벌리고 잠시 버티세요");Fe.mood="chase";let T=0;await $n(e=>{let d=Math.min(...C.map(c=>c.p.distanceTo(hwxMe())));T=d>250?T+e:0;ht.sub=d>250?`벗어나는 중 ${Math.ceil(6-T)}`:`가장 가까운 차 ${Math.round(d)}m`;if(g.car&&g.car.eng<=0)throw new qn("차가 멈췄습니다.");return T>6});go.forEach(f=>f());Fe.mood=null;_e(null);await gc(`gaon1 …숨 쉬는 거 잊고 있었어요. 고마워요.
? 이제 어디로 가죠? ;; 봉투 안에 뭐가 있어요?
gaon 정전을 '시험'이라고 부른 메일이요. 보낸 곳은 한빛에너지. 대영이 망한 뒤에 그 땅을 산 회사예요.`)}},
{t:"하얀 승합차",auto:1,async run(){await _o();await Xs("sera","카페에서 세라를 만나세요");await Oe("sera",`sera1 한빛에너지. 대표 권서린, 마흔둘. 6개월 만에 대영이 하던 사업을 절반이나 가져갔어요.
sera 시청은 다음 주에 '민간 전력망' 계약을 한대요. 정전이 두 번만 더 나면 반대할 사람이 없겠죠.
? 그래서 시험이었군. ;; 증거가 더 필요하겠네요.
sera2 한빛 승합차가 매일 같은 시간에 나가요. 어디로 가는지 아무도 몰라요.`);await Pi("차에 타세요");let s=hwqTw(),q=hwxUi(hwxMe().x,hwxMe().z,60,120),c=dl("car_van",q,{col:"#eef0f1",hp:300}),d=hwxUi(q.x,q.z,2600,4200);await qy(c,d,"하얀 승합차를 미행하세요",{v:14.5});await gc(`* 승합차는 간판 없는 창고 앞에 섰다. 안에서 낮은 진동음이 들린다.
sera3 사진 찍었어요. 저 상자들, 변압기 제어 장치예요. 병원 납품용이라고 적혀 있네요.`);hwqEv(1,"승합차 번호와 창고 위치")}},
{t:"간판 없는 창고",auto:1,async run(){await _o();await hwqNt(1);hwqArm();let b=hwqB("ware",hwxMe().x,hwxMe().z),p=hwqAt(b,"간판 없는 창고",7);await hwqTo(p,"창고로 가세요",{r:20});let Y_=hwqYd(p,4,5);Y_.forEach(q=>hwqTr(q.x,q.y,q.z,q.h));let gd=hwxGd(p.x,p.y,p.z,5,{r:11,hp:85,see:13,c1:"#2a2f36"});_e("장치의 사진을 찍으세요","경비에게 다가가지 않으면 싸우지 않아도 됩니다");let al=0;await hwxAct(Y_.map(q=>({x:q.x+Math.cos(q.h)*1.7,y:q.y,z:q.z-Math.sin(q.h)*1.7})),"제어 장치의 일련번호를 찍으세요","사진 찍기",()=>V("clink"),{r:2.4,time:.8,sub:n=>{if(gd.some(a=>a.st==="fight"))al=1;return`남은 장치 ${n}개${al?" · 들켰습니다":" · 아직 들키지 않았습니다"}`}});if(!al)hwqEv(1,"들키지 않고 찍은 일련번호 전부");await Pi("창고를 벗어나세요");let a={x:p.x,z:p.z};_e("창고에서 멀리 벗어나세요");await $n(()=>{let d=Math.hypot(hwxMe().x-a.x,hwxMe().z-a.z);ht.sub=`${Math.round(d)}/180m`;return d>180});_e(null);await gc(`* 다음 날 아침, 한 남자가 정비소로 찾아왔다.
jaeha1 이재하 검사입니다. 백도현 사건을 이어받았어요. 한빛 자료, 저한테 주시면 영장을 칠 수 있습니다.
gaon3 (작은 소리로) 너무 빨리 왔어요. 우리가 자료를 가진 걸 어떻게 알았죠?
? 검사님을 믿겠습니다. ;; 원본은 세라에게 맡기죠.
! s2_law
0| jaeha 현명한 선택입니다.
1| jaeha2 …이해합니다. 사본이라도 주세요.
1| sera1 원본은 금고에 넣어 둘게요. 신문사 금고 말고, 순자 할머니 김치냉장고요.`);let q=hwq();q.law=M.flags.s2_law}},
/* 2장 */
{t:"야간 시험 차량",auto:1,async run(){await Vi("jian",`jian 한빛이 자율 급전 차량을 시험한대. 정전 때 혼자 돌아다니며 전기를 파는 차.
jian2 뒤집어 말하면, 그 차가 정전 시간을 미리 안다는 거야. 한 대만 있으면 내가 뜯어볼게.
? 빌려 오자. ;; 훔치자는 거네.
1| jian1 말을 예쁘게 해야지.`);hwqArm();await hwxSteal("car_evs",3);let r=await Sc(hwxHack(1,5));if(r>.6)hwqEv(1,"급전 차량의 운행 예약표");await gc(`jian3 예약표에 날짜가 찍혀 있어. 다음 정전, 모레 밤 9시. 범위는… 구시가 전부. 병원까지.`)}},
{t:"신호 없는 밤",auto:1,async run(){await _o();await hwqNt(21);hwqBk=1;V("warn");await Vi("taesik",`taesik3 도윤아! 보리가 숨을 못 쉰다. 구급차가 신호 꺼진 교차로에 갇혔대. 제발.`);await Pi("차에 타세요");let h={...bi(se.taesik.x,se.taesik.z),n:"태식의 집 앞"};await hwqTo(h,"태식에게 가세요",{r:13,stop:1,t:(lr(hwxMe().x,hwxMe().z,h.x,h.z)?.len||2500)/11+50,late:"너무 늦었습니다."});let c=g.car,w=Fx("보리의 상태",c.u?.eng?120:95,"더는 차를 거칠게 몰 수 없습니다."),H=hwqHo();await hwqTo(H,"병원까지 조심해서, 빨리",{r:16,stop:1,car:1,t:(lr(hwxMe().x,hwxMe().z,H.x,H.z)?.len||2500)/12+45,late:"병원에 닿지 못했습니다.",sub:"부딪히면 아이가 힘들어합니다"});w();await gc(`* 병원 비상 발전기가 세 번 만에 켜진다.
taesik3 …고맙다. 정말로. 그 자식들, 내가 짐 나르던 부두에서 일을 꾸미고 있어. 배 이름을 안다.
+ taesik 12
gaon2 아이 하나가 죽을 뻔했는데, 저 사람들은 이걸 '시험 2차'라고 적었어요.`);hwqBk=0;hwqEv(1,"정전 때 병원 기록")}},
{t:"안전한 집",auto:1,async run(){await _o();hwqArm();let b=hwqB("house",-1400,-900,3),p=hwqAt(b,"숨은 집",4);await hwqMt("gaon",p,"숨은 집으로 가온을 찾아가세요",`gaon 창문마다 담요를 쳤어요. 어릴 때 정전되면 엄마가 촛불로 그림자놀이를 해 줬는데.
gaon1 그래서 이 일을 골랐거든요. 불 켜 주는 사람이 되고 싶어서.
? 지금도 그렇게 하고 있어요. ;; 다 끝나면 뭐 할 거예요?
1| gaon1 늦잠이요. 사흘쯤.
* 자갈 밟는 소리. 한둘이 아니다.
gaon3 도윤 씨. 뒷문이요.`);await hwqDf({x:p.x,y:p.y,z:p.z},[3,4,5],"가온을 지키세요");await gc(`gaon3 다친 데 없어요? …여기 주소, 아는 사람은 셋뿐이었어요.
? ${hwq().law===0?"검사에게도 말했었죠. ;; 우연일 수도 있어요.":"사본에 주소가 적혀 있었나. ;; 우연일 수도 있어요."}
+ gaon 10`);hwq().tr++}},
{t:"하늘로 보내는 원본",auto:1,async run(){await Vi("mujin",`mujin 원본을 땅에 두지 마라. 동부사막 비행장에 옛 동료가 있다. 통신사 서버실을 지키는 놈이지.
mujin1 네가 직접 날아라. 난 관제탑에서 잔소리나 하마.
? 비행 지도 펼게요. ;; 잔소리는 짧게요.`);bs();await xr("jet_ces");_e("이륙하세요");await U0(80);let a=hwnAp()[1];hwnSet([a]);_e("항법 표시기를 따라 동부사막으로 가세요","O를 누르면 비행 지도가 열립니다");await I1(a.x,Ue(a.x,a.z)+260,a.a.z1+2600,900,"사막 관문");await go(1,"동부사막비행장에 착륙하세요");await Ni(se.mujin);await gc(`* 사막의 서버실. 파일 하나가 네 나라의 서버로 흩어진다.
mujin1 이제 네 입을 막아도 소용없다. 그러니 막으려고 들지도 않겠지. …아마도.`);hwqEv(1,"나라 밖에 둔 사본");pi(1e7,"비행 수당")}},
/* 3장 */
{t:"한빛 그랑프리",auto:1,async run(){await Vi("haneul",`haneul2 도윤 씨, 다음 대회 후원사가 바뀌었어요. 한빛에너지요. 대표가 시상대에 직접 올라온대요.
? 시상대까지 가면 만날 수 있겠네. ;; 후원사를 거절할 순 없어요?
1| haneul 거절하면 대회가 없어져요. 대신… 이겨 주세요.`);let o=await wc(1,{grid:6,laps:3,easy:.97});if(o.pl>3){await Js();throw new qn(`${o.pl}위로 들어왔습니다. 3위 안에 들어 시상대에 올라야 합니다.`)}await hwrPod(o,1);await Js();await gc(`* 시상대 뒤편. 흰 옷의 여자가 트로피보다 도윤을 오래 본다.
seorin1 한도윤 씨. 대영은 부품값을 아꼈죠. 저는 아무것도 아끼지 않아요.
seorin 도시는 약을 먹어야 낫는데, 아무도 스스로 삼키지 않거든요. 정전이 그 물 한 컵이에요.
? 아이가 죽을 뻔했습니다. ;; 왜 저한테 그 말을 하죠?
0| seorin2 …그건 계획에 없었어요. 정말로.
1| seorin 막을 수 있는 사람이 당신뿐이니까요. 그리고 당신은 막지 않을 거예요. 값을 들으면.
seorin1 내일 밤 바다호텔로 오세요.`);pi(2e7,"대회 상금")}},
{t:"바다호텔의 밤",auto:1,async run(){await _o();await hwqNt(20);let p=hwqAt(hwqB("hotel",900,1200),"바다호텔",6);await hwqMt("seorin",p,"바다호텔로 가세요",`seorin 100억. 그리고 오늘 레이싱의 후원을 평생. 조건은 하나, 문가온을 저한테 보내 주세요.
? 거절합니다. ;; 생각할 시간을 주시죠. ;; 가온이 어디 있는지 어떻게 알았죠?
! s2_offer
0| seorin2 다들 처음엔 그래요.
1| seorin1 현명하네요. 사흘 드릴게요.
2| seorin 좋은 친구가 있거든요. 법을 아주 잘 아는.
* 서린이 돌아선 사이, 그녀의 차가 눈에 들어온다.`);let c=dl("car_lux",{x:p.x+6,y:p.y,z:p.z+2,h:p.h+1.57},{col:"#eceae4",hp:500}),q=()=>c.toW(0,0,-c.sp.M.L/2-.6,tt()),v=q();await hwxAct([{x:v.x,y:p.y,z:v.z}],"서린의 차에 위치 추적기를 붙이세요","추적기 붙이기",()=>{},{r:2,time:1.2,pose:13});hwqEv(1,"서린의 이동 경로")}},
{t:"빈 자리",auto:1,async run(){let bad=hwq().law===0;await Vi("gaon",bad?`gaon3 도윤 씨, 검사님이 보호해 준다고 해서 왔는데… 여기 이상해요. 문이 밖에서 잠겨요.
* 전화가 끊겼다.`:`gaon3 누가 따라와요. 세라 씨 쪽으로 가고 있는데 하얀 승합차가—
* 전화가 끊겼다.`);await _o();await Pi("가온을 태운 차를 쫓으세요");let q=hwxUi(hwxMe().x,hwxMe().z,90,160),c=dl("car_van",q,{col:"#eef0f1",hp:360});await f1(c,hwxUi(q.x,q.z,4200,6800),"가온을 태운 승합차를 세우세요",{body:46});let gd=hwxGd(c.p.x,c.p.y,c.p.z,3,{r:4,hp:95,all:1,see:40});_e("차에서 내려 제압하세요");hwqArm();await $n(()=>{ht.sub=`남은 상대 ${hwxUp(gd)}명`;return!hwxUp(gd)});let d=c.toW(0,0,-c.sp.M.L/2-.9,tt());await hwxAct([{x:d.x,y:c.p.y-.6,z:d.z}],"승합차 뒷문을 여세요","문 열기",()=>{},{r:2.4,time:.8});await gc(bad?`gaon3 …이재하였어요. 그 사람이 직접 문을 잠갔어요.
? 미안해요. 내가 믿자고 했어요. ;; 이제 우리끼리 끝냅시다.
0| gaon2 믿은 게 잘못은 아니에요. 속인 게 잘못이지.
0| + gaon 8
1| gaon1 네. 끝내요.`:`gaon1 올 줄 알았어요. 사실은… 반쯤만요.
gaon3 차 안에서 들었어요. '검사님이 처리하신다'고. 이재하, 그쪽 사람이에요.
+ gaon 12`);hwq().tr+=bad?0:1}},
{t:"섬의 중계기",auto:1,async run(){await Vi("jian",`jian 급전 차 부품에서 신호가 나와. 세 군데로. 전부 남동바다 비행장 근처 섬이야.
mujin 무전 중계기로군. 그걸 부수면 원격으로 불을 못 끈다.
? 날아갈게요. ;; 폭탄이 필요하겠는데.
1| jian1 상자에 넣어 뒀어. 묻지 마.`);bs();{let w=Pe();w.c4=Math.max(w.c4||0,3)}hwqArm();await xr("jet_ces");_e("이륙하세요");await U0(80);let a=hwnAp()[5];hwnSet([a]);_e("항법 표시기를 따라 남동바다로 가세요","O를 누르면 비행 지도가 열립니다");await I1(a.x,Ue(a.x,a.z)+260,a.a.z0-2400,900,"바다 관문");await go(5,"남동바다비행장에 착륙하세요");let L_=bi(a.x-260,a.z+200);await Ni({x:L_.x,z:L_.z,y:L_.y,h:0});let P=hwqYd({x:L_.x,z:L_.z,y:L_.y,h:0},3,16);P.length||P.push({...L_,h:0});let gd=hwxGd(L_.x,L_.y,L_.z,5,{r:16,hp:95,see:22,c1:"#30363d"});P.forEach(q=>hwqTr(q.x,q.y,q.z,q.h));let k=0;await hwxAct(P.map(q=>({x:q.x+Math.cos(q.h)*1.7,y:q.y,z:q.z-Math.sin(q.h)*1.7,q})),"중계기에 폭탄을 붙이세요","폭탄 붙이기",()=>{k++},{r:2.6,time:1.3,sub:n=>`남은 중계기 ${n}개 · 경비 ${hwxUp(gd)}명`});_e("멀리 떨어지세요");await $n(()=>P.every(q=>Math.hypot(q.x-S.p.x,q.z-S.p.z)>14));V("boom",S.p);g.shake=1.8;for(let q of P)for(let i=0;i<18;i++)hn(tt(q.x,q.y+1,q.z),tt(_(-4,4),_(1,7),_(-4,4)),1,1.6,i%2?1:2,2);await ls(900);await wn(()=>{hwxClr();let t=se.jian;S.p.set(t.x+3,t.y+.1,t.z+3);Hs(S.p.x,S.p.y,S.p.z,!0);g.warm=g.t+2});await gc(`jian1 신호가 끊겼어. 이제 불을 끄려면 직접 스위치를 내려야 해.
gaon2 그럼 다음은… 중앙 변전소예요. 사람을 보낼 거예요.`)}},
/* 4장 */
{t:"두 번째 정전",auto:1,async run(){await _o();await hwqNt(21);hwqArm();hwqBk=1;V("warn");await Vi("gaon",`gaon3 세 군데가 한꺼번에 내려갔어요! 제가 원격으로 순서를 알려 줄게요. 서부, 항만, 중앙. 순서가 틀리면 전부 타요.
gaon2 병원 발전기는 25분 버텨요.`);await Pi("차에 타세요");let T=0,O=[1,2,0];for(let k=0;k<3;k++){let p=hwqPw(O[k]),len=lr(hwxMe().x,hwxMe().z,p.x,p.z)?.len||3e3;await hwqTo(p,`${p.n}로 가세요`,{r:13,t:len/10+70,late:"병원 발전기가 멈췄습니다."});let[y]=hwqYd(p,1,5);y||(y=p);hwqTr(y.x,y.y,y.z,y.h||0);let gd=k?hwxGd(p.x,p.y,p.z,2+k,{r:9,hp:90,see:18}):[];await hwxAct([{x:y.x+Math.cos(y.h||0)*1.7,y:y.y,z:y.z-Math.sin(y.h||0)*1.7}],"차단기를 올리세요","차단기 열기",()=>{},{r:2.7,time:.7,sub:()=>gd.length?`한빛 직원 ${hwxUp(gd)}명`:""});let r=await Sc(hwxHack(1.5,4+k));if(!r)throw new qn("차단기가 타 버렸습니다.");V("ok");ot(`${p.n} 복구. ${2-k?`남은 곳 ${2-k}`:""}`);hwxClr()}hwqBk=0;await gc(`* 구시가부터, 한 블록씩, 불이 돌아온다. 누군가 창문을 열고 박수를 친다.
sunja1 도윤아! 우리 집 불 들어왔다!
gaon1 보여요? 저거… 우리가 켠 거예요.
+ sunja 6
+ gaon 10`);M.rep=Math.min(100,(M.rep||0)+10)}},
{t:"배터리 트럭",auto:1,async run(){await _o();await Vi("taesik",`taesik 부두에 한빛 배터리 트럭이 있다. 병원 세 곳을 열흘 돌릴 양이야. 내 옛날 열쇠가 아직 맞더라.
? 몰고 나올게요. ;; 같이 가요.
1| taesik1 문은 내가 연다. 운전은 네가 해라.`);hwqArm();let p={..._D()};await hwqTo(p,"부두로 가세요",{r:40});let q=hwxUi(p.x,p.z,20,70),t=dl("car_trk",q,{col:"#e9ecee",hp:420});t.on=!0;let gd=hwxGd(q.x,q.y,q.z,4,{r:9,hp:95,see:20});_e("배터리 트럭에 타세요","경비를 제압하거나 피하세요");ht.marks=[{x:t.p.x,z:t.p.z,c:"#1d6a4c",far:1}];await $n(()=>g.car===t);ht.marks=[];Sn(2.6,"트럭 절도",{force:1});let H=hwqHo(),bd=yr(()=>{if(t.eng<=0)throw new qn("트럭이 멈췄습니다.");ht.sub=`배터리 ${Math.round(t.body)}%`});await hwqTo(H,"트럭을 병원까지 몰고 가세요",{r:20,car:1});bd();if(g.car!==t)throw new qn("트럭을 두고 왔습니다.");bs();await gc(`minseok 도윤 씨. 제가 못 본 걸로 하겠습니다. 다만 저 트럭, 압수물 목록엔 '병원 기증'이라고 적혀 있네요.
minseok1 오타는 못 고칩니다.
+ minseok 8`);hwqEv(1,"병원에 남은 배터리와 출고증")}},
{t:"현장지원실장",auto:1,async run(){await _o();await hwqNt(2);hwqArm();let b=hwqB("ware",900,2600,2),p=hwqAt(b,"폐창고",7);await Vi("cheol",`cheol 한도윤. 혼자 와라. 세라 기자 사무실 앞에 내 사람이 있다.
? 간다. 거기 있어. ;; 그 사람들 이름은 알고 시키는 거냐?
1| cheol …말이 많군.`);await hwqTo(p,"폐창고로 가세요",{r:22});let gd=hwxGd(p.x,p.y,p.z,4,{r:10,hp:95,all:1,see:30}),B_=hwxGd(p.x,p.y,p.z,1,{r:3,hp:420,all:1,see:30,c1:"#1a1c1f"})[0];B_.boss=1;Ot(B_,"여기까지다.");let m={x:0,z:0,c:"#c8503f",far:1};ht.marks=[m];_e("구철을 쓰러뜨리세요");let half=0;await $n(()=>{m.x=B_.p.x;m.z=B_.p.z;if(!half&&B_.hp<210){half=1;Ot(B_,"다 나와!");for(let a of hwxGd(p.x,p.y,p.z,3,{r:14,hp:85,all:1,see:60}))_i(a)}ht.sub=`구철 ${Math.max(0,Math.round(B_.hp/4.2))}%`;return!hwxUp([B_])});ht.marks=[];await gc(`cheol3 …끝내라. 서린은 어차피 날 버린다.
* 구철의 주머니에서 낡은 전기 기사 자격증이 떨어진다. 해원전력, 1998년.
cheol 나도 불 켜는 일을 했었다. 태풍 때 전봇대에서 동료를 잃고, 회사는 우리 탓이라고 했지.
? 민석 형사에게 넘긴다. ;; 법정에서 말해 준다면, 도망갈 시간을 주지.
! s2_cheol
0| cheol2 그래. 그게 맞지.
1| cheol3 …하루만 다오. 반드시 간다.`);hwq().ch=M.flags.s2_cheol}},
{t:"검사의 방",auto:1,async run(){await _o();await Vi("sera",`sera2 이재하가 오늘 밤 해외로 나가요. 가방 하나만 들고. 그 안에 한빛이 준 돈의 장부가 있을 거예요.
? 공항 가기 전에 잡죠. ;; 가방만 바꿔치기할 수 있을까요?`);await Pi("차에 타세요");let q=hwxUi(hwxMe().x,hwxMe().z,90,170),c=dl("car_drg",q,{col:"#20242b",hp:340});await f1(c,{x:En[0].x-300,z:(En[0].z0+En[0].z1)/2},"이재하의 차를 세우세요",{body:50});await hwqCt([c.p,hwxMe()],`jaeha3 …당신은 몰라. 이 도시에서 옳은 일을 하려면 얼마가 드는지.
? 얼마 받았습니까. ;; 가온 씨 문은 왜 밖에서 잠갔습니까.
jaeha2 처음엔 정보만 달라고 했어. 처음엔 다 그래.
jaeha 가방 가져가. 그리고… 서린의 대표실 금고에 진짜 계약서가 있어. 비밀번호는 정전이 처음 난 날짜.`,{sh:[[c.h+1.2,5.5,1.7,1.1,.05],[c.h-1.0,4.6,1.5,1.0,-.04]]});hwqEv(2,"이재하의 장부")}},
/* 5장 */
{t:"한빛타워",auto:1,async run(){await _o();await hwqNt(23);hwqArm();let p=hwqTw(),o=p.b;await hwqTo(p,"한빛타워로 가세요",{r:10,foot:1});_e("문으로 걸어 들어가세요");await $n(()=>{let[a,c]=Pn(o,S.p.x,S.p.z);return Math.abs(a)<o.w/2-.4&&Math.abs(c)<o.d/2-.4||g.inside});await ls(500);let y=S.p.y,gd=hwxGd(S.p.x+Math.sin(S.h)*7,y,S.p.z+Math.cos(S.h)*7,3,{r:3,inn:1,hp:110,all:1,see:30});_e("경비를 제압하세요");await $n(()=>{ht.sub=`남은 경비 ${hwxUp(gd)}명`;return!hwxUp(gd)});let vx=S.p.x+Math.sin(S.h)*2.4,vz=S.p.z+Math.cos(S.h)*2.4;for(let k=0;k<20&&Un(vx,y+.9,vz,.7);k++){vx=S.p.x+_(-4,4);vz=S.p.z+_(-4,4)}hwxBx(1.1,1.4,.8,"#4d565e",vx,y,vz,S.h,{m:{metalness:.85,roughness:.3}});await hwxAct([{x:vx,y,z:vz}],"금고를 여세요","금고 열기",()=>{},{r:2.6,time:.8});let r=await Sc(hwxHack(1,6));if(!r)throw new qn("금고가 잠겼습니다.");hwqEv(1,"민간 전력망 이면 계약서");await gc(`* 계약서 마지막 장. '정전 3차: 전 도시, 72시간.' 날짜는 내일이다.
gaon3 (무전) 72시간이면… 병원도, 정수장도 못 버텨요.
seorin1 (방송) 거기 있는 거 알아요. 읽었으면 이해했겠죠. 사흘이면 이 도시는 영원히 저한테 고마워할 거예요.`);await _o("건물 밖으로 나가세요");await Pi("차로 빠져나가세요");await q5(3,"한빛타워 침입")}},
{t:"마지막 비행",auto:1,async run(){await Vi("mujin",`mujin2 서린이 부른 전투기 두 대가 떴다. 통신 위성 접시를 노린다. 그게 부서지면 세라 방송이 못 나간다.
mujin3 …이번엔 내가 못 난다. 눈이 예전 같지 않아. 부탁한다.
? 제가 갈게요, 교관님. ;; 관제탑에서 봐 주세요. 그거면 돼요.
+ mujin 8`);bs();await xr("jet_kf");_e("이륙하세요");await U0(150);let p=Zt.me.p;for(let i=0;i<2;i++)zy("jet_su",p.x+3200*(i?1:-1),900+i*200,p.z-4200,0,Math.min(2,1+i),{foe:!0});await C1(null,"전투기를 막으세요");await Ni(se.mujin);await gc(`mujin1 …봤다. 처음부터 끝까지. 잘 배웠구나.`);pi(3e7,"영공 방어 수당")}},
{t:"불 꺼진 방송국",auto:1,async run(){await _o();await hwqNt(20);hwqArm();hwqBk=1;V("warn");let p=hwqAt(hwqB("tw_step",900,1000),"해원일보 옥외 방송차",7);await hwqTo(p,"세라의 방송차를 지키러 가세요",{r:10,foot:1});let v=hwxGet("car_van",{x:p.x+4,y:p.y+.5,z:p.z+2,h:p.h},"#1d6a4c");await hwqCt([S.p,v.p],`sera2 72시간 정전이 시작됐어요. 방송차 배터리로 12분. 그 안에 계약서를 전부 읽을 거예요.
gaon 제가 변전소 쪽을 붙잡고 있을게요. 도윤 씨는 여기요.
? 한 줄도 끊기지 않게 할게요. ;; 천천히 읽어요.`);let T=0;let off=yr(e=>{T+=e;v.fire=0;if(v.body<30||v.eng<20)throw new qn("방송차가 부서졌습니다.")});await hwqDf({x:p.x,y:p.y,z:p.z},[4,5,5,6],"방송이 끝날 때까지 지키세요");off();let q=hwq(),d=q.ev>=9;await gc(`sera1 …이상입니다. 해원일보 윤세라였습니다.
* 어둠 속에서 휴대전화 불빛이 하나둘 켜진다. 다들 듣고 있었다.
${q.ch===1?"cheol (방송에 연결된 목소리) 구철이라고 합니다. 첫 번째 정전 스위치는 제가 내렸습니다. 이름을 전부 말하겠습니다.":"minseok (무전) 구철이 진술을 시작했습니다. 늦었지만, 전부요."}
seorin3 (전화) 한도윤 씨. 마지막 거래예요. 비상 해제 암호를 드릴게요. 대신 제 이름은 빼 주세요.
? 암호를 받고 이름을 뺀다. 지금 당장 불부터 켠다. ;; 거절한다. 끝까지 쫓아가서 법정에 세운다.${d?" ;; 가온이 이미 암호를 풀었다. (증거가 충분하다)":""}
! s2_end`);q.end=M.flags.s2_end;hwqBk=0}},
{t:"잔불",auto:1,async run(){let q=hwq(),E=q.end??1;if(E!==0){hwqBk=1;await _o();await Pi("차에 타세요");let a=hwxUi(hwxMe().x,hwxMe().z,90,170),c=dl("car_lux",a,{col:"#eceae4",hp:520}),es=[0,1].map(i=>{let w=hwxUi(a.x,a.z,20,60),k=dl("car_suv",w,{col:"#111315",hp:260});return k}),go=es.map(k=>hwqCs(k));await f1(c,hwxUi(a.x,a.z,6500,9500),"권서린의 차를 세우세요",{body:46});go.forEach(f=>f());await hwqCt([c.p,hwxMe()],`seorin3 …사흘만 참았으면, 아무도 다치지 않는 도시가 됐을 텐데.
? 보리라는 아이 이름을 아십니까. ;; 불을 끄고 고맙다는 말을 들으려고 했군요.
0| seorin2 …들었어요. 매일 밤 그 이름을 들어요.
1| seorin3 고맙다는 말은, 한 번도 못 들었네요.`,{sh:[[c.h+1.2,5.5,1.7,1.1,.05],[c.h-1.0,4.6,1.5,1.0,-.04]]});hwqBk=0}
 let G=ra("gaon")>=20||q.tr>=2,k=E===0?"C":E===2&&G?"D":q.ch===1&&q.ev>=7?"A":"B",ED_={A:["새벽 급전",`* 불은 새벽 5시 12분에 돌아왔다. 구철은 약속한 하루 뒤, 제 발로 법정에 걸어 들어왔다.
minseok1 사람은 가끔 약속을 지킵니다. 그래서 이 일을 못 그만두죠.
gaon1 전력망은 시민 조합이 맡기로 했어요. 관제실 자리도… 돌아왔고요.
? 늦잠은요? ;; 축하해요, 기사님.
gaon1 내일요. 오늘은 불 켜진 거 좀 더 보고요.`],B:["긴 재판",`* 권서린은 구속됐지만, 재판은 길어졌다. 빠진 이름이 몇 개 있었다.
sera 기사는 계속 쓸 거예요. 한 줄씩이라도.
gaon 관제실로 돌아가요. 이번엔 접속 기록, 제가 매일 볼 거예요.
? 필요하면 언제든 불러요. ;; 끝난 게 아니군요.`],C:["조용한 거래",`* 암호 여섯 자리. 도시는 그날 밤 바로 켜졌다. 병원도, 정수장도 무사했다.
* 아침 뉴스에는 '원인 불명의 설비 사고'라고 나왔다. 권서린의 이름은 어디에도 없었다.
gaon3 …이해해요. 사람을 먼저 살린 거니까. 그런데 저는, 다시는 그 관제실에 못 앉겠어요.
? 미안해요. ;; 언젠가 제가 되돌려 놓을게요.
* 가온은 북쪽 마을로 떠났다. 작은 풍력 발전기가 있는 곳이라고 했다.`],D:["모두의 불",`* 가온이 암호를 푼 것은 서린의 전화가 오기 4분 전이었다.
gaon1 첫 정전 날짜가 아니었어요. 회사가 처음 세워진 날도 아니고. 서린 씨가 어릴 때 살던 동네, 태풍으로 사흘 불이 꺼졌던 날이었어요.
seorin3 …그걸 어떻게.
gaon 저도 그날 거기 있었거든요. 엄마가 촛불로 그림자놀이를 해 줬어요.
* 서린은 스스로 진술서에 서명했다. 빠진 이름은 하나도 없었다.
sunja1 다들 왔으면 앉아라. 오늘은 내가 산다. …원래도 내가 했지만.
? 잘 먹겠습니다! ;; 가온 씨도 앉아요.
+ gaon 20
+ sunja 10`]}[k];Fe.mood="story";await gc(ED_[1]);Fe.mood=null;let pay={A:35e7,B:25e7,C:6e8,D:5e8}[k];An(pay,"story",`두 번째 이야기: ${ED_[0]}`,!1);cf("DY",.02,k==="C"?"해원 정전 사태, 원인 불명으로 종결":"한빛에너지 권서린 대표 구속… 전력망은 시민의 손으로");q.done=1;(q.ends||=[]).includes(k)||q.ends.push(k);await new Promise(n=>Lt({title:"잔불",sub:`결말 ${"ABCD".indexOf(k)+1}/4 · ${ED_[0]}`,noBack:1,items:[{t:"계속 살아가기",act:()=>{qt();n()}}],pane:()=>`<h3>당신이 켠 불</h3>${ho([["모은 증거",`${q.ev}개`],["가온의 신뢰",`${ra("gaon")}`],["구철",q.ch===1?"약속을 지켰다":"진술했다"],["본 결말",`${q.ends.length}/4`]])}<p>할 일의 '두 번째 이야기'에서 장을 골라 다시 고르면 다른 결말을 볼 수 있습니다.</p>`}))}}];
HWQ.forEach((q,i)=>{q.s2=i;let c=hwqCh.filter(a=>a<=i).length-1;q.sub=`잔불 ${c+1}장 ${hwqTd[c]}`;q.end=()=>{hwqBk=0;hwxClr();let s=hwq();s.i=Math.max(s.i,i+1);s.i=i+1;s.t=M.played;Ii();V("chapter");ot("자동으로 저장했습니다.");let n=hwqCh.indexOf(i+1);n>0&&setTimeout(()=>Ee(`잔불 ${n+1}장`,hwqTd[n]),4200);i+1<HWQ.length&&setTimeout(()=>ot(`다음 이야기: ${HWQ[i+1].t}. 할 일에서 이어 갈 수 있습니다.`),7e3)};q.quit=()=>{hwqBk=0;hwxClr();document.body.classList.remove("hwqc")}});
/* 추격해 오는 차: 길을 따라 나를 쫓는다 */
function hwqCs(c,nt){let T=0,f=null;c.on=!0;return yr(e=>{T-=e;if(c.eng<=0||c.fire>0){c.thr=0;c.brkI=1;c.step(e);return}let me=hwxMe(),dx=me.x-c.p.x,dz=me.z-c.p.z,d=Math.hypot(dx,dz);if(d>420&&!nt){let q=hwxUi(me.x,me.z,120,200);q&&(c.p.set(q.x,q.y+c.sp.cg+.1,q.z),c.v.set(0,0,0),c.q.setFromAxisAngle(tt(0,1,0),q.h));return}let tx=me.x,tz=me.z;if(d>45){if(T<0||!f){T=1.2;let r=lr(c.p.x,c.p.z,me.x,me.z);f=r?.P||null}if(f){let k=0,b=1e9;f.forEach((p,i)=>{let D=(p[0]-c.p.x)**2+(p[1]-c.p.z)**2;D<b&&(b=D,k=i)});let q=f[Math.min(f.length-1,k+2)];tx=q[0];tz=q[1]}}let a=ke(Math.atan2(tx-c.p.x,tz-c.p.z)-c.h),v=c.v.length(),vt=Math.abs(a)>.7?11:d<30?Math.min(34,22+d*.4):36;c.st=F(-a*1.8,-1,1);c.thr=v<vt?1:0;c.brkI=v>vt+4?.6:0;c.hb=0;c.gear=Math.max(1,c.gear||1);c.stuck=v<1.5?(c.stuck||0)+e:0;if(c.stuck>3&&!nt){c.stuck=0;let q=hwxUi(me.x,me.z,70,140);q&&(c.p.set(q.x,q.y+c.sp.cg+.1,q.z),c.q.setFromAxisAngle(tt(0,1,0),q.h),c.v.set(0,0,0))}c.step(e)})}
var hwqOk=()=>M.flags.done||M.cheat||hwq().i>0;
function hwqGo(i){if(Xt.on)return ot("지금 하는 일을 먼저 마치세요.",1);if(g.track||g.mode==="jet")return ot("땅에 내려온 뒤에 시작하세요.",1);qt();Dc(()=>Mi(HWQ[i]))}
function hwqMenu(){let s=hwq(),n=HWQ[s.i],c=hwqCh.filter(a=>a<=s.i).length-1;Lt({title:"두 번째 이야기: 잔불",sub:n?`${c+1}장 ${hwqTd[c]} · ${s.i}/${HWQ.length} · 증거 ${s.ev}개`:`이야기를 마쳤습니다 · 결말 ${(s.ends||[]).length}/4`,items:()=>[n&&{t:n.t,d:"바로 시작합니다",r:s.i?"이어서":"시작",act:()=>hwqGo(s.i)},{h:"장 고르기"},...hwqTd.map((t,k)=>({t:`${k+1}장 ${t}`,d:s.done?"그때로 돌아가 다르게 고를 수 있습니다":"",r:s.i>=(hwqCh[k+1]??HWQ.length)?"마침":s.i>=hwqCh[k]?"진행 중":"잠김",off:!(s.done||M.cheat)||s.i<hwqCh[k]&&!M.cheat&&!s.done,why:"이야기를 한 번 끝내면 장을 골라 다시 할 수 있습니다.",act:()=>{if(k===0)s.ev=0,s.tr=0,s.evs={};s.i=hwqCh[k];hwqMenu()}}))].filter(Boolean),pane:()=>`<h3>줄거리</h3><p>백도현이 잡힌 지 반년. 어느 밤 해원시의 불이 한꺼번에 꺼집니다. 고장이 아니라 누군가 끈 것이었습니다.</p><h3>지나온 이야기</h3><p>${HWQ.slice(0,s.i).slice(-8).map(q=>q.t).join("<br>")||"아직 시작하지 않았습니다."}</p>`})}
