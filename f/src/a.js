/* ===== 이동·조준·총기 ===== */
var hwxP={x:0,y:0,tx:0,ty:0,on:0,seen:0,out:1,sc:0,lx:0,ly:0,ads:0,adsB:0,inT:0};
function hwxFP(){return g.mode==="foot"&&yt.mode===2&&g.state==="play"&&!g.ui&&!g.work&&!g.track&&!g.cine&&!g.wheel&&!hwxG.on&&!E0()&&B.src==="key"&&hwxP.seen&&!document.pointerLockElement&&!(S.down>0)&&!g.dead}
function hwxOn(){return hwxP.on&&!S.scope&&yt.mode===2&&g.mode==="foot"}
function hwxDir(v){let c=g.cam;if(!hwxOn())return c.getWorldDirection(v);c.updateMatrixWorld();return v.set(hwxP.x,hwxP.y,.5).unproject(c).sub(c.position).normalize()}
function hwxXY(t,n){return hwxOn()?[(hwxP.x+1)/2*t,(1-hwxP.y)/2*n]:[t/2,n/2]}
function hwxSD(v,a,to,w,e){let d=v-to,t=(a+w*d)*e,k=Math.exp(-w*e);return[to+(d+t)*k,(a-w*t)*k]}
function hwxTurn(y,e){let d=ke(S.h-y),w=17,v=S.hv||0,t=(v+w*d)*e,k=Math.exp(-w*e);S.hv=(v-w*t)*k;S.h=ke(y+(d+t)*k)}
function hwxVel(vx,vz,e){if(!S.gr){S.ax=S.az=0;S.v.x=Vt(S.v.x,vx,1.4,e);S.v.z=Vt(S.v.z,vz,1.4,e);return}let w=Math.hypot(vx,vz)>.1?16:19;[S.v.x,S.ax]=hwxSD(S.v.x,S.ax||0,vx,w,e);[S.v.z,S.az]=hwxSD(S.v.z,S.az||0,vz,w,e)}
function hwxFol(e){let w=S.aim||S.fireT>0?90:g.inside?48:30;if(yt.mode===2||S.scope||yt.fx===void 0||Math.hypot(yt.fx-S.p.x,yt.fz-S.p.z)>3.5||g.dt<=0){yt.fx=S.p.x;yt.fz=S.p.z;yt.fvx=yt.fvz=0}else{[yt.fx,yt.fvx]=hwxSD(yt.fx,yt.fvx||0,S.p.x,w,e);[yt.fz,yt.fvz]=hwxSD(yt.fz,yt.fvz||0,S.p.z,w,e)}ms.x=yt.fx;ms.z=yt.fz}
/* 시점 회전: 마우스 입력을 고르게 풀고, 1인칭에서는 포인터 위치로 조준점과 회전을 정한다 */
function hwxLook(n,i,e){let P=hwxP,fp=hwxFP();if(fp!==!!P.on){P.on=fp?1:0;P.x=P.y=0;let g$=Ie("#gl");g$&&(g$.style.cursor=fp?"none":"")}
 P.lx+=n;P.ly+=i;let k=1-Math.exp(-36*e),a=P.lx*k,b_=P.ly*k;P.lx-=a;P.ly-=b_;if(Math.abs(P.lx)+Math.abs(P.ly)<1e-5)P.lx=P.ly=0;
 if(!P.on)return P.sc=0,[a,b_];
 let c=g.cam,th=Math.tan(35*Math.PI/180);
 if(!!S.scope!==!!P.sc){P.sc=S.scope?1:0;let s=S.scope?1:-1;S.yaw-=s*Math.atan(P.tx*th*c.aspect);S.pit=F(S.pit-s*Math.atan(P.ty*th),-.9,1.15);if(!S.scope){P.x=P.tx;P.y=P.ty}}
 let q=1-Math.exp(-30*e);P.x+=(P.tx-P.x)*q;P.y+=(P.ty-P.y)*q;
 if(!P.out){let z=S.scope?S.zm/70*1.5:S.aim?.6:1,dz=S.scope?.82:S.aim?.42:.26,f=(v,d)=>{let m=Math.abs(v);return m<d?0:Math.sign(v)*Math.pow((m-d)/(1-d),1.45)},sn_=M.opt.sens||1,ty=M.opt.inv?-1:1;
  let gx=-f(P.tx,dz)*3.3*z*sn_,gy=-f(P.ty,dz+.1)*2*z*sn_*ty;P.gx=Vt(P.gx||0,gx,12,e);P.gy=Vt(P.gy||0,gy,12,e);if(Math.abs(P.gx)+Math.abs(P.gy)>.01)yt.idle=0;S.yaw+=P.gx*e;S.pit=F(S.pit+P.gy*e,-.9,1.15)}else P.gx=P.gy=0;
 return[a,b_]}
{let P=hwxP,mv=e=>{if(e.pointerType&&e.pointerType!=="mouse")return;P.seen=1;P.out=0;P.tx=F(e.clientX/innerWidth*2-1,-1,1);P.ty=F(1-e.clientY/innerHeight*2,-1,1);if(B.src==="touch"&&!B.touch)B.src="key";if(!document.pointerLockElement){if(P.on&&S.scope){B.mdx+=(e.movementX||0)*1.4;B.mdy+=(e.movementY||0)*1.4}else if(g.wheel&&B.src==="key"){B.mdx+=e.movementX||0;B.mdy+=e.movementY||0}}};
 addEventListener("pointermove",mv,!0);
 addEventListener("pointerdown",e=>{if(e.pointerType==="touch")P.seen=0;else mv(e)},!0);
 document.documentElement.addEventListener("mouseleave",()=>{P.out=1});addEventListener("blur",()=>{P.out=1});
 addEventListener("mousedown",e=>{if(document.pointerLockElement||e.target?.id!=="gl"||g.mode!=="foot"||g.state!=="play"||B.src==="touch")return;if(e.button===2)ks.M2=1;if(e.button===0&&(P.on||ks.M2))ks.M0=1});
 addEventListener("wheel",e=>{if(g.mode!=="foot"||g.state!=="play"||g.ui||E0()||g.map||e.target?.id!=="gl")return;P.wz=(P.wz||0)+e.deltaY;if(Math.abs(P.wz)>=60){B.wst=Math.sign(P.wz);P.wz=0}},{passive:!0})}

/* 1인칭 손과 총 */
function hwxView(){if(!(yt.mode===2||hwsAds())||g.mode!=="foot"||S.scope||S.swim||S.down>0||g.gun3||g.cine||g.wheel||S.hold)return;let e=ri(),g$=ee[e];if(!(g$.gun||g$.c==="m"||g$.thr&&Pe()[e]>0))return;let P=hwxP,c=g.cam,dt=Math.min(g.dt||.016,.05);
 if(yt.mode!==2&&hwsA.on<g.t-.1){P.ads=.0}hwsA.on=g.t;P.ads=Vt(P.ads,S.aim&&g$.gun&&!(S.rl>0)?1:0,M.gcfg?.[e]?.stk==='lstk'?18:13,dt);let a=P.ads,F$=hwxV[0],R=hwxV[1],Up=hwxV[2],C=hwxV[3];hwxDir(F$);let cf=c.getWorldDirection(hwxV[4]);F$.lerp(cf,.25*(1-a)).normalize();R.crossVectors(F$,tt(0,1,0)).normalize();Up.crossVectors(R,F$).normalize();
 let bob=Math.sin(S.ph)*.012*F(S.am,0,1.2)*(1-a*.85),bo2=Math.abs(Math.cos(S.ph))*.01*F(S.am,0,1.2)*(1-a*.85),rl=S.rl>0?Math.sin(F(1-S.rl/S.rlD,0,1)*Math.PI):0,k=S.bk||0,run=!S.aim&&!(S.fireT>0)&&!(S.rl>0)&&Math.hypot(S.v.x,S.v.z)>4.6?1:0;P.run=Vt(P.run||0,run,8,dt);
 let sw=S.atk?Math.sin(F(S.atk.t,0,1)*Math.PI):0,top=hwxTop(e),two=g$.two,fz=two?Cn(.36,.17,a):.42,rx=Cn(two?.15:.17,0,a),uy=Cn(two?-.19:-.17,g$.gun?-hwsSy(e):-(top+.03),a);
 C.copy(c.position).addScaledVector(F$,fz-k*1.1+a*.06).addScaledVector(R,rx+bob).addScaledVector(Up,uy-bo2-rl*.13-P.run*.06);
 let pt=k*1.6-rl*.7-P.run*.35-sw*1.2,yw=P.run*.7+sw*.8;let f2=hwxV[5].copy(F$).applyAxisAngle(R,pt).applyAxisAngle(Up,yw),r2=hwxV[6].crossVectors(f2,Up).normalize(),u2=hwxV[7].crossVectors(r2,f2).normalize();
 hwxM.set(-r2.x,u2.x,f2.x,C.x,-r2.y,u2.y,f2.y,C.y,-r2.z,u2.z,f2.z,C.z,0,0,0,1);let nm=hwxGN(e),cl=hwxGC[nm]||hwxC0;
 Ai(nm,k0,"PROP",{shadow:!0}).add(hwxM,cl[0],cl[1],[0,0,0,1]);
 hwsArm(e,g$,two,a,rl)}
var hwxV=Array.from({length:8},()=>tt()),hwxM=new N.Matrix4(),hwxM2=new N.Matrix4(),hwxM3=new N.Matrix4(),hwxC0=[[0,0,0,0],[0,0,0,0]];
function hwxArm(l){let r=new Yn(),seg=(a,b_,r0,r1,m)=>{let A=tt(...a),B$=tt(...b_),L=A.distanceTo(B$),M$=new N.Matrix4().compose(A.clone().lerp(B$,.5),new N.Quaternion().setFromUnitVectors(tt(0,1,0),B$.clone().sub(A).normalize()),tt(1,1,1));r.geo3(new N.CylinderGeometry(r1,r0,L,14),m,M$)};
 let h=l?[.012,-.045,.24]:[-.002,-.055,-.012],e=l?[.2,-.2,-.1]:[-.09,-.21,-.32],w=l?[.05,-.085,.155]:[-.02,-.09,-.09];
 r.sph(h[0],h[1],h[2],.034,"skin",.95);for(let i=0;i<4;i++)r.sph(h[0]+(l?-.022:.018),h[1]+(l?.018:.012)-(l?0:i*.016),h[2]+(l?i*.019-.028:.016),.0125,"skin");seg(h,w,.03,.028,"skin");seg(w,e,.041,.055,"paint");seg([w[0]*.96+h[0]*.04,w[1]*.96+h[1]*.04,w[2]*.96+h[2]*.04],w,.043,.043,"black");return r.build()}

/* ===== 총기 부속 ===== */
var HWS={
 optic:{n:"조준 장치",o:{dot:{},holo:{n:"홀로그램 조준경",d:"조준 배율은 낮지만 지향 사격도 덜 흩어집니다",p:62e4},x4:{},x8:{n:"8배율 망원경",d:"아주 멀리 봅니다. 조준할 때 걸음이 느려집니다",p:16e5}}},
 muz:{n:"총구",o:{sup:{},comp:{n:"보정기",d:"총구가 위로 튀는 것을 28% 줄입니다",p:55e4},brk:{n:"제퇴기",d:"반동을 42% 줄입니다. 소리는 더 멀리 퍼집니다",p:78e4},fh:{n:"소염기",d:"총구 불꽃을 감추고 덜 흩어집니다",p:46e4}}},
 mag:{n:"탄창",o:{mag:{},drum:{n:"드럼 탄창",d:"2.4배가 들어갑니다. 장전이 35% 느려집니다",p:98e4},fast:{n:"신속 탄창",d:"장전이 34% 빨라집니다",p:42e4}}},
 grip:{n:"손잡이",o:{grip:{},agrip:{n:"경사 손잡이",d:"반동을 18% 줄이고 장전이 10% 빨라집니다",p:52e4},bipod:{n:"양각대",d:"서서 조준할 때 반동이 절반 아래로 줍니다",p:88e4}}},
 bar:{n:"총열",o:{long:{n:"긴 총열",d:"피해 +8%, 거리 +35%",p:95e4},hvy:{n:"무거운 총열",d:"피해 +14%, 덜 흩어짐. 걸음이 조금 느려집니다",p:135e4},short:{n:"짧은 총열",d:"연사 +9%, 피해 -8%. 들고 움직이기 가볍습니다",p:6e5}}},
 trig:{n:"방아쇠",o:{trig:{n:"가벼운 방아쇠",d:"연사가 16% 빨라집니다",p:7e5},full:{n:"연발 조정간",d:"누르고 있으면 계속 나갑니다. 피해 -10%",p:18e5}}},
 stk:{n:"개머리판",o:{stock:{n:"완충 개머리판",d:"반동을 22% 줄입니다",p:58e4},lstk:{n:"경량 개머리판",d:"조준한 채로 더 빨리 걷습니다",p:5e5}}},
 las:{n:"레이저",o:{laser:{n:"붉은 레이저",d:"조준하지 않고 쏠 때 절반만 흩어집니다",p:66e4},laserg:{n:"초록 레이저",d:"낮에도 잘 보입니다. 지향 사격이 가장 정확합니다",p:12e5}}}};
for(let s in HWS)for(let k in HWS[s].o){let o=HWS[s].o[k];if(Eh[k])Object.assign(o,Eh[k]);Eh[k]=o;o.s=s}
var HWK={non:{n:"기본 마감",p:0},sand:{n:"사막 모래",p:18e4,c:["#b59b6c"]},od:{n:"올리브",p:18e4,c:["#4d5638"]},snow:{n:"눈밭",p:22e4,c:["#d9dcdd"]},navy:{n:"심해",p:22e4,c:["#1d3554"]},wine:{n:"와인",p:24e4,c:["#64202a"]},cherry:{n:"벚꽃",p:36e4,c:["#e3a5b4","#fff3f5",55]},camo:{n:"숲 위장",p:36e4,c:["#56623c","#23291a",51]},dcamo:{n:"사막 디지털",p:42e4,c:["#b8a47a","#6b5a3c",52]},ucamo:{n:"도시 디지털",p:42e4,c:["#8d949a","#30363b",52]},tiger:{n:"호랑이 줄",p:55e4,c:["#d98324","#17120e",53]},wave:{n:"파도 문신",p:62e4,c:["#1f4f6e","#e9f3f5",54]},gold:{n:"황금",p:32e5,c:["#e0a52a","#8a5a10",56]},plat:{n:"백금 새김",p:42e5,c:["#c9ced2","#5b6268",56]},neon:{n:"네온 회로",p:58e5,c:["#14181c","#27e6b0",57]},galaxy:{n:"은하",p:75e5,c:["#1b1038","#c58bff",58]}};
var hwxAt=e=>{let t=ee[e];if(!t.gun||t.sh)return[];let r=[];(t.zoom?["x8"]:t.pel?["dot","holo"]:t.c==="r"?["dot","holo","x4","x8"]:["dot","holo"]).forEach(k=>r.push(k));
 e==="rev"?r.push("comp"):t.nosup?r.push("comp","brk","fh"):r.push("sup","comp",...(t.c==="p"?[]:["brk"]),"fh");
 e==="rev"?r.push("fast"):e==="lmg"?r.push("mag","fast"):r.push("mag",...(t.auto?["drum"]:[]),"fast");
 t.two&&r.push("grip","agrip",...(t.c==="r"?["bipod"]:[]));r.push("long",...(t.two?["hvy"]:[]),"short");r.push("trig",...(!t.auto&&!t.pel&&!["rev","lever","snip"].includes(e)?["full"]:[]));t.two&&r.push("stock","lstk");r.push("laser","laserg");return r};
var hwxVer=0,hwxCache={};
function hwxEq(e){let c=(M.gcfg||={})[e];if(!c){c=M.gcfg[e]={};let o=M.wmod?.[e]||{};for(let k of["dot","x4","mag","grip","sup"])o[k]&&(c[Eh[k].s]=k)}if("undefined"in c){let o=M.wmod?.[e]||{};delete c.undefined;for(let k of["dot","x4","mag","grip","sup"])o[k]&&!c[Eh[k].s]&&(c[Eh[k].s]=k)}return c}
function hwxFl(e){let k=hwxCache[e];if(k&&k.v===hwxVer&&k.b===M&&k.g===M.gcfg?.[e])return k.r;let r={},c=ee[e]?.gun?hwxEq(e):{};for(let s in c)s!=="skin"&&c[s]&&(r[c[s]]=1);ee[e]?.qt&&(r.sup=1);hwxCache[e]={v:hwxVer,b:M,g:M.gcfg?.[e],r};return r}
function hwxE(e){let t=ee[e];if(!t?.gun)return t;let f=hwxFl(e),n={...t};
 f.long&&(n.dmg*=1.08,n.rng*=1.35);f.hvy&&(n.dmg*=1.14,n.sp=(n.sp||.006)*.65);f.short&&(n.dmg*=.92,n.cd*=.91,n.sp=(n.sp||.006)*1.12);
 f.trig&&(n.cd*=.84);f.full&&(n.auto=1,n.dmg*=.9,n.cd*=.72);f.fh&&(n.sp=(n.sp||.006)*.88);
 n.rc*=(f.comp?.72:1)*(f.brk?.58:1)*(f.grip?.68:1)*(f.agrip?.82:1)*(f.stock?.78:1);
 n.rl*=(f.fast?.66:1)*(f.drum?1.35:1)*(f.agrip?.9:1);n.mag=Math.round(t.mag*(f.mag?1.6:f.drum?2.4:1));return n}
var hwxMag=e=>hwxE(e).mag;
var hwxHip=e=>{let f=hwxFl(e);return(f.laserg?.42:f.laser?.55:1)*(f.holo?.85:1)};
var hwxBip=e=>hwxFl(e).bipod&&S.aim&&Math.hypot(S.v.x,S.v.z)<.6?.42:1;
var hwxSpd=e=>{let f=ee[e]?.gun?hwxFl(e):{};return(f.hvy?.94:1)*(f.short?1.05:1)};
var hwxAimS=e=>ee[e]?.gun&&hwxFl(e).lstk?.68:.45;
/* 부위·거리·탄종·방탄에 따라 달라지는 피해 */
function hwxDm(e,y,f,h){let a=e.am_||{},k=Object.keys(pl).find(i=>pl[i]===a)||"std",m=h>1.5?(k==="hp"?1.25:k==="ap"?1.1:1):h<.78?.68:h<1?.86:1;
 if(y.cop||y.vest||y.job==="guard")m*=h>1.5?1:{ap:1.1,hp:.42,rub:.6,bird:.3,slug:.9}[k]??.7;
 let r=e.c==="p"?28:e.c==="s"?22:e.c==="r"?90:1e9;f>r&&(m*=Math.max(.45,1-.55*(f-r)/Math.max(1,e.rng-r)));return m}
g.dn=[];
function hwxHit(p,v){if(!(v>0))return;g.dn.push({p:tt(p.p.x+_(-.15,.15),p.p.y+1.75,p.p.z+_(-.15,.15)),v:Math.round(v),t:.9,h:p.st==="down"});g.dn.length>14&&g.dn.shift()}
function hwxDN(e,t,n){for(let i=g.dn.length-1;i>=0;i--){let d=g.dn[i];d.t-=Math.min(g.dt||.016,.05);if(d.t<=0){g.dn.splice(i,1);continue}fs.copy(d.p);fs.y+=(.9-d.t)*.7;fs.project(g.cam);if(fs.z>1)continue;let s=F(15+d.v*.08,15,30);e.font=`800 ${s}px PretendardHW,sans-serif`;e.textAlign="center";e.globalAlpha=Math.min(1,d.t*3);e.lineWidth=3;e.strokeStyle="rgba(10,14,15,.7)";e.fillStyle=d.h?"#ff6b55":d.v>=90?"#ffb23c":"#fff";let X=(fs.x+1)/2*t,Y=(1-fs.y)/2*n;e.strokeText(d.v,X,Y);e.fillText(d.v,X,Y);e.globalAlpha=1}}

/* ---- 모양 합치기 ---- */
function hwxDec(name){let t=rc.geo[name];if(!t||!t.p)return null;let r=t.n,n=t.z?fS(Sa(t.p),r,3,2,Int16Array):new Int16Array(Sa(t.p).buffer),i=new Int8Array(Sa(t.nr).buffer),s=Sa(t.m),R={p:new Float32Array(r*3),n:new Float32Array(r*3),m:Uint8Array.from(s.subarray(0,r)),u:new Float32Array(r*2),x:new Uint8Array(r*4)};
 for(let d=0;d<r*3;d++)R.p[d]=n[d]*t.s,R.n[d]=i[d]/127;if(t.uv){let d=t.z?fS(Sa(t.uv),r,2,2,Int16Array):new Int16Array(Sa(t.uv).buffer);for(let m=0;m<r*2;m++)R.u[m]=d[m]*t.us}if(t.ex){let d=Sa(t.ex);if(t.z)for(let a=0;a<4;a++)for(let b=0;b<r;b++)R.x[b*4+a]=d[a*r+b];else R.x.set(d.subarray(0,r*4))}let h=Sa(t.i),u=t.z?fS(h,h.length/(t.big?4:2),1,t.big?4:2,t.big?Uint32Array:Uint16Array).buffer:h.buffer;R.i=Array.from(t.big?new Uint32Array(u):new Uint16Array(u));return R}
function hwxAddR(R,rr,M$){let v=R.p.length/3,p=rr.p,n=rr.n,c=rr.v,P=new Float32Array(R.p.length+p.length),N$=new Float32Array(P.length),m=new Uint8Array(v+c),U_=new Float32Array((v+c)*2),X=new Uint8Array((v+c)*4);P.set(R.p);N$.set(R.n);m.set(R.m);U_.set(R.u);X.set(R.x);P.set(p,v*3);N$.set(n,v*3);U_.set(rr.u,v*2);for(let i=0;i<c;i++)m[v+i]=rr.m[i*4];R.p=P;R.n=N$;R.m=m;R.u=U_;R.x=X;for(let i of rr.i)R.i.push(v+i);return R}
function hwxBld(R){let v=R.p.length/3,c=new Uint8Array(v*4),h=new N.BufferGeometry();for(let i=0;i<v;i++)c[i*4]=R.m[i];h.setAttribute("position",new N.BufferAttribute(R.p,3));h.setAttribute("normal",new N.BufferAttribute(R.n,3));h.setAttribute("aM",new N.InterleavedBufferAttribute(new N.InterleavedBuffer(c,4),1,0));h.setAttribute("aU",new N.BufferAttribute(R.u,2));h.setAttribute("aE",new N.BufferAttribute(R.x,4,!0));h.setIndex(new N.BufferAttribute(v>65535?new Uint32Array(R.i):new Uint16Array(R.i),1));h.computeBoundingSphere();return h}
var hwxRaw={},hwxGC={},hwxPv=null;
function hwxGR(e){return hwxRaw["w_"+e]||=(()=>{let g$=hwxGG["w_"+e]?Ws("w_"+e):ju["w_"+e];if(g$&&!g$.hwx){let q=g$.attributes,v=q.position.count,R={p:Float32Array.from(q.position.array),n:new Float32Array(v*3),m:new Uint8Array(v),u:Float32Array.from(q.aU.array),x:Uint8Array.from(q.aE.array),i:Array.from(g$.index.array)};for(let i=0;i<v;i++){R.n[i*3]=q.normal.getX(i);R.n[i*3+1]=q.normal.getY(i);R.n[i*3+2]=q.normal.getZ(i);R.m[i]=q.aM.data.array[i*4]}return R}return hwxDec("w_"+e)})()}
function hwxTop(e){let c=hwxFl(e),t=hwxAn(e);return c.dot||c.holo||c.x4||c.x8?t.top+.034:t.top}
var hwxAnC={};
function hwxAn(e){if(hwxAnC[e])return hwxAnC[e];let R=hwxGR(e);if(!R)return{top:.05,mz:.15,by:0,bot:-.03};let P=R.p,n=P.length/3,mz=-9,top=-9,bot=9,sy=0,c=0,sz=-9,bz=9;for(let i=0;i<n;i++){let z=P[i*3+2],y=P[i*3+1];mz=Math.max(mz,z);bz=Math.min(bz,z);Math.abs(z-.03)<.07&&(top=Math.max(top,y))}let ymn=9,ymx=-9;for(let i=0;i<n;i++){let z=P[i*3+2],y=P[i*3+1];if(z>mz-.02){ymn=Math.min(ymn,y);ymx=Math.max(ymx,y)}z>.1*Math.max(1,mz/.4)&&z<.45*mz+.06&&Math.abs(P[i*3])<.03&&(bot=Math.min(bot,y))}if(bot>1)bot=0;return hwxAnC[e]={top,mz,bz,by:(ymn+ymx)/2,bot}}
function hwxCfg(e){let c={...hwxEq(e)};hwxPv&&hwxPv.e===e&&(hwxPv.k?c[hwxPv.s]=hwxPv.k:delete c[hwxPv.s]);return c}
function hwxGN(e){if(!ee[e]?.gun)return"w_"+e;let c=hwxCfg(e),ks$=Object.keys(c).filter(k=>c[k]&&!(k==="skin"&&c[k]==="non")).sort();if(!ks$.length||ee[e].sh&&!c.skin)return"w_"+e;let nm="w_"+e+"~"+ks$.map(k=>c[k]).join("-");if(ju[nm])return nm;
 let B$=hwxGR(e);if(!B$)return"w_"+e;let R={p:B$.p,n:B$.n,m:Uint8Array.from(B$.m),u:B$.u,x:B$.x,i:B$.i.slice()},a=hwxAn(e),r=new Yn(),two=ee[e].two,has=k=>Object.values(c).includes(k),cyl=(R0,z0,z1,x0,y0,m,R1=R0,s=16)=>r.geo3(new N.CylinderGeometry(R1,R0,z1-z0,s).rotateX(Math.PI/2).translate(x0,y0,(z0+z1)/2),m),tb=(R0,ri$,z0,z1,y0,m)=>{cyl(R0,z0,z1,0,y0,m);r.geo3(new N.TorusGeometry((R0+ri$)/2,(R0-ri$)/2,8,20).translate(0,y0,z1),m);r.geo3(new N.TorusGeometry((R0+ri$)/2,(R0-ri$)/2,8,20).translate(0,y0,z0),m)};
 let ro=two?.022:.004;if(has("dot")){r.box(0,a.top-.004,.02,.022,.012+ro,.05,"metal_k");{let y=a.top+.026+ro,op=(q,f)=>{let g_=new N.CylinderGeometry(q,q,.047,24,1,!0).rotateX(Math.PI/2).translate(0,y,.0215);if(f){let I=g_.index.array;for(let i=0;i<I.length;i+=3){let t=I[i];I[i]=I[i+1];I[i+1]=t}g_.attributes.normal.array.forEach((v,i,A)=>A[i]=-v)}r.geo3(g_,"black")};op(.0205,0);op(.0178,1);for(let z of[-.002,.045])r.geo3(new N.TorusGeometry(.0192,.0017,8,24).translate(0,y,z),"black")}r.box(.021,a.top+.018+ro,.018,.012,.014,.02,"metal_k");r.cyl(0,a.top+.045+ro,.022,.006,.006,"metal_k")}
 if(has("holo")){r.box(0,a.top-.004,.02,.032,.013+ro,.085,"metal_k");for(let s of[-1,1])r.box(s*.021,a.top+.006+ro,.04,.004,.042,.05,"black");r.box(0,a.top+.046+ro,.04,.046,.004,.05,"black");for(let i=0;i<2;i++)r.box((i-.5)*.012,a.top+.010+ro,-.023,.008,.006,.003,"rubber")}
 for(let[k,L,q]of[["x4",.15,.017],["x8",.24,.021]])if(has(k)){let y=a.top+.036;cyl(.013,-.02,L-.02,0,y,"black");cyl(q,L-.05,L+.02,0,y,"black",q*1.15);cyl(.018,-.05,-.01,0,y,"black");cyl(q*.95,L+.019,L+.0205,0,y,"glass");for(let z of[.015,L-.07])r.box(0,a.top-.004,z,.02,.03,.018,"metal_k");r.cyl(0,y+.011,.05,.009,.012,"metal_k")}
 if(has("sup")){let L=two?.2:.14,q=two?.02:.0165;cyl(q,a.mz-.012,a.mz+L,0,a.by,"metal_k");for(let i=0;i<4;i++)cyl(q+.0012,a.mz+.02+i*L*.2,a.mz+.026+i*L*.2,0,a.by,"black")}
 if(has("comp")){cyl(.0145,a.mz-.01,a.mz+.05,0,a.by,"metal_k");for(let i=0;i<3;i++)r.box(0,a.by+.012,a.mz+.006+i*.014,.013,.005,.006,"black")}
 if(has("brk")){cyl(.016,a.mz-.01,a.mz+.07,0,a.by,"metal_k");for(let s of[-1,1])for(let i=0;i<2;i++)r.box(s*.016,a.by-.008,a.mz+.018+i*.028,.012,.016,.014,"black")}
 if(has("fh")){cyl(.0095,a.mz-.01,a.mz+.012,0,a.by,"metal_k");for(let i=0;i<4;i++){let t=i*Math.PI/2+.4;r.box(Math.cos(t)*.009,a.by+Math.sin(t)*.009-.003,a.mz+.035,.006,.006,.05,"black",0)}}
 if(has("long"))cyl(.0085,a.mz-.02,a.mz+(two?.11:.05),0,a.by,"metal_k");if(has("hvy")){cyl(.0165,a.mz*.55,a.mz-.02,0,a.by,"steel");for(let i=0;i<4;i++)cyl(.0175,a.mz*.6+i*a.mz*.08,a.mz*.6+i*a.mz*.08+.006,0,a.by,"black")}
 if(has("mag"))r.box(0,hwxMg(e)-.055,hwxMg(e,1),.022,.07,.045,"metal_k");if(has("drum")){let y=hwxMg(e)-.03,z=hwxMg(e,1);r.geo3(new N.CylinderGeometry(.062,.062,.05,26).rotateZ(Math.PI/2).translate(0,y,z),"metal_k");r.geo3(new N.CylinderGeometry(.03,.03,.056,18).rotateZ(Math.PI/2).translate(0,y,z),"steel")}if(has("fast"))r.box(0,hwxMg(e)-.014,hwxMg(e,1),.026,.016,.05,"metal_y");
 let gz=Math.min(.27,a.mz*.42);if(has("grip")){r.rbox(0,a.bot-.085,gz,.026,.09,.03,"black",0,.01)}if(has("agrip"))for(let i=0;i<4;i++)r.box(0,a.bot-.012-i*.007,gz+.03-i*.018,.024,.016,.022,"black");
 if(has("bipod"))for(let s of[-1,1]){let g$=new N.CylinderGeometry(.005,.006,.17,8).translate(0,-.085,0).rotateX(-.35).rotateZ(s*.35).translate(s*.012,a.bot,a.mz*.62);r.geo3(g$,"metal_k")}
 if(has("stock"))r.rbox(0,a.by-.075,a.bz-.012,.032,.12,.03,"rubber",0,.008);if(has("lstk"))for(let s of[-1,1])r.box(s*.011,a.by-.01,a.bz-.02,.005,.03,.05,"alu");
 for(let[k,m]of[["laser","metal_r"],["laserg","metal_g"]])if(has(k)){let z=Math.min(a.mz*.6,.34);r.box(two?.028:0,two?a.by-.012:a.bot-.022,two?z:.1,.018,.02,.055,"black");cyl(.0055,(two?z:.1)+.027,(two?z:.1)+.031,two?.028:0,two?a.by-.002:a.bot-.012,m)}
 if(has("trig")||has("full"))r.box(0,a.top-.075,.02,.006,.006,.02,has("full")?"metal_r":"metal_y");
 let sk=HWK[c.skin];if(sk?.c){let pt=Bu("paint"),set=new Set(["black","metal_k","gloss","wood_d","succ"].map(Bu)),cnt=0,n=R.m.length;for(let i=0;i<n;i++){let y=R.p[i*3+1],z=R.p[i*3+2];if(set.has(R.m[i])&&!(y<a.top-.1&&z<.03&&z>-.09&&!two))R.m[i]=pt}hwxGC[nm]=[[Xn(sk.c[0]),Xn(sk.c[1]||sk.c[0]),0,0],[0,sk.c[2]||50,0,0]]}
 R=hwxAddR(R,r);ju[nm]=hwxBld(R);ju[nm].hwx=1;return nm}
function hwxMg(e,z){let k="mg"+e;if(!hwxAnC[k]){let R=hwxGR(e),P=R.p,n=P.length/3,y=9,zz=0,q=ee[e].two?[.0,.3]:[-.09,.02];for(let i=0;i<n;i++)if(P[i*3+2]>q[0]&&P[i*3+2]<q[1]&&P[i*3+1]<y)y=P[i*3+1];let s=0,c=0;for(let i=0;i<n;i++)P[i*3+2]>q[0]&&P[i*3+2]<q[1]&&P[i*3+1]<y+.02&&(s+=P[i*3+2],c++);hwxAnC[k]=[y,c?s/c:0]}return hwxAnC[k][z?1:0]}
function hwxChg(e){hwxVer++;delete rM[e];g.clip[e]!==void 0&&(g.clip[e]=Math.min(g.clip[e],Ys(e)));hwxG.k=""}
function hwxIcon(e){let c=UX(e);return c.hwxU||(c.hwxU=c.toDataURL())}
function hwxMod(e,shop){let t=ee[e],at_=hwxAt(e),own=k=>M.wmod?.[e]?.[k],nm=k=>k?(k in HWK?HWK[k].n:Eh[k].n):"기본";if(!t.gun)return ot("총을 먼저 꺼내세요.");
 let sub=(s,ti,ks$,tb)=>Lt({title:`${t.n} ${ti}`,sub:shop?"누르면 바로 답니다. 가진 것은 돈을 다시 내지 않습니다":"가진 부속을 바꿔 답니다",cls:shop?"clear":"",i:0,items:()=>ks$.map(k=>{let eq=(hwxEq(e)[s]||(s==="skin"?"non":""))===k,ow=!k||k==="non"||own(k),pr=k&&tb[k]?.p||0;return{t:k?tb[k].n:"떼기 (기본)",d:k?tb[k].d||"":"",sw:tb[k]?.c?.[0],r:eq?"장착 중":ow?"보유":lt(pr),off:!ow&&!shop,why:"총포상에서 살 수 있습니다.",hov:()=>{hwxPv={e,s,k:k||null};delete rM[e]},act:()=>{let go=()=>{hwxEq(e)[s]=k||void 0;hwxChg(e);V("ok");Fn()};eq||(ow?go():fn(pr,"gear",`${t.n} ${tb[k].n}`,()=>{((M.wmod||={})[e]||={})[k]=1;go()}))}}}),onBack:()=>{hwxPv=null;delete rM[e]},pane:()=>gD(e),draw:hwxDraw(e)});
 Lt({title:`${t.n} 꾸미기`,sub:()=>shop?"부속과 도색":"총포상이 아니어도 가진 부속은 바꿔 달 수 있습니다",cls:shop?"clear":"",items:()=>[...Object.keys(HWS).map(s=>{let ks$=at_.filter(k=>Eh[k].s===s);return ks$.length?{t:HWS[s].n,d:`고를 수 있는 것 ${ks$.length}가지 · 보유 ${ks$.filter(own).length}가지`,r:nm(hwxEq(e)[s]),act:()=>sub(s,HWS[s].n,["",...ks$],Eh)}:null}),{t:"도색",d:`${Object.keys(HWK).length-1}가지 마감`,r:nm(hwxEq(e).skin||"non"),act:()=>sub("skin","도색",Object.keys(HWK),HWK)}].filter(Boolean),pane:()=>gD(e),draw:hwxDraw(e),onBack:()=>{hwxPv=null}})}
var hwxDraw=e=>p=>{let i=document.createElement("img");i.src=hwxIcon(e);i.style.cssText="width:min(260px,80%);display:block;margin:0 auto 10px";p.prepend(i)};

/* ===== 총기 목록 ===== */
var hwxG={on:0,k:"",t:0};
Object.assign(pk,{CapsLock:"spc",Backquote:"spc",KeyK:"glist",KeyO:"gmod",Digit5:"m1",Digit6:"m2",Digit7:"m3",Digit8:"m4",Digit9:"m5",Digit0:"m6"});
var hwxLst=()=>BX();
function hwxAmo(e,i){let L=Gy(e),k=L[i];if(!k)return;if(!$y(e).includes(k)){V("no");return ot(`${pl[k].n}이 없습니다. 총포상에서 살 수 있습니다.`,1)}if(k===Ua(e))return;_y(e,k);ot(`${ee[e].n} · ${pl[k].n}`)}
function hwxNear(k){let r=null,d=1e18;for(let o of Nn)if(o.shop===k){let c=(o.x-S.p.x)**2+(o.z-S.p.z)**2;c<d&&(d=c,r=o)}return r&&[r,Math.sqrt(d)]}
function hwxGL(e){let ok=g.mode==="foot"&&g.state==="play"&&!g.ui&&!E0()&&!g.work&&!g.track&&!g.dead&&!g.map&&!g.wheel,h=B.hit;
 if(!ok){if(hwxG.on)hwxGT(0);return}
 let w=ri(),g$=ee[w];
 if(h.glist)hwxGT(!hwxG.on);
 if(h.gmod){B.hit.gmod=!1;if(g$.gun){hwxGT(0);hwxMod(w,0);return}else ot("총을 꺼낸 다음 누르세요. K를 누르면 총기 목록이 열립니다.")}
 if(h.sx&&g$.gun)CI(w,-1);
 for(let i=0;i<6;i++)h["m"+(i+1)]&&(g$.gun?hwxAmo(w,i):0);
 if(B.wst){let s=B.wst;B.wst=0;hwxG.on?hwxStep(s):!S.aim&&i8(s)}
 if(!hwxG.on)return;
 let up=h.up||h.map,dn_=h.down;if(up||dn_){hwxStep(up?-1:1);h.up=h.down=h.map=h.phone=!1}
 if(h.left||h.right){g$.gun&&CI(w,h.right?1:-1);h.left=h.right=!1}
 if(h.start){hwxGT(0);h.start=!1}B.nav="";
 hwxG.t-=e;hwxG.t<=0&&(hwxG.t=.1,hwxGD())}
function hwxStep(s){let L=hwxLst(),i=L.indexOf(ri());L0(L[(i+s+L.length)%L.length]);hwxG.t=0}
function hwxGT(v){hwxG.on=v?1:0;hwxG.k="";let p=Ie("#gls");p.className=v?"on":"";v?(hwxG.t=0,V("ui"),hwxGD()):p.innerHTML=""}
function hwxGD(){let L=hwxLst(),w=ri(),g$=ee[w],inf=Fr(),rows=L.map((k,i)=>{let t=ee[k];return`<button data-w="${k}" class="${k===w?"on":""}">${k==="fist"?"<i></i>":`<img src="${hwxIcon(k)}" alt="">`}<span>${t.n}<small>${t.gun?`${t.cal?hwxCal[t.cal].n+" · ":""}<b style="color:${fM(k).col}">${fM(k).n}</b>`:h1[t.c]||"빈손"}</small></span><em>${t.gun||t.thr?inf?"∞":t.gun?`${xf(k)} / ${Math.max(0,Pe()[k]-xf(k))}`:Pe()[k]+"개":""}</em></button>`}).join("");
 let am="";if(g$.gun){let have=$y(w);am=`<h4>총탄 <small>U · J 또는 숫자 5–0</small></h4><div class="am">${Gy(w).map((k,i)=>{let o=pl[k],y=have.includes(k);return`<button data-a="${i}" class="${k===Ua(w)?"on":""}${y?"":" no"}"><kbd>${(i+5)%10}</kbd><span><b style="color:${o.col}">${o.n}</b><small>사람 ${Math.round(o.dmg*100)}% · 차 ${Math.round(o.car*100)}%</small></span><em>${inf?"∞":y?y1(w,k)+"발":"없음"}</em></button>`}).join("")}</div>`}
 let none=L.length<2?`<p>가진 총이 없습니다. 총포상에서 사세요.</p><button data-nav="1" class="nv">가까운 총포상 길 안내</button>`:"";
 let h=`<div class="hd"><b>총기 목록</b><button data-x="1">닫기 K</button></div><div class="ls">${rows}</div>${none}${am}${g$.gun?`<button class="nv" data-m="1">부속·도색 바꾸기 (O)</button>`:""}<p class="hp">↑↓·휠 총 바꾸기 &nbsp; ←→ 총탄 바꾸기</p>`;
 if(h!==hwxG.k){hwxG.k=h;let p=Ie("#gls"),s=p.querySelector(".ls")?.scrollTop||0;p.innerHTML=h;let l=p.querySelector(".ls");l.scrollTop=s;l.querySelector(".on")?.scrollIntoView({block:"nearest"})}}
{let p=document.createElement("div");p.id="gls";Ie("#ov").append(p);p.addEventListener("pointerdown",e=>{e.stopPropagation();let t=e.target.closest("button");if(!t)return;let d=t.dataset;if(d.x)hwxGT(0);else if(d.w){L0(d.w);hwxG.t=0}else if(d.a)hwxAmo(ri(),+d.a);else if(d.m){hwxGT(0);hwxMod(ri(),0)}else if(d.nav){let s=hwxNear("guns");if(s){let o=ds(s[0]);_n({x:o.x,z:o.z,n:s[0].nm});ot(`${s[0].nm}까지 ${Math.round(s[1])}m, 길을 안내합니다.`)}hwxGT(0)}})}
var hwxHud=e=>B.touch?"":`<div class="wk"><kbd>K</kbd> 목록${ee[e].gun?` <kbd>U</kbd> <b style="color:${fM(e).col}">${fM(e).n}</b> <kbd>O</kbd> 꾸미기`:""}</div>`;

/* ===== 점착 폭탄 ===== */
function hwxStick(n,p){n.pd=p;let a=n.p.x-p.p.x,c=n.p.z-p.p.z,r=Math.hypot(a,c)||1,A=Math.atan2(a,c)-p.h;n.po=[A,Math.min(r,.2),F(n.p.y-p.p.y,.55,1.55)];n.fl=0;if(!p.hbm){p.hbm=1;if(!p.key&&p.st!=="fight"){Ot(p,gt(["뭐야, 이거 뭐야! 떼어 줘!","몸에 뭐가 붙었어!","으악, 폭탄이잖아!"]));setTimeout(()=>{p.dead||p.st==="down"||p.inn||Ky(p,S.p.x,S.p.z)},700)}}Sn(.25,"폭발물 부착")}
function hwxStk(n){let p=n.pd;if(p.dead||!Wt.includes(p)){n.pd=null;let g$=fh(n.p.x,n.p.z,n.p.y+.4,.6);n.p.y=g$+.03;n.fl=1;return}let[A,r,y]=n.po,t=p.h+A,dn_=p.st==="down";n.p.set(p.p.x+Math.sin(t)*r*(dn_?.5:1),p.p.y+(dn_?.26:y),p.p.z+Math.cos(t)*r*(dn_?.5:1));n.h=t}
