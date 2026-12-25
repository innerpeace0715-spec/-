/* ===== 화면: 카트 경주 게임처럼 굵고 통통 튀는 표시 ===== */
var hwl={};
/* 속도계: 바늘 대신 두꺼운 고리 */
function hwlSp(n){let q=hwl;if(!q.el){let d=q.el=document.createElement("div");d.id="hwsp";d.innerHTML='<svg viewBox="0 0 200 200"><path class="o" d="M42 158A82 82 0 1 1 158 158"/><path class="w" d="M42 158A82 82 0 1 1 158 158"/><path class="b" d="M42 158A82 82 0 1 1 158 158"/><path class="f" pathLength="100" d="M42 158A82 82 0 1 1 158 158"/><path class="r" pathLength="100" d="M42 158A82 82 0 1 1 158 158"/></svg><b></b><small>km/h</small><i></i><div class="s"><u class="e"><em></em>연료</u><u class="c"><em></em>차체</u><u class="n"><em></em>엔진</u></div>';document.body.appendChild(d);q.f=d.querySelector(".f");q.b=d.querySelector("b");q.i=d.querySelector("i");q.s=[...d.querySelectorAll("em")];q.v={}}
 let on=!!(n&&g.state==="play"&&!g.noHud&&!g.ui&&!g.map&&!g.cine&&!document.body.classList.contains("dlg"));if(q.on!==on){q.on=on;q.el.classList.toggle("on",on);document.body.classList.toggle("hwdr",on)}if(!on)return;
 let v=q.v,c=F(n.rpm/n.sp.c.rl,0,1),r=Math.round(c*50)*2,s=Math.round(Math.abs(n.s)*3.6),gr=n.gear<0?"R":n.gear,set=(k,x,f)=>{if(v[k]!==x){v[k]=x;f(x)}};
 set("r",r,x=>q.f.style.strokeDasharray=`${x} 200`);set("h",c>.92,x=>q.el.classList.toggle("red",x));set("s",s,x=>q.b.textContent=x);if(gr!==v.g){v.g=gr;q.i.textContent=gr;q.i.classList.remove("p");void q.i.offsetWidth;q.i.classList.add("p")}
 let L=[n.own?n.own.fuel:100,n.body,n.eng];for(let k=0;k<3;k++)set("L"+k,Math.round(L[k]/4)*4,x=>{q.s[k].style.setProperty("--v",x/100);q.s[k].parentNode.classList.toggle("lo",x<30)})}
/* 순위: 커다란 숫자 */
function hwlRk(){let p=di.on&&!di.solo?di.pos:g.hwRkT>g.t-1.2?g.hwRk:0,q=hwl;if(!q.r){if(!p)return;q.r=document.createElement("div");q.r.id="hwrk";document.body.appendChild(q.r)}let on=p&&!g.ui&&g.state==="play"&&!g.noHud;if(q.ro!==on){q.ro=on;q.r.classList.toggle("on",!!on)}if(p&&q.rp!==p){let up=q.rp>p;q.r.innerHTML=`<b>${p}</b><i>위</i>`;q.r.className=`on p${Math.min(p,4)} ${up?"up":"dn"}`;void q.r.offsetWidth;q.r.classList.add("z");q.rp&&up&&V("cp");q.rp=p}}
function hwlTick(e){if((hwl.t=(hwl.t||0)-e)>0)return;hwl.t=.05;hwlSp(g.mode==="car"&&g.car&&!g.dead?g.car:null);hwlRk()}
