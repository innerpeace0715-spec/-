/* ===== 공터 연습장: 잃는 것 없이 전부 해 본다 =====
 들어올 때 기록을 통째로 떠 두고, 나갈 때 그대로 되돌린다. 연습장에서 쓴 돈·총·차·별은 남지 않는다 */
var hxt={on:0,G:null,T:[],sig:0,snap:null},hxtO=()=>{let o=Zi.lot||[-2125,15.8,7900];return{x:o[0],y:o[1]+.02,z:o[2]}};
{let o=Ii;Ii=()=>hxt.on?1:o()}
var hxtP=(x,z)=>{let o=hxtO();return{x:o.x+x,y:o.y,z:o.z+z}};
/* 지금 쓰는 조작에 맞는 이름 */
var hxtK=k=>{let T=B.src==="touch"||B.touch&&B.src!=="key"&&B.src!=="pad",P=B.src==="pad",q={mv:["WASD","왼쪽 스틱","왼쪽 동그라미"],lk:["마우스","오른쪽 스틱","화면 끌기"],run:["Shift","왼쪽 스틱 누르기","달리기"],jmp:["Space","RB","점프"],vw:["V","보기 버튼","시점"],use:["E","X","가운데 초록 버튼"],car:["F","Y","초록 버튼"],ph:["P","십자키 아래","폰"],map:["M","십자키 위","지도"],go:["W","RT","가속"],br:["S","LT","감속"],st:["A·D","왼쪽 스틱","핸들"],dr:["Space","A","드리프트"],tn:["Shift","B","급회전"],bo:["Q","RB","부스터"],hn:["H","L3","경적"],aim:["마우스 오른쪽","LT","조준"],fr:["마우스 왼쪽","RT","쏘기"],rl:["R","X","장전"],wp:["K","십자키 오른쪽 길게","무기 이름 길게"],am:["U","무기 고르며 X","총탄"],at:["마우스 왼쪽","RT","휘두르기"],gd:["마우스 오른쪽","LT","막기"],pr:["Space","A","점프"],me:["Esc","메뉴 버튼","메뉴"]}[k];return q?q[T?2:P?1:0]:k};
function hxtTex(){let c=document.createElement("canvas");c.width=c.height=2048;let o=c.getContext("2d"),k=2048/230;o.fillStyle="#5d6064";o.fillRect(0,0,2048,2048);let r=Xl(991);for(let i=0;i<26000;i++){let v=70+r()*50|0;o.fillStyle=`rgba(${v},${v},${v+3},.35)`;o.fillRect(r()*2048,r()*2048,1+r()*3,1+r()*3)}for(let i=0;i<46;i++){o.strokeStyle="rgba(40,42,45,.5)";o.lineWidth=1+r()*1.5;o.beginPath();let x=r()*2048,y=r()*2048;o.moveTo(x,y);for(let j=0;j<7;j++)o.lineTo(x+=(r()-.5)*130,y+=(r()-.5)*130);o.stroke()}
 let X=x=>1024+x*k,Z=z=>1024+z*k,R=(x,z,w,d,q)=>{o.fillStyle=q;o.fillRect(X(x-w/2),Z(z-d/2),w*k,d*k)};o.strokeStyle="#e9e7de";o.lineWidth=.3*k;o.strokeRect(X(-108),Z(-108),216*k,216*k);
 for(let i=0;i<9;i++)R(-96+i*3.4,96,.14,6,"#e9e7de");for(let i=0;i<26;i++)R(-40+i*6,-2,3,.16,"#e8b52e");R(20,-60,60,.16,"#e9e7de");R(20,-76,60,.16,"#e9e7de");R(62,-68,.6,16,"#f4f3ec");for(let i=0;i<8;i++)R(66,-75+i*2,2.6,.9,"#f4f3ec");
 for(let i=0;i<5;i++){R(80,20+i*10,30,.12,"#e9e7de")}o.textAlign="center";o.textBaseline="middle";o.font=`900 ${7*k}px PretendardHW,sans-serif`;o.fillStyle="rgba(240,238,228,.82)";o.save();o.translate(X(0),Z(70));o.fillText("연습장",0,0);o.restore();let t=new N.CanvasTexture(c);t.colorSpace=N.SRGBColorSpace;t.anisotropy=8;return t}
function hxtBuild(){if(hxt.G)return;let o=hxtO(),G=hxt.G=new N.Group,m=new N.Mesh(new N.PlaneGeometry(230,230).rotateX(-Math.PI/2),new N.MeshStandardMaterial({map:hxtTex(),roughness:.95}));m.position.set(o.x,o.y+.015,o.z);m.receiveShadow=!0;G.add(m);
 let bx=(w,h,d,c,x,y,z,ry=0,q)=>{let e=new N.Mesh(new N.BoxGeometry(w,h,d),hwxMt(c,q));e.position.set(o.x+x,o.y+y,o.z+z);e.rotation.y=ry;e.castShadow=e.receiveShadow=!0;G.add(e);return e};
 for(let i=0;i<27;i++)for(let s of[-1,1])bx(7.6,.8,.22,i%2?"#c8432e":"#eceae2",-104+i*8,.4,s*112);for(let i=0;i<27;i++)for(let s of[-1,1])bx(.22,.8,7.6,i%2?"#c8432e":"#eceae2",s*112,.4,-104+i*8);
 /* 안내판 */
 for(let[t,x,z,ry]of hxtSg){let c=document.createElement("canvas");c.width=512;c.height=160;let q=c.getContext("2d");q.fillStyle="#12614a";q.fillRect(0,0,512,160);q.strokeStyle="#fff";q.lineWidth=8;q.strokeRect(8,8,496,144);q.fillStyle="#fff";q.font="800 74px PretendardHW,sans-serif";q.textAlign="center";q.textBaseline="middle";q.fillText(t,256,86);let T=new N.CanvasTexture(c);T.colorSpace=N.SRGBColorSpace;let e=new N.Mesh(new N.BoxGeometry(4.2,1.3,.12),[0,0,0,0,1,0].map(k=>k?new N.MeshStandardMaterial({map:T,roughness:.6}):hwxMt("#0d4636")));e.position.set(o.x+x,o.y+2.6,o.z+z);e.rotation.y=ry;e.castShadow=!0;G.add(e);for(let s of[-1.7,1.7])bx(.1,2.1,.1,"#8b9298",x+s*Math.cos(ry),1.02,z-s*Math.sin(ry))}
 /* 총 탁자와 신호등 */
 bx(4.4,.08,1.1,"#6b4a2e",-62,.92,-26);for(let s of[-2,2])for(let r of[-.42,.42])bx(.09,.9,.09,"#4a3320",-62+s,.45,-26+r);bx(.16,5.4,.16,"#5c646a",62.6,2.7,-58.5);bx(6.4,.14,.14,"#5c646a",62.6,5.3,-61.8,Math.PI/2);bx(.34,1.2,.42,"#1b1f22",62.6,4.9,-66);
 hxt.L=[0,1,2].map(i=>{let e=new N.Mesh(new N.SphereGeometry(.15,16,12),new N.MeshBasicMaterial({color:"#333"}));e.position.set(o.x+62.4,o.y+5.26-i*.36,o.z-66);G.add(e);return e});
 /* 과녁 다섯 */
 let tc=document.createElement("canvas");tc.width=tc.height=256;let q=tc.getContext("2d");for(let[r,c]of[[126,"#f4f2ea"],[100,"#20242a"],[72,"#f4f2ea"],[46,"#c8281e"],[18,"#ffd23a"]]){q.fillStyle=c;q.beginPath();q.arc(128,128,r,0,7);q.fill()}let T=new N.CanvasTexture(tc);T.colorSpace=N.SRGBColorSpace;hxt.T=[[-74,-46],[-68,-52],[-62,-48],[-56,-56],[-50,-50]].map(([x,z],i)=>{let g_=new N.Group,e=new N.Mesh(new N.CylinderGeometry(.55,.55,.06,28).rotateX(Math.PI/2),[hwxMt("#8a8f94"),new N.MeshStandardMaterial({map:T}),new N.MeshStandardMaterial({map:T})]);e.position.y=1.5;e.castShadow=!0;g_.add(e);let l=new N.Mesh(new N.BoxGeometry(.07,1.5,.07),hwxMt("#6d737a"));l.position.y=.75;g_.add(l);g_.position.set(o.x+x,o.y,o.z+z);G.add(g_);return{g:g_,x:o.x+x,z:o.z+z,y:o.y+1.5,dn:0}});
 g.scene.add(G)}
var hxtSg=[["걷기",0,52,0],["휴대전화",-30,30,.5],["운전",30,30,-.5],["신호",74,-58,-1.57],["사격",-62,-30,0],["맨손 싸움",-86,10,1.57],["경찰",0,-60,0],["낙하산",0,-96,0]];
/* 매 화면: 멀면 감추고, 신호와 과녁을 움직인다 */
function hxtDraw(e){let o=hxtO(),d=Math.hypot(S.p.x-o.x,S.p.z-o.z);if(d<900&&!hxt.G&&g.state==="play")hxtBuild();if(!hxt.G)return;hxt.G.visible=d<1400&&!g.inside&&!g.track;if(d>400)return;hxt.sig=(g.t%16)<8?0:(g.t%16)<14?2:1;hxt.L.forEach((m,i)=>m.material.color.set(hxt.sig===i?["#ff3b2e","#ffb62e","#3ae07a"][i]:"#26292c"));
 for(let t of hxt.T){t.dn=Math.max(0,t.dn-e);t.a=Vt(t.a||0,t.dn>0?-1.5:0,9,e);t.g.rotation.x=t.a}
 if(S.fireT>0&&!hxt.f&&g.mode==="foot"){hxt.f=1;hxtHit()}else if(!(S.fireT>0))hxt.f=0;hxt.fT=(hxt.fT||0)-e;if(hxt.fT<0&&S.fireT>0){hxt.fT=.09;hxtHit()}}
function hxtHit(){hwxDir(uo);let c=g.cam.position;for(let t of hxt.T){if(t.dn>0)continue;let v=tt(t.x-c.x,t.y-c.y,t.z-c.z),k=v.dot(uo);if(k<1)continue;let q=v.addScaledVector(uo,-k).length();if(q<.62){t.dn=3.4;hxt.hit=(hxt.hit||0)+1;V("clink",{x:t.x,y:t.y,z:t.z});break}}}
/* ----- 한 단계 ----- */
var hxtJ=s=>s.replace(/(.)~(을|로)/g,(m,c,j)=>{let k=c.charCodeAt(0)-44032,b=k>=0&&k<11172?k%28:/[mn]/i.test(c)?1:/[lr]/i.test(c)?8:0;return c+(j==="을"?b?"을":"를":b&&b!==8?"으로":"로")});
/* 메뉴나 지도가 열려 시간이 멈춘 동안에도 확인한다 */
async function hxtV(t,sub,ok){t=hxtJ(t);sub=hxtJ(sub);_e(t,sub);let q=0,h=setInterval(()=>{try{ok()&&(q=1)}catch{}},90);try{await $n(()=>q)}finally{clearInterval(h)}V("cp");_e(null)}
async function hxtS(t,sub,ok){t=hxtJ(t);sub=hxtJ(sub);_e(t,sub);await $n(e=>ok(e));V("cp");_e(null)}
var hxtGo=(x,z,t,o={})=>Ci({...hxtP(x,z),n:o.n||"표시한 곳"},hxtJ(t),{r:o.r||3,foot:1,...o,sub:o.sub&&hxtJ(o.sub)});
var hxtSay=t=>Oe(null,hxtJ(t.trim()));
var hxtCar=async(m,x,z,h)=>{let p=hxtP(x,z),c=dl(m,{...p,h},{col:"#2f6a86"});c.on=!0;c.hxd=1;return c};
/* 연습 과정: [이름, 한 줄, 몇 분, 할 일] */
var hxtL=[
["걷기와 시점","걷고, 뛰고, 뛰어오르고, 시점을 바꿉니다",async()=>{
 await hxtSay(`jian1 여기 공터야. 넘어져도, 차를 부숴도, 돈을 다 써도 나가면 원래대로 돌아가.
doyun1 그럼 마음껏 틀려도 되겠네.
jian 그러라고 만든 데니까. 저기 표시까지 걸어가 봐.`);
 await hxtGo(0,34,`${hxtK("mv")}~로 걸어 표시까지 가세요`,{sub:`${hxtK("lk")}~로 둘러봅니다`});let T=0;
 await hxtS(`${hxtK("run")}~을 누르고 뛰어 보세요`,"오래 뛰면 숨이 차서 느려집니다",e=>(T+=Math.hypot(S.v.x,S.v.z)>3.6?e:0)>1.6);
 await hxtS(`${hxtK("jmp")}~로 뛰어오르세요`,"난간과 낮은 담은 넘을 수 있습니다",()=>!S.gr&&S.v.y>.5);let m=yt.mode;
 await hxtS(`${hxtK("vw")}~로 시점을 바꾸세요`,"멀리, 가까이, 1인칭을 차례로 오갑니다",()=>yt.mode!==m)}],
["말 걸기와 물건","사람과 물건은 가까이 가면 버튼이 뜹니다",async()=>{
 await P0({...hxtP(3,60),n:"지안"},"지안에게 다가가 말을 거세요","말 걸기",{r:3.4});
 await hxtSay(`jian 사람은 대부분 말을 걸 수 있어. 고르는 말에 따라 친해지기도 하고 서먹해지기도 해.
? 그럼 잘 골라야겠네. ;; 아무 말이나 해도 되지?
0| jian1 우리 사이는 좀 막 해도 돼.
1| jian2 되긴 하는데, 나중에 전화 안 받을 수도 있다.
jian 자판기, 벤치, 우체통, 소화전, 게시판 전단도 전부 만질 수 있어. 건물은 문 앞까지 걸어가면 저절로 들어가지고.
jian 엘리베이터는 타서 층을 고르면 진짜로 움직여.`)}],
["몸 상태","배고픔, 수분, 피로, 기분, 청결을 관리합니다",async()=>{M.food=16;M.water=22;M.energy=30;M.bag||={};M.bag.sand=2;M.bag.kim=(M.bag.kim||0);
 await hxtSay(`jian 화면 구석에 다섯 가지가 보일 거야. 지금 일부러 낮춰 놨어.
* 식사와 수분이 바닥나면 체력이 줄고, 피로가 바닥나면 달리지 못합니다. 기분은 대화와 일의 결과에, 청결은 사람들의 반응에 영향을 줍니다.
jian 먹을 건 편의점, 식당, 자판기에서 사고, 피로는 집 침대에서 자면 풀려. 씻는 건 욕실.`);
 await hxtS("휴대전화의 가방에서 샌드위치를 드세요",`${hxtK("ph")} → 가방 → 샌드위치`,()=>M.food>36);ot("배가 찼습니다. 이렇게 관리하면 됩니다.")}],
["휴대전화","모든 기능이 여기에 모여 있습니다",async()=>{
 await hxtV("휴대전화를 열어 훑어보고 닫으세요",`${hxtK("ph")} · 아이콘마다 기능이 하나씩 있습니다`,()=>dc.length>0&&g.ui);
 await hxtTour("휴대전화 둘러보기",hxgA.filter(e=>e.c==="휴대전화"))}],
["지도와 느낌표","가야 할 곳은 흰 테두리 빨간 느낌표로 표시됩니다",async()=>{hxb.demo=hxtP(0,-40);
 await hxtV("지도를 열어 보고 닫으세요",`${hxtK("map")} · 빨간 느낌표가 지금 가야 할 곳입니다`,()=>g.map);ot("지도를 누르거나 검색하면 길안내가 시작됩니다.");await hxtGo(0,-40,"느낌표가 가리키는 곳까지 가세요");hxb.demo=null}],
["운전","타고, 달리고, 멈추고, 미끄러집니다",async()=>{let c=await hxtCar("car_drf",26,22,Math.PI);
 await hxtSay(`jian 내 차가 멀리 있으면 휴대전화에서 '내 차'를 눌러 불러. 대리 기사가 가까운 길가에 세워 줘.
jian1 오늘은 내가 몰고 왔다. 타 봐.`);ht.marks=[{x:c.p.x,z:c.p.z,c:"#1d6a4c",far:1}];
 await hxtS(`차 옆에서 ${hxtK("car")}~로 타세요`,"내릴 때도 같은 버튼입니다",()=>g.mode==="car");ht.marks=[];
 await hxtS(`${hxtK("go")}~로 시속 45km까지 올리세요`,`${hxtK("st")}~로 방향을 잡습니다`,()=>g.car&&Math.abs(g.car.s)*3.6>45);
 await hxtS(`${hxtK("br")}~로 멈추세요`,"멈춘 뒤 계속 누르면 뒤로 갑니다",()=>g.car&&Math.abs(g.car.s)<.8);
 for(let[i,[x,z]]of[[60,34],[84,0],[60,-30],[24,-34],[-10,-20]].entries())await Ci({...hxtP(x,z),n:`${i+1}번 표시`},`표시 ${i+1} / 5 를 지나가세요`,{r:7,car:1});let D=0;
 await hxtS(`${hxtK("dr")}~을 누른 채 꺾어 드리프트`,"불꽃 색이 바뀐 뒤 놓으면 앞으로 튀어 나갑니다",()=>(D=Math.max(D,hwj.lv||0),hwj.b>0||D>1));
 await hxtS(`${hxtK("tn")}~로 급회전`,"멈춘 채 누르면 제자리에서 돕니다",()=>Math.abs(hwj.sh)>.15);hwj.g=1;
 await hxtS(`${hxtK("bo")}~로 부스터`,"드리프트를 하면 다시 찹니다",()=>hwj.use);
 await hxtSay(`jian 기름은 주유소, 고장은 정비소. 정비소 앞까지 몰고 가면 안으로 들어가서 튜닝도 할 수 있어.
jian1 끼이면 메뉴에서 '차가 끼었을 때 꺼내기'를 눌러.`)}],
["신호 지키기","교통 규칙은 신호 하나만 지키면 됩니다",async()=>{if(g.mode!=="car"){let c=await hxtCar("car_sed",30,-58,Math.PI/2);await hxtS(`${hxtK("car")}~로 차에 타세요`,"",()=>g.mode==="car")}
 let o=hxtO(),ok=0,px=0;await Ci({...hxtP(34,-68),n:"출발선"},"신호 앞 도로로 들어가세요",{r:8,car:1});await hxtS("빨간불에 서고, 초록불에 정지선을 지나세요","흰 정지선을 넘는 순간의 신호를 봅니다",()=>{let x=g.car.p.x-o.x,z=g.car.p.z-o.z;if(px<62&&x>=62&&Math.abs(z+68)<9){if(hxt.sig===0){V("no");ot("빨간불이었습니다. 돌아와서 다시 해 보세요.",1)}else ok=1}px=x;return ok});
 ot("경찰이 보는 앞에서 빨간불을 지나면 단속에 걸립니다.")}],
["총 다루기","고르고, 겨누고, 쏘고, 장전합니다",async()=>{if(g.mode==="car"){await hxtS(`${hxtK("car")}~로 내리세요`,"",()=>g.mode==="foot")}Object.assign(Pe(),{gun:400,k2:600,shot:120,awm:80,nade:6});M.flags.ammo=0;
 await hxtGo(-62,-22,"사격장 탁자까지 가세요",{n:"사격장",r:4});
 await hxtSay(`jian2 총은 총포상에서 사. 지도에서 '총'이라고 적힌 곳이야. 구경이 같으면 탄약을 나눠 써.
* 권총은 가볍고 빠릅니다. 기관단총은 가까이에서, 소총은 중간 거리에서, 저격총은 멀리에서 강합니다. 산탄총은 붙을수록 셉니다.
* 총마다 피해, 반동, 장전 시간이 다르고, 맞은 부위와 방탄에 따라서도 달라집니다.`);
 await hxtS("총을 꺼내세요",`${hxtK("wp")}~로 목록을 열고 K2를 고르세요`,()=>ee[ri()]?.gun);
 await hxtS(`${hxtK("aim")}~로 겨누세요`,"가늠자 너머로 봅니다",()=>S.aim);hxt.hit=0;
 await hxtS("과녁 세 개를 맞히세요",`${hxtK("fr")}~로 쏩니다`,()=>(ht.sub=`${Math.min(3,hxt.hit)} / 3`,hxt.hit>=3));
 {let k=ri();ee[k]?.gun&&(g.clip[k]=Math.min(g.clip[k]??99,Math.ceil(Ys(k)*.6)))}await hxtS(`${hxtK("rl")}~로 장전하세요`,"빈 탄창이면 저절로 장전합니다",()=>S.rl>0);
 await hxtSay(`jian 총포상과 '총 꾸미기'에서 조준경, 소음기, 탄창을 바꿀 수 있어. ${hxtK("am")}~로 탄 종류도 바꾸고.
jian3 …그래도 안 쓰는 게 제일 좋아. 경찰이 바로 온다.`);M.flags.ammo=1}],
["맨손 싸움","때리고, 막고, 물러섭니다",async()=>{L0("fist");await hxtGo(-82,10,"연습 상대 앞으로 가세요",{n:"연습 상대",r:4});let p=vs(hxtP(-86,10).x,hxtO().y,hxtP(0,10).z,Math.PI/2,{L:dr(7731),stay:!0,st:"idle",t:999,hp:46,bold:.1,brave:1});Xt.peds.push(p);Ot(p,"살살 부탁드립니다.");await ls(900);_i(p);
 await hxtS(`${hxtK("at")}~로 때리고 ${hxtK("gd")}~로 막으세요`,"맞기 직전에 막으면 덜 아픕니다",()=>p.st==="down"||p.dead||p.foe!=="me"&&p.hp<30);Ot(p,"졌습니다, 졌어요!")}],
["경찰과 별","별이 붙으면 어떻게 되는지 봅니다",async()=>{
 await hxtSay(`jian2 죄를 지으면 누가 신고해. 전화를 끊기 전에 말리거나 자리를 뜨면 별이 안 붙어.
* 별 하나는 순찰, 둘은 전기충격총, 셋은 헬기와 도로 봉쇄, 다섯은 스파이크와 시민의 신고.
* 여섯은 큰 범죄를 거듭했을 때만 붙고, 특수부대가 끝까지 쫓습니다. 숨거나 돈을 내도 지워지지 않습니다.
jian 미니맵의 파란 부채꼴이 경찰의 눈, 빨간 점선 원이 추적 범위야. 그 밖에서 숨어 있으면 풀려.
? 옷을 갈아입으면? ;; 자수하면?
0| jian1 맞아. 옷이나 차를 바꾸면 못 알아봐.
1| jian 경찰서에서 자수하면 벌금이 절반이야.`);
 let q=hxtP(0,-58),c=hwxCop1(q.x,q.y,q.z,0,{stay:!0});Xt.peds.push(c);M.flags.nocop=0;g.want=1.05;hwxW.lk={x:S.p.x,z:S.p.z};hwxLearn("cop");_i(c);V("warn");let T=0;
 await hxtS("경찰에게서 45m 넘게 달아나세요","잡혀도 여기서는 괜찮습니다",e=>{T+=e;g.want=Math.max(g.want,1.05);g.bust=0;D0=0;C0=0;return c.dead||c.st==="down"||c.p.distanceTo(S.p)>45||T>60});c.dead=1;bs(6);M.flags.nocop=1;ot("따돌렸습니다. 별이 사라졌습니다.")}],
["낙하산","높은 데서 떨어져도 살 수 있습니다",async()=>{await wn(()=>{let p=hxtP(-60,40);g.car&&rt("leaveCar");S.p.set(p.x,p.y+420,p.z);S.v.set(0,0,0);S.gr=!1;S.par=0;Hs(S.p.x,S.p.y,S.p.z,!0)});let o=0;
 await hxtS(`떨어지면서 ${hxtK("pr")}~로 낙하산을 펴세요`,"앞으로 기울이면 빨라지고, 뒤로 당기면 느려집니다",()=>{if(!S.par&&S.p.y-hxtO().y<90&&!o){o=1;S.pau=1}return S.par||S.gr});await hxtS("땅에 내리세요","",()=>S.gr)}],
["돈과 도시","벌고, 쓰고, 불리는 방법을 훑어봅니다",async()=>{await hxtTour("돈과 도시",hxgA.filter(e=>/^(돈 벌기|집과 생활|가게)$/.test(e.c)))}],
["하늘과 서킷","비행기, 전투기, F1은 따로 배웁니다",async()=>{await hxtTour("하늘과 서킷",hxgA.filter(e=>e.c==="하늘과 서킷"))}]];
/* 설명을 한 장씩 넘겨 본다 */
var hxtTour=(t,L)=>new Promise(r=>{let I=0,done=0,fin=()=>{done||(done=1,qt(),r())};Lt({title:t,sub:"하나씩 골라 읽고, 다 보면 맨 아래를 누르세요",noBack:1,items:()=>[...L.map(e=>({t:e.t,d:e.p.join(" → "),act:()=>{}})),{t:"다 봤습니다",r:"다음",act:fin}],pane:e=>{let q=L.find(k=>k.t===e?.t);return q?`<h3>${q.t}</h3>${hxgPath(q.p)}<p>${q.d}</p>`:""},onClose:()=>{done||(done=1,r())}})});
/* 마음대로 해 보기 */
var hxtFree=()=>new Promise(r=>{let done=0,fin=()=>{done||(done=1,qt(),r())},near=()=>{let h=S.yaw;return{x:S.p.x+Math.sin(h)*7,y:hxtO().y,z:S.p.z+Math.cos(h)*7,h:h+Math.PI/2}},menu=()=>Lt({title:"마음대로 해 보기",sub:"값도 제한도 없습니다. 나가면 원래대로 돌아갑니다",items:()=>[{t:"차 꺼내기",d:"모든 차와 오토바이",act:()=>Lt({title:"차 꺼내기",items:()=>Object.keys(ie).filter(k=>ie[k].n&&ie[k].p>=0&&!/^car_(tnk)$/.test(k)).map(k=>({t:ie[k].n,d:ie[k].d||"",act:()=>{qt();g.car&&rt("leaveCar");{let c=dl(k,near(),{col:gt(["#a3272a","#2b5f9a","#e9ebe8","#1b1f26","#c9a227"])});c.on=!0;c.hxd=1}ot(`${ie[k].n}을(를) 앞에 세웠습니다.`)}}))})},{t:"총과 폭탄 받기",d:"모든 무기와 탄약",act:()=>{for(let k in ee)k!=="fist"&&(Pe()[k]=Math.max(Pe()[k]||0,ee[k].thr?30:ee[k].gun?500:1));V("ok");ot("무기를 모두 받았습니다.")}},{t:"과녁 다시 세우기",act:()=>{for(let t of hxt.T)t.dn=0;qt()}},{t:"싸울 상대 부르기",d:"맨손 셋",act:()=>{qt();for(let i=0;i<3;i++){let q=near(),p=vs(q.x+i*1.4,q.y,q.z,0,{L:dr(Je(1e7)),stay:!0,st:"idle",t:99,hp:90,bold:.6,brave:1});Xt.peds.push(p);_i(p)}}},{t:"별 붙여 보기",r:`${Math.floor(g.want)}단계`,lr:d=>{let v=F(Math.floor(g.want)+(d||1),0,6);M.flags.nocop=v?0:1;if(v<1)bs(6);else{M.six=0;g.want=v+.05;hwxW.lk={x:S.p.x,z:S.p.z}}}},{t:"시간",r:`${M.min/60|0}시`,lr:d=>{M.min=(M.min+(d||1)*60+1440)%1440}},{t:"하늘에서 떨어지기",act:()=>{qt();g.car&&rt("leaveCar");S.p.y+=500;S.gr=!1;S.par=0}},{t:"다른 연습 고르기",act:()=>{fin()}}]});menu();let off=yr(()=>{if(done)return off();if(!dc.length&&(hxt.mT=(hxt.mT||0)+g.dt)>.1){g.qact||(g.qact={label:"연습장 메뉴",f:()=>{g.qact=null;menu()}})}})});
/* ----- 연습장 임무 ----- */
var hxtQ=(k=0)=>({t:"공터 연습장",sub:"여기서 한 일은 기록에 남지 않습니다",job:1,async run(){hxtIn();let o=hxtO();await wn(()=>{g.inside&&xs(!0);g.car&&rt("leaveCar");qs();S.p.set(o.x,o.y+.05,o.z+66);S.v.set(0,0,0);S.h=S.yaw=Math.PI;yt.y=0;Hs(S.p.x,S.p.y,S.p.z,!0);hxtBuild();let L=XA.jian,p=vs(o.x+3,o.y,o.z+60,.4,{L,stay:!0,st:"idle",t:1e9,key:1});Xt.peds.push(p)});let i=k<0?-1:k,seq=k===0;for(;;){if(i<0||i>=hxtL.length){let q=await hxtPick();if(q==="out")break;if(q==="free"){await hxtFree();i=-1;continue}if(q==="all"){i=0;seq=1}else{i=q;seq=0}}let[t]=hxtL[i];Ee(t,hxtL[i][1]);await hxtL[i][2]();(hxt.done||={})[i]=1;ht.marks=[];if(seq&&i<hxtL.length-1)i++;else{seq&&await hxtSay(`jian1 다 해 봤네. 이 정도면 할머니도 안심하시겠다.
doyun1 고맙다. 이제 진짜로 가 볼까.`);seq=0;i=-1}}},end(){hxtOut()},quit(){hxtOut()}});
var hxtPick=()=>new Promise(r=>{let q="out";Lt({title:"공터 연습장",sub:"무엇을 해 볼까요? 여기서는 잃는 것이 없습니다",noBack:1,lock:1,items:()=>[{t:"처음부터 차례로",d:`${hxtL.length}가지를 이어서 배웁니다`,act:()=>{q="all";qt()}},{t:"마음대로 해 보기",d:"모든 차와 무기, 별 여섯까지",act:()=>{q="free";qt()}},{h:"골라서 배우기"},...hxtL.map((l,i)=>({t:l[0],d:l[1],r:hxt.done?.[i]?"해 봤음":"",act:()=>{q=i;qt()}})),{t:"연습장에서 나가기",d:"들어오기 전 자리로 돌아갑니다",act:()=>{q="out";qt()}}],onClose:()=>r(q)})});
function hxtIn(){if(hxt.on)return;Fc();hxt.snap=JSON.stringify(M);hxt.w0=g.want;hxt.on=1;hxt.done={};M.cheat=1;Object.assign(M.flags,{god:1,ammo:1,nodmg:0,nocop:1,noneed:0});M.money=Math.max(M.money,9e9);M.hp=100}
function hxtOut(){if(!hxt.on)return;hxb.demo=null;g.inside&&xs(!0);g.want=0;M.six=0;bs(6);let c=g.car;g.car=null;g.mode="foot";let m=JSON.parse(hxt.snap);Z6(m);hxt.on=0;hxt.snap=null;u5();_N();if(M.pos){let[x,y,z,h]=M.pos;S.p.set(x,y+.3,z);S.v.set(0,0,0);S.h=S.yaw=h;Hs(x,y,z,!0);S.p.y=Ue(x,z,y+2)+.05}else sl();ot("연습장에서 나왔습니다. 기록은 들어오기 전 그대로입니다.")}
var hxtAsk=()=>{Lt({title:"공터에서 먼저 연습할까요?",sub:"조작과 기능을 하나씩 해 볼 수 있습니다. 나중에 휴대전화의 '배우기와 도전'에서도 열립니다",noBack:1,lock:1,items:[{t:"공터 연습장으로",d:"걷기, 운전, 총, 경찰, 휴대전화까지",act:()=>{qt();M.story.t=1e9;Mi(hxtQ(0))}},{t:"설명서 보기",d:"상황을 검색해서 찾습니다",act:()=>{hxgOpen()}},{t:"바로 시작하기",act:()=>qt()}]})};
/* ----- 가야 할 곳: 흰 테두리 빨간 느낌표 ----- */
var hxb={demo:null};
function hxbL(){let L=[];if(g.track||g.mode==="jet")return L;if(hxb.demo)L.push(hxb.demo);let t=ht.task;if(t&&(Xt.on||t!==ht.user))L.push(t);if(!Xt.on&&g.state==="play"){let e=zl();if(e&&!e.auto&&!Ha()){let n=se[e.who];n&&L.push(n)}}return L}
/* 화면 좌표에 그린다. k=크기 */
function hxbDr(c,x,y,k){c.save();c.translate(x,y);c.beginPath();c.moveTo(-.30*k,-1.05*k);c.quadraticCurveTo(0,-1.3*k,.30*k,-1.05*k);c.lineTo(.15*k,-.05*k);c.quadraticCurveTo(0,.06*k,-.15*k,-.05*k);c.closePath();c.moveTo(.21*k,.38*k);c.arc(0,.38*k,.21*k,0,7);c.lineJoin="round";c.lineWidth=.26*k;c.strokeStyle="rgba(20,22,24,.55)";c.stroke();c.lineWidth=.2*k;c.strokeStyle="#fff";c.stroke();c.fillStyle="#e02a1e";c.fill();c.restore()}
/* 지도·미니맵·화면 */
{let c=C8;C8=function(){c();hxtDraw(g.dt||.016)}}
function hxbMini(t,c,l,a){for(let q of hxbL()){let v=q.x-c,w=q.z-l,m=Math.hypot(v,w),A=126/a;if(m>A){v*=A/m;w*=A/m}t.save();t.translate(v,w);t.rotate(-hwxMapR);t.scale(1/a,1/a);hxbDr(t,0,-4,21);t.restore()}}
