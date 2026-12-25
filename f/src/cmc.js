/* ===== 만화 도입부: 화면을 누르면 다음 칸 ===== */
/* 칸: [그림, 넓이(1 보통 2 넓게), 말…] 말: ["n",설명] ["s",이름,대사,자리] ["x",효과음,자리] 자리는 왼쪽·위에서 몇 % */
var hxcP=[
["다섯 해 전",[
["a1",2,["n","해원. 바다와 공장과 서킷이 한 동네에 붙어 있는 도시."]],
["a2",1,["n","지안모터스. 결승 전날 밤."],["s","서지안","브레이크 다 봤어. 이제 서라면 선다.",[6,60]],["s","한도윤","이기면 상금 반은 네 거야.",[46,4]]],
["a3",1,["n","전국 카트 결승, 마지막 바퀴. 열두 바퀴째 나란히 달린 둘."],["s","류하린","이번엔 안 비켜!",[52,12]]],
["a4",1,["n","마지막 코너 80미터 앞."],["s","한도윤","…페달이, 바닥까지 들어간다.",[8,10]]],
["a5",1,["x","콰아앙!",[8,8]],["n","도윤은 하린의 차를 피해 벽 쪽으로 핸들을 꺾었다."]]]],
["그날 뒤",[
["b1",2,["s","류하린","왜… 왜 안 멈춘 거야.",[52,14]],["n","하린은 왼쪽 손목이 부러졌다. 도윤은 다치지 않았다. 그래서 더 아무 말도 할 수 없었다."]],
["b2",1,["n","신문은 '한도윤의 운전 실수'라고 적었다."],["s","정민석 형사","유압이 새 있었는데… 왜 여기서 덮으라는 거지.",[4,52]]],
["b3",1,["n","같은 밤, 번호를 지운 상자들이 항구로 옮겨졌다."],["s","강태식","묻지 마라. 나도 모른다.",[50,10]]],
["b4",2,["n","도윤은 가방 하나를 들고 떠났다. 지안에게도, 하린에게도 인사하지 않았다."]]]],
["다섯 해",[
["c1",1,["n","배달, 대리운전, 새벽 물류. 빨리 달리지 않아도 되는 일만 골랐다."]],
["c4",1,["n","핸들을 잡은 손은, 비가 오면 아직 떨렸다."]],
["c2",1,["s","이순자 할머니","밥은 먹고 다니냐. 이 골목이 헐린단다. 간판 내리기 전에 한 번 와라.",[6,8]]],
["c3",1,["n","문자는 세 달 동안 답장 없이 남아 있었다."],["s","한도윤","…갈게요, 할머니.",[48,64]]]]],
["돌아온 아침",[
["d1",2,["n","통장에 오천만 원, 가방 하나. 다섯 해 만의 해원."]],
["d2",1,["n","도윤의 차는 먼지 하나 없이 서 있었다."],["s","서지안","누가 닦았긴. 세워 두면 녹슬잖아.",[44,8]]],
["d3",1,["n","식당 할머니, 기자, 정비사, 꼴찌 팀 감독, 옛 라이벌, 무뚝뚝한 교관. 이 도시에는 아직 물어볼 사람들이 있다."]],
["d4",2,["s","한도윤","우선, 한 바퀴만 돌아 볼까.",[10,10]]]]]],
hxcS=null,hxcI=0;
function hxcPre(){if(hxcI)return;hxcI=1;for(let[,L]of hxcP)for(let c of L){let i=new Image;i.src=`assets/cmc/${c[0]}.jpg`}}
function hxcGo(done){hxcPre();let D=document.createElement("div");D.id="cmc";D.setAttribute("role","dialog");D.setAttribute("aria-label","만화 도입부");D.innerHTML='<div class="hd"><b></b><span></span></div><div class="pg"></div><div class="nx">화면을 누르면 다음</div><button class="sk" type="button">건너뛰기</button>';document.body.appendChild(D);let was=g.ui;g.ui=!0;g.noR=!0;document.body.classList.add("ui");let s=hxcS={D,p:0,c:-1,b:0,done,t:performance.now(),was},sk=D.querySelector(".sk");s.T=setTimeout(()=>sk.classList.add("on"),3e3);
 sk.onclick=e=>{e.stopPropagation();hxcEnd()};D.addEventListener("click",e=>{e.stopPropagation();hxcNext()});for(let k of["pointerdown","pointerup","touchstart","mousedown"])D.addEventListener(k,e=>e.stopPropagation());
 s.k=e=>{if(!hxcS)return;e.stopImmediatePropagation();if(e.type!=="keydown"||e.repeat)return;if(e.code==="Escape"&&sk.classList.contains("on"))return hxcEnd();if(/^(Space|Enter|KeyE|ArrowRight|KeyX)$/.test(e.code)){e.preventDefault();hxcNext()}};addEventListener("keydown",s.k,!0);addEventListener("keyup",s.k,!0);
 s.gp=setInterval(()=>{let P=navigator.getPads?.()||navigator.getGamepads?.()||[],on=0,q=0;for(let p of P)if(p){on|=p.buttons[0]?.pressed||p.buttons[2]?.pressed;q|=p.buttons[9]?.pressed}if(on&&!s.gb)hxcNext();if(q&&sk.classList.contains("on"))return hxcEnd();s.gb=on},60);hxcPage();hxcNext()}
function hxcPage(){let s=hxcS,[t,L]=hxcP[s.p];s.D.querySelector(".hd b").textContent=t;s.D.querySelector(".hd span").textContent=`${s.p+1} / ${hxcP.length}`;let G=s.D.querySelector(".pg");G.className="pg n"+L.length+(L.some(c=>c[1]>1)?" mix":"");G.innerHTML=L.map(c=>`<figure class="w${c[1]}"><img src="assets/cmc/${c[0]}.jpg" alt=""></figure>`).join("");s.c=-1;s.b=0}
function hxcNext(){let s=hxcS;if(!s)return;let L=hxcP[s.p][1],c=L[s.c];if(c&&s.b<c.length-2){s.b++;return hxcSay(c[1+s.b])}if(s.c<L.length-1){s.c++;s.b=0;let F_=s.D.querySelectorAll("figure")[s.c];F_.classList.add("on");F_.scrollIntoView({block:"nearest",behavior:"smooth"});V("swish");return hxcSay(L[s.c][2])}if(s.p<hxcP.length-1){s.p++;hxcPage();return hxcNext()}hxcEnd()}
function hxcSay(q){let s=hxcS,F_=s.D.querySelectorAll("figure")[s.c],d=document.createElement("div");d.className="q "+q[0];if(q[0]==="n")d.textContent=hwcNm(q[1]);else if(q[0]==="x"){d.textContent=q[1];d.style.left=q[2][0]+"%";d.style.top=q[2][1]+"%";V("boom",null,.5)}else{d.innerHTML=`<i></i><span></span>`;d.firstChild.textContent=hwcNm(q[1]);d.lastChild.textContent=hwcNm(q[2]);d.style.left=q[3][0]+"%";q[3][1]>50?d.style.bottom="22%":d.style.top=q[3][1]+"%";V("ui")}F_.appendChild(d)}
function hxcEnd(){let s=hxcS;if(!s)return;hxcS=null;g.noR=!1;clearTimeout(s.T);clearInterval(s.gp);removeEventListener("keydown",s.k,!0);removeEventListener("keyup",s.k,!0);s.D.classList.add("off");setTimeout(()=>s.D.remove(),450);s.was||(g.ui=!!dc.length,document.body.classList.toggle("ui",g.ui));B.hit={};s.done?.()}
