/* ===== 걸어서 드나들고, 타고 오르내리는 건물 =====
 실내를 건물의 진짜 문 자리에 맞춰 짓고, 화면을 끄지 않은 채 문턱을 넘는 순간 바꿔 끼운다.
 엘리베이터는 벽 뒤에 진짜 칸이 있고, 문이 닫힌 사이에 다음 층을 짓는다 */
var hwxSd={cd:0,ph:0,t:0},hwxLfD=1.55;
var hwxLL=(e,x,z)=>{let[t,n,i]=e.lift,X=x-t,Z=z-n,s=Math.sin(i),c=Math.cos(i);return[X*c-Z*s,-(X*s+Z*c)]},/* 칸 좌표: 오른쪽, 깊이 */
hwxLW=(e,a,d)=>{let[t,n,i]=e.lift,s=Math.sin(i),c=Math.cos(i);return[t+a*c-d*s,n-a*s-d*c]};
/* 문틀과 칸 */
function hwxLf(e,t,n,i){let c=Math.cos(i),s=Math.sin(i),b=(a,y,d,w,h,p,m)=>e.g.box(t+a*c-d*s,y,n-a*s-d*c,w,h,p,m,i),q=(P,m)=>e.g.quad(...P.map(([a,y,d])=>[t+a*c-d*s,y,n-a*s-d*c]),m),D=hwxLfD;
for(let k of[-1,1])b(k*.715,0,0,.13,2.36,.16,"steel");b(0,2.2,0,1.56,.17,.16,"steel");b(0,0,.09,1.40,.012,.34,"alu");
/* 바닥, 벽, 천장 */
q([[-.78,.012,.08],[.78,.012,.08],[.78,.012,D],[-.78,.012,D]],"stone");q([[-.78,.012,D],[.78,.012,D],[.78,.012,.08],[-.78,.012,.08]],"stone");
for(let k of[-1,1]){b(k*.80,0,(.08+D)/2,.04,2.42,D-.08,"alu");for(let z of[.33,.80,1.27])b(k*.777,.16,z+.01,.008,2.0,.44,"steel");b(k*.735,.92,.85,.03,.035,1.15,"chrome");for(let z of[.35,1.35])b(k*.76,.92,z,.05,.03,.03,"chrome");b(k*.73,0,.20,.19,2.42,.05,"alu")}
b(0,0,D+.02,1.6,2.42,.04,"alu");b(0,.16,D-.004,1.46,.72,.008,"steel");b(0,.96,D-.006,1.40,1.22,.012,"chrome");b(0,.92,D-.05,1.30,.035,.03,"chrome");b(0,2.2,.20,1.56,.24,.05,"alu");
b(0,2.40,(.08+D)/2,1.6,.04,D-.08,"white");for(let k of[-.38,.38])b(k,2.385,(.1+D)/2,.16,.02,1.0,"light");
/* 단추판 */
b(.752,.78,.36,.016,.62,.20,"steel");for(let k=0;k<12;k++)b(.741,.86+(k%6)*.075,.33+(k/6|0)*.06,.008,.034,.034,k%5===2?"light":"white");b(.741,1.32,.36,.008,.06,.14,"black")}
/* 삼각형을 문 구멍만큼 도려낸다 */
function hwxHole(G,at,w,h,band){let P=G.p,N_=G.n,U=G.u,I=[],cut=(q,f)=>{let r=[];for(let a=0;a<q.length;a++){let A=q[a],B_=q[(a+1)%q.length],fa=f(A),fb=f(B_);fa>=0&&r.push(A);if(fa*fb<0){let t=fa/(fa-fb);r.push(A.map((v,j)=>v+(B_[j]-v)*t))}}return r},V_=k=>{let[a,d]=at(P[k*3],P[k*3+2]);return[P[k*3],P[k*3+1],P[k*3+2],N_[k*3],N_[k*3+1],N_[k*3+2],U[k*2],U[k*2+1],a,d]},n0=G.i.length;
for(let t=0;t<n0;t+=3){let T=[G.i[t],G.i[t+1],G.i[t+2]],q=T.map(V_);if(q.some(v=>Math.abs(v[9])>band)||q.every(v=>v[8]<=-w)||q.every(v=>v[8]>=w)||q.every(v=>v[1]>=h)){I.push(...T);continue}let m=G.m[T[0]*4],em=p=>{if(p.length<3)return;let b=G.v;for(let v of p)G.vtx(v[0],v[1],v[2],v[3],v[4],v[5],m,v[6],v[7]);for(let j=1;j<p.length-1;j++)I.push(b,b+j,b+j+1)},r=q;em(cut(r,v=>-w-v[8]));r=cut(r,v=>v[8]+w);em(cut(r,v=>v[8]-w));r=cut(r,v=>w-v[8]);em(cut(r,v=>v[1]-h))}
G.i=I}
/* 짓기 직전: 나가는 문을 건물의 실제 문 자리로 옮긴다 */
function hwxSeam(e,t){let b=e.b,X=e.spots.find(s=>s.act==="exit"&&s.dr!==void 0),L=X&&e.leaf[X.dr];e.gap=null;if(e.f===0&&L){let hg=L.t==="h",cx=hg?L.x+.48*Math.cos(L.r):L.x,cz=hg?L.z-.48*Math.sin(L.r):L.z,ten=e.ten,tx,tz;if(Math.cos(L.r)<-.9||Math.abs(Math.sin(L.r))<.2){if(ten&&ten.lx!==void 0&&ten.dx!==void 0){[tx,tz]=Pn(b,ten.dx,ten.dz)}else if(b.m.dp){tx=b.m.dp[0];tz=b.m.dp[1]}else{tx=0;tz=b.d/2}
 let dx=tx-cx,dz=tz-.12-cz;/* 방이 문 바깥쪽(+z)으로 놓이는 집(내 단독주택·저택)은 문턱 나들이를 쓰지 않는다: 들어가자마자 밖으로 내보내던 것 */if(e.spawn?e.spawn[1]>cz+.3:e.W?(e.W[2]+e.W[3])/2>cz:!1)return hwxSeamL(e);hwxShf(e,dx,dz);e.gap={x:cx+dx,z:cz+dz,w:hg?.42:.76,L}}}
hwxSeamL(e)}
function hwxSeamL(e){if(e.lift)hwxHole(e.g,(x,z)=>hwxLL(e,x,z),.65,2.2,.22)}
function hwxShf(e,dx,dz){let G=e.g;for(let i=0;i<G.p.length;i+=3){G.p[i]+=dx;G.p[i+2]+=dz}for(let c of e.col){c[0]+=dx;c[1]+=dz}for(let s of e.spots){s.lx+=dx;s.lz+=dz}for(let l of e.leaf){l.x+=dx;l.z+=dz}if(e.lift){e.lift[0]+=dx;e.lift[1]+=dz}if(e.W)e.W=[e.W[0]+dx,e.W[1]+dx,e.W[2]+dz,e.W[3]+dz];if(e.spawn){e.spawn=[e.spawn[0]+dx,e.spawn[1]+dz,e.spawn[2]]}for(let c of e.cars||[]){c[2]+=dx;c[3]+=dz}if(e.shut)e.shut=[e.shut[0]+dx,e.shut[1]+dz,...e.shut.slice(2)];
let[ax,az]=me(e.b,0,0),[bx,bz]=me(e.b,dx,dz),wx=bx-ax,wz=bz-az;for(let p of Wt)if(p.inn&&p.p.y>e.y-.6&&p.p.y<e.y+2.5&&!p.hwS){p.hwS=1;p.p.x+=wx;p.p.z+=wz;if(p.post){p.post=[p.post[0]+wx,p.post[1]+wz,...p.post.slice(2)]}}for(let k of["tvs","scr","mir","fan"])if(Array.isArray(e[k]))for(let q of e[k]){if(q&&typeof q.x=="number"&&typeof q.z=="number"){q.x+=k==="tvs"?dx:dx;q.z+=dz}}}
/* 지은 뒤: 문턱과 엘리베이터 칸 안을 걸을 수 있게 한다 */
function hwxSmB(e){if(!e||e.smB)return;e.smB=1;let b=e.b,p0=e.push,k0=e.blocked;e.push=(l,f)=>{let[h,u]=Pn(b,l.x,l.z);if(e.gap&&f<.6){let G=e.gap,m=Math.max(.05,G.w-f+.14);if(u>G.z-.75&&Math.abs(h-G.x)<G.w+.25&&(u>G.z-.35||Math.abs(h-G.x)<m)){let o=h;h=F(h,G.x-m,G.x+m);u>G.z-f&&([l.x,l.z]=me(b,h,Math.min(u,G.z+1.4)));if(u>G.z-f)return o===h?null:e}}
 if(e.lift){let[a,d]=hwxLL(e,h,u),op=e.lfL?.o??1,ins=d>.12;if(d>-.42-f&&d<hwxLfD+.6&&Math.abs(a)<.9){if(ins||op>.55&&Math.abs(a)<.62){let A=ins&&d>.16+f*.4?.735-f:Math.max(.04,.66-f),a1=F(a,-A,A),d1=Math.min(d,hwxLfD-.05-f);if(ins&&op<.55)d1=Math.max(d1,.16+f);if(d>-f||ins){[l.x,l.z]=me(b,...hwxLW(e,a1,d1));return a1===a&&d1===d?null:e}}}}
 return p0(l,f)};
e.blocked=(l,f,h)=>{let[u,p]=Pn(b,l,h);if(e.lift&&f<e.y+2.36&&f>e.y+.05){let[a,d]=hwxLL(e,u,p);if(d>-.12&&d<hwxLfD-.08&&Math.abs(a)<(d<.14?.62:.74))return!1}if(e.gap&&Math.abs(u-e.gap.x)<e.gap.w&&p>e.gap.z-.2&&p<e.gap.z+.1&&f<e.y+2.05)return!1;return k0(l,f,h)};
if(e.lift){let s=e.spots.find(q=>q.act==="lift");e.lfL=e.leaf[s?.lf]||e.leaf.find(q=>q.m==="chrome");hwxLfM(e)}}
/* 층 표시판 */
function hwxLfM(e){let c=document.createElement("canvas");c.width=256;c.height=96;let T=new N.CanvasTexture(c);T.colorSpace="srgb";let mt=new N.MeshBasicMaterial({map:T,toneMapped:!1}),G=new N.Group;for(let[y,d,f,w]of[[2.285,-.092,1,.46],[2.31,.235,-1,.46]]){let m=new N.Mesh(new N.PlaneGeometry(w,w*.375),mt),[x,z]=hwxLW(e,0,d);m.position.set(x,y,z);m.rotation.y=e.lift[2]+(f>0?0:Math.PI);G.add(m)}e.mesh.add(G);e.lfT={c,T,k:""};hwxLfT(e,e.f+1,"")}
function hwxLfT(e,n,d){let q=e?.lfT,k=n+d;if(!q||q.k===k)return;q.k=k;let x=q.c.getContext("2d");x.fillStyle="#0a0d10";x.fillRect(0,0,256,96);x.fillStyle="#ff9d3c";x.textAlign="center";x.textBaseline="middle";x.font="700 70px PretendardHW,sans-serif";x.fillText((d==="u"?"▲ ":d==="d"?"▼ ":"")+n,128,52);q.T.needsUpdate=!0}
/* ----- 문턱 넘기 ----- */
function hwxInto(b,ten){let[lx,lz]=Pn(b,S.p.x,S.p.z),v=S.v.clone(),pit=S.pit,Y=S.yaw,H=S.h,cy={y:yt.y,k:yt.k,h:yt.h};S.hold=0;S.auto=null;oa(b,0,ten?"ten":void 0,{...(ten?{ten}:{}),via:"exit",fast:1,at:[lx,lz,Y-b.h]});let e=g.inside;if(!e)return;S.v.copy(v);S.pit=pit;S.yaw=Y;S.h=H;Object.assign(yt,cy);e.gap&&(e.gap.L.o=1,e.gap.L.to=1);hwxSd.cd=g.t+.5;nC[0].x=1e9;aC=1e9;rt("inside",e)}
function hwxOutD(e){let b=e.b,v=S.v.clone();xs(!0);S.v.copy(v);S.p.y=Math.max(Ue(S.p.x,S.p.z,S.p.y+.6)+.02,S.p.y-.4);b.fo=g.t+1.4;g.warm=g.t+2;hwxSd.cd=g.t+.7;nC[0].x=1e9;aC=1e9;rt("outside",b)}
/* 문 앞에 다가가면 문이 열리고, 들어서면 그대로 실내다 */
function hwxDrA(b,pos,ten){let s=Math.sin(b.h),c=Math.cos(b.h),X=S.p.x-pos.x,Z=S.p.z-pos.z,q=X*s+Z*c+1,a=X*c-Z*s;/* q: 문에서 바깥으로 떨어진 거리 */if(Math.abs(pos.y-S.p.y)>3||Math.abs(a)>1.5||q>3.2||q<-1.6)return;b.fo=g.t+.5;let vi=-(S.v.x*s+S.v.z*c);if(hwxSd.cd<g.t&&Math.abs(a)<.95&&q<.85&&vi>.35&&!S.auto&&!(S.down>0)&&!g.ui){hwxInto(b,ten);return 1}}
function hwxSmT(e){let I=g.inside;if(g.mode!=="foot"||g.track)return;if(!I){if(S.swim||g.cine)return;let t=S.p.x,n=S.p.z,hb=qo();Qc(t,n,46,l=>{if(g.inside||l.shop||l.gone||l===hb||l.t==="mansion")return;let P=a0(l);if(P.length&&Math.abs(l.y-S.p.y)<2.6)for(let m of P)if(!m.f&&m.dx!==void 0&&(m.own||Math.abs(m.lx-l.m.dp[0])>.95)&&hwxDrA(l,l0(m),m))return;if(g.inside)return;let f=ds(l);if(l.t==="villa"&&l.m.dp){let[x,z]=me(l,l.m.dp[0],l.m.dp[1]+1);f={x,z,y:l.y}}hwxDrA(l,f)});return}
hwxSmB(I);let[h,u]=Pn(I.b,S.p.x,S.p.z);
if(I.gap){let G=I.gap,a=Math.abs(h-G.x),d=G.z-u;G.L.to=a<1.6&&d<2.4?1:0;if(d<-.22&&hwxSd.cd<g.t){hwxOutD(I);return}}
if(I.lift)hwxLfS(I,h,u,e)}
/* ----- 엘리베이터 ----- */
function hwxLfS(I,h,u,e){let q=hwxSd,[a,d]=hwxLL(I,h,u),ins=d>.18&&d<hwxLfD+.2&&Math.abs(a)<.85,L=I.lfL;if(!L)return;q.in=ins;
if(!q.ph){L.to=ins||Math.abs(a)<1.5&&d>-2.1&&d<.4?1:0;hwxLfT(I,I.f+1,"");if(ins&&d>.55&&q.ask!==I&&!g.ui&&!S.auto){q.ask=I;w7.lift()}else if(!ins)q.ask=null;return}
q.t+=e;
if(q.ph===1){L.to=0;if(L.o<.04&&q.t>.5){/* 문이 닫혔다. 이제 다음 층을 짓는다 */q.ph=2;q.t=0;let f0=I.f,Y=S.yaw-I.lift[2]-I.b.h,H=S.h-I.lift[2]-I.b.h,pit=S.pit,cy={y:yt.y,k:yt.k,h:yt.h};S.auto=null;let cb=q.cb;q.cb=null;V("gear",null,.3);try{cb()}catch(x){kl?.(x)}nC[0].x=1e9;aC=1e9;let J=g.inside;if(!J||!J.lift){q.ph=0;return}hwxSmB(J);J.lfL&&(J.lfL.o=0,J.lfL.to=0);let[x,z]=me(J.b,...hwxLW(J,F(a,-.4,.4),F(d,.55,1.15)));S.p.set(x,J.y+.012,z);S.v.set(0,0,0);S.yaw=ke(Y+J.lift[2]+J.b.h);S.h=ke(H+J.lift[2]+J.b.h);S.pit=pit;Object.assign(yt,cy);if(yt.h!==void 0)yt.h=void 0;q.f0=f0;q.f1=J.f;q.T=F(1.5+Math.abs(J.f-f0)*.28,1.6,9);q.ask=J;hwxLfT(J,f0+1,J.f>f0?"u":"d")}return}
if(q.ph===2){let k=F(q.t/q.T,0,1),s=k*k*(3-2*k),n=Math.round(q.f0+(q.f1-q.f0)*s);L.to=0;hwxLfT(I,n+1,q.f1>q.f0?"u":q.f1<q.f0?"d":"");k>.05&&k<.95&&(S.p.y=I.y+.012+Math.sin(g.t*31)*.0016);if(k>=1){q.ph=0;q.t=0;V("ding");L.to=1;ot(`${I.f+1}층입니다.`)}}}
/* 층을 고르면 칸 안에서는 진짜로 움직인다 */
function hwxLfGo(cb){let I=g.inside;if(!I?.lift||!hwxSd.in||hwxSd.ph)return!1;hwxSd.cb=cb;hwxSd.ph=1;hwxSd.t=0;S.auto=null;S.hold=0;return!0}
