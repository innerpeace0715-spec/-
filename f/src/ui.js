/* ===== 화면 정리: 미끄러지는 선택 막대, 누른 자리 번짐, 화면 넘김 ===== */
var hxk={g:null,L:null,key:"",dep:0};
function hxkG(box,on,k){/* 선택 막대는 하나만 두고 다음 칸으로 미끄러진다 */
  let q=hxk["g"+k]||=Object.assign(document.createElement("i"),{className:"hxg"});
  if(!on){q.style.opacity=0;return}
  let fresh=q.parentNode!==box;if(fresh){let was=k===1&&hxk.b1===hxk.key;box.prepend(q);q.style.transition="none";if(!was){q.style.transform=`translate(${on.offsetLeft}px,${on.offsetTop}px)`;q.style.width=on.offsetWidth+"px";q.style.height=on.offsetHeight+"px";hxk["r"+k]=""}void q.offsetWidth;q.style.transition="";hxk["b"+k]=hxk.key}
  let r=on.offsetLeft+","+on.offsetTop+","+on.offsetWidth+","+on.offsetHeight;
  if(r!==hxk["r"+k]){let first=!hxk["r"+k];hxk["r"+k]=r;q.style.transform=`translate(${on.offsetLeft}px,${on.offsetTop}px)`;q.style.width=on.offsetWidth+"px";q.style.height=on.offsetHeight+"px";q.style.opacity=1;if(!first){q.classList.remove("go");void q.offsetWidth;q.classList.add("go")}}else q.style.opacity=1}
function hxkP(el,x,y){/* 누른 칸이 한 번 번쩍이고 테두리가 퍼진다 */
  if(!el)return;let r=el.getBoundingClientRect();if(r.width<4)return;let d=document.createElement("i");d.className="hxp";let cs=getComputedStyle(el);
  d.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${cs.borderRadius}`;
  if(x!==void 0&&(x||y)){let b=document.createElement("b");b.style.cssText=`left:${x-r.left}px;top:${y-r.top}px`;d.append(b)}
  document.body.append(d);setTimeout(()=>d.remove(),420)}
{let k=l1;l1=function(e){let m=Ie("#mn"),t=c1(),old=hxk.key,dep=dc.length;k(e);if(!t)return;
  let ti=typeof t.title==="function"?"f"+dep:String(t.title),key=dep+ti,I=m.querySelector(".I"),L=m.querySelector(".L"),P=m.querySelector(".P");
  hxk.key=key;if(key!==old||hxk.cl){hxk.cl=0;m.classList.toggle("bk",dep<hxk.dep);I.classList.add("in");L.classList.add("in");P?.classList.add("in");hxk.r1="";clearTimeout(hxk.t);hxk.t=setTimeout(()=>{for(let x of[I,L,P])x?.classList.remove("in")},520)}
  hxk.dep=dep;hxkT()}}
function hxkT(){let m=document.getElementById("mn");if(m&&m.classList.contains("on")){let b=m.querySelector(".I");b&&hxkG(b,b.querySelector("button.on"),1)}else{hxk.cl=1;hxk.key=""}
  let d=document.getElementById("dl");if(d&&d.classList.contains("on")){let c=d.querySelector(".ch");if(c&&c.children.length){hxk.key2=c.lastElementChild;hxkG(c,c.querySelector("button.on"),2)}}
  let w=document.querySelector("#gls.on .ls");w&&hxkG(w,w.querySelector("button.on"),3)}
(function hxkL(){requestAnimationFrame(hxkL);try{hxkT()}catch(_){}})();
addEventListener("click",e=>{let b=e.target.closest?.("#mn button,#dl .ch button,#arm button,#gls button,#gd button,#bm button,#pr button,.hwuq button,#wk .k button,#hwu button");b&&hxkP(b,e.clientX,e.clientY)},!0);
addEventListener("keydown",e=>{if(e.repeat||!/^(Enter|NumpadEnter|Space|KeyE)$/.test(e.code)||/INPUT|TEXTAREA/.test(e.target?.tagName||""))return;let b=document.querySelector("#mn.on .I button.on")||document.querySelector("#dl.on .ch button.on");b&&hxkP(b)},!0);
