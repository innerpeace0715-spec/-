/* ===== 카트식 운전: 드리프트, 급회전, 부스터 ===== */
var hwj={on:0,ch:0,lv:0,dir:0,b:0,g:.45,sh:0,fov:0,roll:0,sl:0,ln:0,tx:"",use:0,hop:0},hwjC=["#7fd4ff","#5cb8ff","#ffb02e","#ff4fd8"];
var hwjA=()=>g.mode==="car"&&g.car&&!g.ui&&!g.map&&!g.cine;
var hwjK=()=>M.opt.kart!==0;
function hwjW(c){let m=c.sp.M;return c.m==="car_bus"||c.m==="car_trk"||c.m==="car_box"||c.m==="car_mon"?.55:m.bike?.8:1}
/* 키: 스페이스=드리프트, 시프트=급회전, Q=부스터 */
function hwjDrv(e,t,s,o){let J=hwj,c=e;c.hj??=1;let sp=Math.hypot(c.v.x,c.v.z),gr=0;for(let w of c.wl)w.c&&gr++;gr=gr>1;
 let key=B.src==="key",pad=B.src==="pad",K=hwjK()&&!(g.track&&c.m==="car_f1")&&c.eng>0,dk=!!B.b.a,sk=!!(key?B.b.sprint:pad?B.b.b:B.b.turn),bk=!!(key?B.b.lb:pad?B.b.rb&&c.auto!==!1:B.b.bst),st=F(B.lx,-1,1);
 c.hj=1;J.sh=0;if(!K){J.on=J.b=0;J.ch=0;return}
 let k=hwjW(c),fw=c.gear>=0&&c.s>-1;
 /* 드리프트 시작: 빠르게 달리며 방향을 꺾고 스페이스 */
 if(!J.on&&dk&&fw&&gr&&sp>7.5&&Math.abs(st)>.22&&!J.lk){J.on=1;J.dir=Math.sign(st);J.ch=0;J.lv=0;J.t=0;c.v.y+=1.5*k;V("hwjhop",c.p)}
 if(!dk)J.lk=0;
 if(J.on){J.t+=t;if(!dk||sp<5||!fw){hwjEnd(c,dk);}
  else{c.hb=0;c.hbk=!1;let I=st*J.dir,ang=Math.atan2(c.v.x,c.v.z),w=Math.min(1.75,(13.5+6*k)/Math.max(8,sp))*(.62+.50*I)*k;ang-=J.dir*w*t;
   if(gr){c.hj=.24;let want=F(s,0,1)>.1?1:.55,ns=sp*(1-(.055+.12*(1-want))*t);c.v.x=Math.sin(ang)*ns;c.v.z=Math.cos(ang)*ns;let sl=(.34+.24*F(I,-.6,1))*(c.sp.M.bike?.55:1)*F(J.t*4,0,1),H=ang-J.dir*sl,d=ke(H-c.h);c.w.y=F(d*7.5,-3.4,3.4);J.ch+=t*(.62+.55*Math.max(0,I)+.25*want)*F(sp/16,.4,1.25);let L=J.ch>4?3:J.ch>2.3?2:J.ch>1?1:0;if(L>J.lv){J.lv=L;V("hwjlv",null,L);Ro(.2,.5,90)}J.g=Math.min(1,J.g+t*.055)}else c.w.y=F(-J.dir*1.1,-2,2)}}
 /* 급회전: 속도를 살린 채 머리를 홱 돌린다. 서 있으면 제자리에서 돈다 */
 if(sk&&!J.on&&Math.abs(st)>.15&&gr){J.sh=st;c.hj=.42;if(sp>4){let ang=Math.atan2(c.v.x,c.v.z),bw=c.s<0?-1:1,w=F(30/Math.max(6,sp),1.05,2.9)*k*st;ang-=w*t*bw;let ns=sp*(1-(sp>22?.55:.28)*Math.abs(st)*t);c.v.x=Math.sin(ang)*ns;c.v.z=Math.cos(ang)*ns;let H=(bw<0?ang+Math.PI:ang)-st*.10*bw;c.w.y=F(ke(H-c.h)*9,-3.6,3.6);c.hb=0}else if(s>.1||o>.1){c.w.y=-st*2.5*k;c.v.x*=1-2.2*t;c.v.z*=1-2.2*t}}
 /* 부스터 */
 let bo=0;if(J.b>0){J.b-=t;bo=1}if(bk&&J.g>.02&&s>.05&&fw){if(!J.use){J.use=1;V("hwjbst",c.p,2)}J.g=Math.max(0,J.g-t*.30);bo=1.15}else J.use=0;
 if(!J.use)J.g=Math.min(1,J.g+t*.012);
 if(bo&&gr){let top=Math.max(38,(c.sp.top||60)*1.18),a=(sp<top?13*k:2)*bo;c.v.x+=Math.sin(c.h)*a*t;c.v.z+=Math.cos(c.h)*a*t}
 J.bo=bo;
 /* 앞차 바람막이 */
 J.dr=0;if(sp>17&&fw){let ch=Math.cos(c.h),sh=Math.sin(c.h),f=o=>{let x=o.p.x-c.p.x,z=o.p.z-c.p.z,a=x*sh+z*ch,b=x*ch-z*sh;if(a>4&&a<22&&Math.abs(b)<1.9&&Math.abs(o.s)>10&&Math.cos(o.h-c.h)>.85)J.dr=1};for(let o of sn)o!==c&&f(o);if(!J.dr)for(let o of an)f(o.car)}
 if(J.dr){J.dt=(J.dt||0)+t;let a=3.2;c.v.x+=Math.sin(c.h)*a*t;c.v.z+=Math.cos(c.h)*a*t;J.g=Math.min(1,J.g+t*.05)}else J.dt=0}
function hwjEnd(c,held){let J=hwj;J.on=0;if(held)J.lk=1;if(J.lv&&!held){J.b=[0,.65,1.15,1.8][J.lv];J.bl=J.lv;V("hwjbst",c.p,J.lv);Ro(.6,.6,200)}J.ch=0;J.lv=0}
/* 불꽃: 드리프트 단계마다 색이 달라진다 */
var hwjSp=null,hwjP=[];
function hwjFx(e){let J=hwj,c=g.mode==="car"&&!g.dead?g.car:null;if(!c&&!hwjP.length&&!hwjSp?.count){hwjHud(null);return}
 if(!hwjSp){let G=new N.BufferGeometry();G.setAttribute("position",new N.Float32BufferAttribute([0,.5,0,-.5,.22,0,.5,.22,0,0,-.5,0],3));G.setIndex([0,1,2,1,3,2]);let m=new N.MeshBasicMaterial({transparent:!0,depthWrite:!1,blending:N.AdditiveBlending,toneMapped:!1,side:N.DoubleSide});hwjSp=new N.InstancedMesh(G,m,260);hwjSp.instanceColor=new N.InstancedBufferAttribute(new Float32Array(780),3);hwjSp.frustumCulled=!1;hwjSp.count=0;hwjSp.renderOrder=30;g.scene.add(hwjSp)}
 if(c&&!g.ui){let sp=Math.hypot(c.v.x,c.v.z),q=g.q<.8?.5:1;
  if(J.on||Math.abs(J.sh)>.3&&sp>9){let n=J.on?(J.lv?3:1)*q:1*q;for(let i=2;i<4;i++){let w=c.wl[i];if(!w?.c)continue;let p=c.toW(w.x,.05,w.z-w.r*.8,tt());if(J.on)for(let k=0;k<n;k++)Math.random()<n-k&&hwjP.length<240&&hwjP.push({p:p.clone(),v:tt(c.v.x*.35+_(-2.4,2.4),_(1.2,4.6),c.v.z*.35+_(-2.4,2.4)),l:_(.18,.42),L:.42,c:J.lv,w:_(.016,.034)});if(Math.random()<.45*q&&w.srf!==0)hn(p,tt(c.v.x*.12+_(-.5,.5),.8,c.v.z*.12+_(-.5,.5)),.75,1.2,3,3.2)}}
  if(J.bo){let m=c.sp.M;for(let s of[-1,1])if(!m.bike||s>0)for(let k=0;k<2;k++)Math.random()<q&&hwjP.push({p:c.toW(m.bike?.12:s*m.W*.30,.34,-m.L/2-.05,tt()),v:tt(c.v.x-Math.sin(c.h)*9+_(-.6,.6),_(-.2,.7),c.v.z-Math.cos(c.h)*9+_(-.6,.6)),l:_(.07,.16),L:.16,c:J.use?1:J.bl||2,w:_(.09,.17),f:1})}}
 let n=0,col=hwjFx.c||=hwjC.map(x=>new N.Color(x)),cp=g.cam.position,D=tt(),X=tt(),Z=tt();for(let i=hwjP.length;i--;){let p=hwjP[i];p.l-=e;if(p.l<=0){hwjP[i]=hwjP[hwjP.length-1];hwjP.pop();continue}p.f||(p.v.y-=13*e);p.p.addScaledVector(p.v,e);if(n>=260)continue;D.copy(p.v);let V_=D.length()||1;D.divideScalar(V_);Z.copy(cp).sub(p.p);X.crossVectors(D,Z).normalize();Z.crossVectors(X,D);let a=p.l/p.L,L=p.f?p.w*3.2:Math.min(.55,V_*.045+.05);hwxM1.makeBasis(X.multiplyScalar(p.w*(p.f?a+.4:1)),D.multiplyScalar(L),Z);hwxM1.setPosition(p.p);hwjSp.setMatrixAt(n,hwxM1);let C=col[p.c],b=(.35+a*.65)*(p.f?1.8:3.4);hwjSp.instanceColor.setXYZ(n,C.r*b,C.g*b,C.b*b);n++}
 hwjSp.count=n;hwjSp.visible=n>0;if(n){hwjSp.instanceMatrix.needsUpdate=!0;hwjSp.instanceColor.needsUpdate=!0}
 hwjHud(c)}
/* 화면 반응: 시야각, 기울기, 속도선 */
function hwjCam(t,e){hwg&&hwgLit();let J=hwj,c=g.mode==="car"&&g.car,K=c&&hwjK()&&!g.cine&&yt.mode<4;J.fov=Vt(J.fov,K?(J.bo?13:0)+(J.dr?3:0):0,J.bo?7:3,e);J.roll=Vt(J.roll,K?(J.on?J.dir*.045:J.sh*.05):0,5,e);J.ln=Vt(J.ln,K?(J.bo?1:F((Math.abs(c.s)-42)/40,0,.55)):0,6,e);if(M.opt.shake===!1||M.opt.shake===0)J.roll*=.3;if(Math.abs(J.fov)>.05){t.fov=yt.fov+J.fov;t.updateProjectionMatrix();J.fs=1}else if(J.fs){t.fov=yt.fov;t.updateProjectionMatrix();J.fs=0}Math.abs(J.roll)>.0005&&t.rotateZ(-J.roll)}
var hwjE=null;
function hwjHud(c){if(!hwjE){let d=document.createElement("div");d.id="hwj";d.innerHTML='<canvas id="hwjl"></canvas><div id="hwjg"><i></i><b>부스터</b><u>Q</u></div><div id="hwjd"></div>';document.body.appendChild(d);hwjE={d,l:d.querySelector("#hwjl"),g:d.querySelector("#hwjg"),i:d.querySelector("#hwjg i"),t:d.querySelector("#hwjd"),v:-1,s:""}}
 let E_=hwjE,J=hwj,on=!!(c&&!g.ui&&!g.map&&!g.cine&&!g.dead&&hwjK()&&!(g.track&&c.m==="car_f1"));if(E_.on!==on){E_.on=on;E_.d.className=on?"on":""}if(!on)return;
 let v=Math.round(J.g*100);if(v!==E_.v){E_.v=v;E_.i.style.transform=`scaleX(${v/100})`}
 let cls=J.use?"use":J.g>.98?"full":"";if(cls!==E_.c){E_.c=cls;E_.g.className=cls}
 let tx=J.on?["드리프트","드리프트 1단","드리프트 2단","드리프트 3단"][J.lv]:J.b>0?"부스트!":J.dr&&J.dt>.6?"바람막이":Math.abs(J.sh)>.3?"급회전":"";let s=tx+J.lv;if(s!==E_.s){E_.s=s;E_.t.textContent=tx;E_.t.className=tx?"on l"+(J.on?J.lv:J.b>0?J.bl:0):""}
 /* 속도선은 3프레임에 한 번만 다시 그린다 */
 let a=J.ln;if(a>.04){if((E_.k=(E_.k||0)+1)%3===0){let W=E_.l.width=320,H=E_.l.height=180,x=E_.l.getContext("2d");x.translate(160,90);x.fillStyle="rgba(255,255,255,.55)";let n=Math.round(46*a);for(let i=0;i<n;i++){let r=Math.random()*6.283,q=_(.60,.98)*184,w=_(.004,.014);x.beginPath();x.moveTo(Math.cos(r)*q,Math.sin(r)*q*.72);x.lineTo(Math.cos(r-w)*230,Math.sin(r-w)*165);x.lineTo(Math.cos(r+w)*230,Math.sin(r+w)*165);x.fill()}}E_.l.style.opacity=Math.min(.75,a)}else if(E_.l.style.opacity!=="0")E_.l.style.opacity="0"}
/* 뒤집히거나 끼었을 때 길 위로 */
function hwjReset(c){if(g.track||g.t<(hwj.rt||0))return;let q=xi(c.p.x,c.p.z);if(!q)return;hwj.rt=g.t+4;te(q.e,F(q.s,6,Math.max(7,q.e.len-6)),q.e.hw*.45,fe);c.p.set(fe.x,fe.y+c.sp.cg+.4,fe.z);let h=fe.h;if(Math.cos(h-c.h)<0)h+=Math.PI;c.q.setFromAxisAngle(tt(0,1,0),h);c.v.set(0,0,0);c.w.set(0,0,0);V("ui");ot("차를 길 위로 옮겼습니다.")}
function hwjTick(e){hwjFx(e);if(hwjA()&&!g.track&&hwjK()&&!M.flags.kd&&Math.abs(g.car.s)>6&&g.car.m!=="car_f1"){M.flags.kd=1;B.src==="key"&&Ee("Space 드리프트","Shift 급회전 · Q 부스터 · R 길게 길로 복귀")}if(hwjA()&&B.src==="key"&&ks.KeyR&&!g.busy){hwj.rh=(hwj.rh||0)+e;if(hwj.rh>.6&&hwj.rh<9){hwj.rh=9;hwjReset(g.car)}}else hwj.rh=0}
