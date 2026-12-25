/* ===== 도로 흐름: 도로 등급과 차종에 맞는 속도, 추월과 복귀, 방향지시등 ===== */
/* 단위 m/s. 도로 등급: 0 간선 1 보조간선 2 이면 3 고속도로 4 진출입 5 일방 */
var hwxVc={0:[16.7,14.7],1:[14.4,12.8],2:[9.7,8.9],3:[30.5,24.4],4:[16.7,13.9],5:[11.1,9.7]};
function hwxVd(m,b){let q=m.vq;if(q===void 0){let k=b.m,big=/bus|trk|truck|tank|dump|mix/.test(k)?1:0,fast=/por|fer|lam|hyp|fsp|mus|drf|prs|rdx/.test(k),r=Et(m.id,3);m.vb=big;q=m.vq=big?.92+r*.12:fast?1.02+r*.22:.88+r*.26}
 let c=m.e.c,t=(hwxVc[c]||[m.e.v,m.e.v])[m.vb],n=1-.14*g.rain-(Se.snow||0)*.25-Math.min(.2,(g.fogK||0)*.2)-(g.night>.5&&c!==3?.05:0);
 /* 1차로는 추월 차로라 조금 더 빠르다 */
 if(c===3)n*=m.l===0?1.10:m.l===1?1:.94;return t*q*n}
function hwxGap(m,l,f,r){let a=pM.get(m.e.i*16+l*2+(m.d>0?1:0));if(a)for(let o of a)if(o!==m){let d=o.t-m.t,L=(o.car.sp.M.L+m.car.sp.M.L)/2;if(d>=0?d-L<f+Math.max(0,m.v-o.v)*2.2:-d-L<r+Math.max(0,o.v-m.v)*2.6)return 0}
 let c=g.car;if(g.mode==="car"&&c&&Math.hypot(c.p.x-m.x,c.p.z-m.z)<f+26){let q=te(m.e,m.d>0?m.t:m.e.len-m.t,-m.d*y8(m.e,l),{}),s=Math.sin(m.car.h),k=Math.cos(m.car.h),x=c.p.x-q.x,z=c.p.z-q.z,al=x*s+z*k;if(Math.abs(x*k-z*s)<2.2&&al<f+4&&al>-r-14)return 0}return 1}
function hwxOvt(m,b,A,P,w,e){let i=m.e;m.ovc=(m.ovc||0)-e;if(m.sgT>0)m.sgT-=e;else m.sg=0;if(m.j||m.stay||m.by||m.rush>g.t||m.D>(g.q<.8?160:300)){if(m.j&&m.j.sd)m.sg=m.j.sd;return}
 let n=w1(i),T=i.len-(m.d>0?i.t1:i.t0)-m.t;
 /* 교차로를 앞두고 다음에 갈 길 쪽 깜빡이 */
if(T<42)hwxNxS(m,T);
 if(n<2||T<70||m.ovc>0||m.v<4)return;
 let go=l=>{if(!hwxGap(m,l,9+m.v*.7,6+m.v*.45))return 0;let o=y8(i,m.l)-y8(i,l);m.off=(m.off||0)+o;m.sg=l<m.l?-1:1;m.sgT=2.6;m.l0??=m.l;m.l=l;m.ovc=3.4;let k=i.i*16+l*2+(m.d>0?1:0),a=pM.get(k);a?a.push(m):pM.set(k,[m]);return 1};
 if(A<16+m.v*1.6&&P<w*.86&&m.v<w*.94){if(m.l>0&&go(m.l-1)){m.back=g.t+5;return}if(i.c!==3&&m.l<n-1&&go(m.l+1)){m.back=g.t+6;return}m.ovc=.5}
 else if(m.back&&g.t>m.back&&m.l<n-1&&A>30){let q=pM.get(i.i*16+(m.l+1)*2+(m.d>0?1:0)),ok=1;if(q)for(let o of q)if(o!==m&&o.t>m.t&&o.t-m.t<60&&o.v<m.v)ok=0;if(ok&&go(m.l+1)&&m.l>=(m.l0??0)){m.back=0;m.l0=void 0}else m.ovc=1}}
/* ----- 방향지시등: 앞뒤 네 모서리에 실제 불빛을 단다 ----- */
var hwxTsM=null,hwxTsO=null,hwxTsV=null;
function hwxTsD(){if(!hwxTsM){let G=new N.SphereGeometry(1,8,6);hwxTsM=new N.InstancedMesh(G,new N.MeshBasicMaterial({color:new N.Color(3.4,1.25,.08)}),240);hwxTsM.frustumCulled=!1;hwxTsM.count=0;g.scene.add(hwxTsM);hwxTsO=new N.Object3D;hwxTsV=new N.Vector3}
 let n=0,on=g.t*1.5%1<.55;if(on&&!g.track){let p=(b,s)=>{let M=b.sp.M;if(!M?.L||n>232)return;for(let sd of s===2?[-1,1]:[s])for(let f of[1,-1]){hwxTsV.set(-sd*(M.W*.5-.14),(M.wh?.[0]?.[1]||.34)*1.75-b.sp.cg,f*(M.L*.5-(f>0?.20:.07))).applyQuaternion(b.q);hwxTsO.position.copy(b.p).add(hwxTsV);hwxTsO.quaternion.copy(b.q);hwxTsO.scale.set(.085,.032,.05);hwxTsO.updateMatrix();hwxTsM.setMatrixAt(n++,hwxTsO.matrix)}};
 for(let m of an)if(m.D<110){let s=m.sg||(m.j&&m.j.sd)||0;if(!m.kin&&m.D<60)s=2;s&&p(m.car,s)}let c=g.car;c&&c.sgn&&p(c,c.sgn)}
 hwxTsM.count=n;n&&(hwxTsM.instanceMatrix.needsUpdate=!0)}
/* 다음 갈래를 미리 정해 두고, 교차로에 다가가면 그쪽 깜빡이를 켠다 */
function hwxNx(m){let q=m.nxp;m.nxp=null;return q&&q.k===m.e.i*2+(m.d>0?1:0)&&q.l===m.l?q.v:_X(m.e,m.d,m.l)}
function hwxNxS(m,T){if(m.j||m.route?.length||m.stay)return;let k=m.e.i*2+(m.d>0?1:0);if(!m.nxp||m.nxp.k!==k||m.nxp.l!==m.l){let v=_X(m.e,m.d,m.l);if(!v)return;let a=te(m.e,m.d>0?m.e.len-m.e.t1:m.e.t0,0,{}).h+(m.d>0?0:Math.PI),b=te(v.e,v.d>0?v.e.t0:v.e.len-v.e.t1,0,{}).h+(v.d>0?0:Math.PI),t=ke(b-a);m.nxp={k,l:m.l,v,s:t<-.45?1:t>.45?-1:0}}if(m.nxp.s){m.sg=m.nxp.s;m.sgT=.4}}
/* ----- 전조등·후미등 빛 번짐: 렌즈가 있는 자리에 정확히 붙인다 ----- */
var hwxHlC={},hwxHlM=null,hwxHlQ=null;
function hwxHlP(k){let c=hwxHlC[k];if(c)return c;let G=ju[k],A=G?.attributes;if(!A)return null;let R={f:null,r:null},M_=A.aM,P=A.position,L=rc.mats.findIndex(q=>q[0]==="lens"),D=rc.mats.findIndex(q=>q[0]==="drl"),T=rc.mats.findIndex(q=>q[0]==="tail");let s=[0,0,0,0],r=[0,0,0,0];if(M_)for(let i=0;i<P.count;i++){let m=M_.getX(i),x=P.getX(i),z=P.getZ(i);if((m===L||m===D)&&z>0&&x>0){let w=m===L?1:.15;s[0]+=x*w;s[1]+=P.getY(i)*w;s[2]+=z*w;s[3]+=w}else if(m===T&&z<0&&x>.25){r[0]+=x;r[1]+=P.getY(i);r[2]+=z;r[3]++}}
 if(s[3]>3)R.f=[s[0]/s[3],s[1]/s[3],s[2]/s[3]+.05];if(r[3]>3)R.r=[r[0]/r[3],r[1]/r[3],r[2]/r[3]-.05];return hwxHlC[k]=R}
function hwxHlD(){if(!hwxHlM){hwxHlM=new N.InstancedMesh(new N.PlaneGeometry(1,1),new N.MeshBasicMaterial({map:hwxGlow(),transparent:!0,depthWrite:!1,blending:2,fog:!1}),260);hwxHlM.frustumCulled=!1;hwxHlM.renderOrder=6;hwxHlM.instanceColor=new N.InstancedBufferAttribute(new Float32Array(780),3);hwxHlQ=new N.Color;g.scene.add(hwxHlM);hwxTsO||=new N.Object3D;hwxTsV||=new N.Vector3}
 let n=0,C=g.cam,cp=C.position,dk=Math.max(g.night||0,g.rain*.55,(g.fogK||0)*.6);
 if(dk>.12&&!g.inside){let F_=new N.Vector3,put=(b,q,s,sz,r_,g_,b_)=>{for(let x of[-1,1]){if(n>=258)return;hwxTsV.set(q[0]*x,q[1]-b.sp.cg-(b.sp.ride||0)*0,q[2]).applyQuaternion(b.q);let o=hwxTsO;o.position.copy(b.p).add(hwxTsV);let d=o.position.distanceTo(cp);o.position.lerp(cp,Math.min(.12/d,.05));o.quaternion.copy(C.quaternion);let z=sz*(1+d*.018);o.scale.set(z,z,z);o.updateMatrix();hwxHlM.setMatrixAt(n,o.matrix);hwxHlQ.setRGB(r_*s,g_*s,b_*s);hwxHlM.setColorAt(n++,hwxHlQ)}};
 let one=b=>{if(!NC(b)||b.m==="car_f1")return;let d=b.p.distanceTo(cp);if(d>220)return;let H=hwxHlP(b.m);if(!H)return;F_.set(0,0,1).applyQuaternion(b.q);let k=((cp.x-b.p.x)*F_.x+(cp.y-b.p.y)*F_.y+(cp.z-b.p.z)*F_.z)/d;if(H.f&&k>.02)put(b,H.f,dk*Math.min(1,k*2.4)*(b===g.car?1.5:1.1),.55,1.5,1.42,1.25);if(H.r&&k<-.02)put(b,H.r,dk*Math.min(1,-k*2)*(b.brkI>.05?1.1:.35),.55,1.2,.05,.03)};
 for(let m of an)one(m.car);let c=g.car;c&&g.mode==="car"&&one(c)}
 hwxHlM.count=n;if(n){hwxHlM.instanceMatrix.needsUpdate=!0;hwxHlM.instanceColor.needsUpdate=!0}}
