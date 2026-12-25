/* ===== 경찰 2: 다가와서 제압하기, 여섯 번째 별, 특수부대, 사람끼리 겹치지 않기 ===== */
var hxp={hv:0,h5:0,t5:0,sep:0,fb:12,ht:0,say:0};
/* 뒤쫓는 속도: 상대가 걸으면 더 빨리 걸어 붙고, 뛰면 함께 뛴다 */
function hxpV(e,s,far){let v=s?.v,ps=v&&v.x!==void 0?Math.hypot(v.x,v.z):+v||0,mx=e.sw_?7.0:e.cop?6.1+Math.min(5,g.want)*.1:5.1+(e.bold||.5)*.7;return far?F(ps+1.7,e.cop?5:4.7,mx):F(ps+1.5,2.1,mx)}
var hxpStill=()=>Math.hypot(S.v.x,S.v.z)<1.1&&!S.atk&&!(S.fireT>0);
/* 달아나는 사람을 덮쳐 넘어뜨린다 */
function hxpTk(e,d,a){if(!e.cop||e.gunner&&!e.sw_||g.mode!=="foot"||S.down>0||g.inside||g.talk||e.stag>0)return;e.tkT=(e.tkT??_(1.5,3))-d;if(e.tkT>0||a>2.3||a<.8||Math.hypot(S.v.x,S.v.z)<2.2)return;e.tkT=_(4,7);let ok=Math.random()<(e.sw_?.8:.42+g.want*.05)*(S.guard>g.t||S.block?.3:1);e.stag=ok?.7:1.3;V("swish",e.p);if(ok){S.down=Math.max(S.down,.95);S.v.multiplyScalar(.35);xc(e.sw_?9:4,e,"제압");g.shake=Math.max(g.shake,.7);Ot(e,gt(["잡았다! 엎드려!","도망 못 간다!","손 뒤로!"]))}}
/* 총을 든 경찰도 멀뚱히 서 있지 않고 거리를 좁힌다 */
function hxpGa(e,s,a){let k=e.sw_?9:13;return a>k?iM(e,s.p.x,s.p.z,hxpV(e,s,a>k+7)):null}
var hxpDm=e=>e.sw_?8.5:7,hxpAc=e=>e.sw_?.12:0,hxpCd=e=>e.sw_?_(.4,.85):_(.7,1.5);
/* 여럿이 쏴도 한꺼번에 다 맞지는 않는다 */
var hxpHg=(i,e)=>{if(!i)return!0;if(g.t<(hxp.hg||0))return!1;hxp.hg=g.t+(e.sw_?.3:.42);return!0};
/* 여섯 번째 별: 별 다섯에서 큰 범죄를 거듭해야만 오른다 */
var hxpNeed=()=>vn("cop",[34,26,20,17,14,12]);
function hxpCap(e){let W=hwxW,s=Math.floor(g.want);if(s>=6)return 6;if(e>=1){hxp.hv+=e;if(s>=5)hxp.h5+=e}
 if(s>=5&&hxp.t5>75&&hxp.h5>=hxpNeed()*.6&&hxp.hv>=hxpNeed()&&e>=1)return 6;
 if(s>=5&&e>=1&&hxp.h5>=hxpNeed()*.35&&g.t-hxp.say>40){hxp.say=g.t;rt("note","무전: 특수부대 투입을 검토한다. 더 큰 범죄가 이어지면 되돌릴 수 없습니다.")}
 return 5.95}
function hxpTick(e,t,n,i){let s=Math.floor(g.want);if(s>=5)hxp.t5+=e;else if(s<1){hxp.hv=Math.max(0,hxp.hv-e*.05);hxp.h5=0;hxp.t5=0}
 if(s>=6&&!M.six){M.six=1;ot("특수부대가 투입됩니다. 이 수배는 숨거나 돈을 내도 지워지지 않습니다.",1);V("warn")}
 if(M.six&&s<6&&!g.dead&&!g.busy&&g.state==="play"&&!M.flags.nocop&&!g.track){g.want=6;hwxW.lk||={x:t,z:i}}
 if(s>=6&&!g.inside&&!g.track){hxpFb(e,t,n,i);hxpHn(e,t,n,i)}
 hxpSep(e)}
/* 섬광탄: 한곳에 숨어 버티면 던진다 */
function hxpFb(e,t,n,i){let W=hwxW;if(g.mode!=="foot"||!W.seen&&W.un>5)return;hxp.fb-=e*(Math.hypot(S.v.x,S.v.z)<1?1.6:1);if(hxp.fb>0)return;let p=Wt.find(q=>q.sw_&&q.st==="fight"&&q.D>5&&q.D<26);if(!p)return;hxp.fb=_(11,18);Ot(p,"섬광탄!");let x=t+_(-2,2),z=i+_(-2,2);setTimeout(()=>{if(g.mode!=="foot"||g.state!=="play")return;let q=tt(x,Ue(x,z,n+1)+.3,z);V("boom",q,.6);hn(q,tt(0,1,0),.4,1.4,2,4);let d=Math.hypot(S.p.x-x,S.p.z-z);if(d<9){let f=Math.cos(S.yaw)*(z-S.p.z)+Math.sin(S.yaw)*(x-S.p.x)>0?1:.55;g.pfl=Math.max(g.pfl||0,1.6*f*(1-d/14));g.shake=1.2}},900)}
/* 헬기 사수: 탐조등 안에 있으면 쏜다 */
function hxpHn(e,t,n,i){let H=hwxW.hel;if(!H||!H.on||H.lv)return;if(!H.six){H.six=1;H.hp=34;H.life=240}hxp.ht-=e;if(hxp.ht>0||Math.hypot(H.sx-t,H.sz-i)>5||!hwxW.seen)return;hxp.ht=hxp.ht<-4?_(1.4,2.2):_(.16,.9);let p=H.m.position;if(!_c(p.x,p.y-1.4,p.z,t,n+1.2,i)){hxp.ht=.6;return}let sp=g.mode==="car"&&g.car?g.car.v.length():Math.hypot(S.v.x,S.v.z),hit=Math.random()<F(.42-sp*.022,.08,.42);g.trc.push({a:[p.x,p.y-1.2,p.z],b:[t+(hit?0:_(-2,2)),n+(hit?1.1:.05),i+(hit?0:_(-2,2))],t:.12,c:"#ffd68a"});V("shot",p,.7);if(hit){if(g.mode==="foot")xc(8,null,"헬기 사격");else g.car?.damage?.(26,0,"hit")}}
/* 특수부대원 */
function hxpSw(o,k){o.a[0]=Xn("#1d2126");o.a[1]=Xn("#191c20");o.shoe=Xn("#0f1012");o.fat=.2;o.pat=8*20+256*4;o.m="m0";o.hd="hm0";o.fem=!1;o.H=1.03;return Object.assign(k,{sw_:1,hp:430,bold:1,brave:1,gunner:1,lg:1,wp:"baton"})}
hwxGG.sw_gr=()=>{let r=new Yn;
 /* 방탄모: 귀 덮개, 야간투시경 받침, 보안경 */
 r.geo3(new N.SphereGeometry(.128,22,14,0,6.2832,0,1.72).scale(.98,1.04,1.12).translate(0,1.672,.012),"black");for(let x of[-1,1])r.rbox(x*.115,1.575,.0,.035,.095,.085,"black",0,.014);r.rbox(0,1.735,.142,.05,.05,.02,"metal_k",0,.006);r.rbox(0,1.63,.125,.17,.052,.03,"black",0,.014);r.rbox(0,1.633,.139,.15,.038,.012,"metal_k",0,.01);r.geo3(new N.SphereGeometry(.098,20,12,0,6.2832,1.5,1.2).scale(.92,1.05,1.3).translate(0,1.628,.052),"rubber");
 /* 방탄조끼: 판, 탄창 주머니 셋, 무전기, 어깨끈, 등판 */
 r.rbox(0,1.05,.115,.33,.34,.055,"rubber",0,.022);r.rbox(0,1.05,-.118,.33,.35,.05,"rubber",0,.022);for(let x of[-.1,0,.1]){r.rbox(x,1.045,.158,.082,.145,.036,"black",0,.01);r.box(x,1.165,.16,.07,.02,.03,"rubber")}for(let x of[-1,1]){r.rbox(x*.115,1.385,0,.05,.028,.23,"rubber",0,.01);r.rbox(x*.172,1.08,0,.03,.22,.20,"rubber",0,.01)}r.rbox(-.12,1.27,.155,.045,.09,.03,"black",0,.006);r.cyl(-.135,1.355,.155,.005,.10,"black",.005,6);r.rbox(0,1.30,.146,.13,.04,.006,"light",0,.002);r.rbox(0,1.24,-.146,.20,.055,.006,"light",0,.002);
 return r};
var hxpM=new N.Matrix4,hxpE=new N.Euler,hxpC8=C8;C8=function(){hxpC8();let k=0;for(let p of Wt){if(!p.sw_||p.D>75||p.st==="down"||p.dead||k++>14)continue;let h=(p.L.H||1);hxpM.makeRotationY(p.h);hxpM.scale(tt(h,h,h));hxpM.setPosition(p.p.x,p.p.y,p.p.z);Pa("sw_gr",16,hxpM,{a:[p.L.a[0],p.L.a[1],p.L.a[2],0],b:[0,0,0,0],c:[.05,0,.95,0]},{shadow:!0})}};
/* 사람끼리, 그리고 주인공과 겹치지 않게 서로 밀어낸다 */
function hxpSep(e){let L=[];for(let p of Wt)if(p.D<32&&p.st!=="down"&&!p.dead&&!p.clerk&&!p.pose_&&p.pose!==7&&p.pose!==17&&p.pose!==21&&p.pose!==26)L.push(p);let bl=(x,y,z)=>g.inside?g.inside.blocked?.(x,y,z):Un(x,y,z,.18),mv=(p,x,z)=>{let X=p.p.x+x,Z=p.p.z+z;if(!bl(X,p.p.y+.9,Z)){p.p.x=X;p.p.z=Z}},k=1-Math.exp(-24*e);
 for(let a=0;a<L.length;a++){let p=L[a];for(let b=a+1;b<L.length;b++){let q=L[b],dx=q.p.x-p.p.x,dz=q.p.z-p.p.z;if(dx>.7||dx<-.7||dz>.7||dz<-.7||Math.abs(q.p.y-p.p.y)>1.2)continue;let R=p.pal&&q.pal?.5:.62,d=Math.hypot(dx,dz);if(d>=R)continue;if(d<.02){dx=Math.sin(p.id);dz=Math.cos(p.id);d=1}let o=(R-Math.min(d,R))*k*(d===1?.3:1)+(d===1?.02:0),fp=p.st==="post"||p.stay&&p.st==="idle",fq=q.st==="post"||q.stay&&q.st==="idle",wp_=fp?fq?.5:0:fq?1:.5;dx/=d;dz/=d;mv(p,-dx*o*wp_,-dz*o*wp_);mv(q,dx*o*(1-wp_),dz*o*(1-wp_))}
 if(g.mode==="foot"&&!g.act&&S.down<=0&&!S.hold&&p.st==="fight"){let dx=p.p.x-S.p.x,dz=p.p.z-S.p.z,d=Math.hypot(dx,dz);if(d<.78&&d>.01&&Math.abs(S.p.y-p.p.y)<1)mv(p,dx/d*(.78-d)*k,dz/d*(.78-d)*k)}}}
{let k=k8;k8=function(e,t,n,i){k(e,t,n,i);hxpTick(e,t,n,i)}}
{let b=bs;bs=function(k){if(g.want>=6&&M.six&&!g.dead&&!g.busy&&k!==6&&!M.flags.nocop){ot("별 여섯 개는 지워지지 않습니다. 체포되거나 쓰러져야 끝납니다.",1);return 1}M.six=0;hxp.hv=hxp.h5=hxp.t5=0;return b(k)}}
