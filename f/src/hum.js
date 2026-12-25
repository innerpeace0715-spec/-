/* ===== 새 사람: 모형 읽기, 재질, 묶음, 가까운 사람 고르기 ===== */
/* 자료를 받기 전, 받지 못했을 때, 먼 사람, 특수 장비를 쓴 사람은 옛 모형 그대로 그린다 */
var hxhvR={on:0,st:0,err:"",cap:0,q:-1,n:0,fr:0,gt:0,dt:.016,ax:0,ay:0,az:0,used:0,cut:1e9,nd:0,no:0},HXHW=127,HXHC=32,
 hxhvD=null,hxhvW=new WeakMap,hxhvDs=new Float32Array(HXHC+1),hxhvI={},hxhvSl=[],hxhvM={},hxhvGp=null,hxhvU={uHB:{value:null},uHF:{value:null},uHC:{value:null},uHH:{value:null},uHM:{value:null},uHS:{value:new Float32Array(38)}},
 hxhvC={x:0,y:0,z:0,h:0,ph:0,roll:0,old:0,am:0,pose:0,cr:0,wb:0,lean:0,sl:[0,0],k:1,mat:null,fs:0,dist:0,me:!1},hxhvNf={on:0,x:0,y:0,z:0,h:0,l:0,r:0},hxhvMt=new N.Matrix4,hxhvZ=[0,0],hxhvA=new Float32Array(9);
/* ----- 묶음 풀기: 따로 도는 일꾼 안에서도, 본 줄기에서 나눠서도 같은 함수를 쓴다 ----- */
async function hxhvDec(ab,rest){
 let b64=JSON.parse(new TextDecoder().decode(new Uint8Array(ab))).z,z;await rest();
 if(Uint8Array.fromBase64)z=Uint8Array.fromBase64(b64);else{let s=atob(b64);z=new Uint8Array(s.length);for(let i=0;i<s.length;i++)z[i]=s.charCodeAt(i)}b64=null;await rest();
 let R=new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());z=null;
 let hn=new DataView(R.buffer).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(R.subarray(4,4+hn))),B=4+hn,I={},tr=[];await rest();
 /* 성분마다 앞 값과의 차이를 지그재그로 바꾸고 바이트 자리끼리 모아 둔 것을 되돌린다 */
 let un=(e,n,c,by,put)=>{let o=B+e[0],T=n*c;for(let k=0;k<c;k++){let a=0;for(let i=0,p=o+k*n;i<n;i++,p++){let v=R[p];if(by>1)v|=R[p+T]<<8;if(by>2)v|=R[p+T*2]<<16;a+=v>>>1^-(v&1);put(i,k,a)}}};
 let MW=512;
 for(let nm in H.items){let m=H.items[nm],n=m.n,b=m.b,hd=nm[0]==="h"&&nm.slice(0,3)!=="hod",Q=new Int16Array(n*4),Nn_=new Int8Array(n*4),T=new Uint16Array(n*2),J=new Uint8Array(n*4),W=new Uint8Array(n*4),L=new Int16Array(n*4),D=new Int8Array(n*4),e=B+b[7][0];
  un(b[0],n,3,2,(i,k,a)=>{Q[i*4+k]=a});un(b[1],n,3,1,(i,k,a)=>{Nn_[i*4+k]=a});un(b[2],n,2,3,(i,k,a)=>{T[i*2+k]=k&&!hd?65535-a:a});un(b[5],n,3,2,(i,k,a)=>{L[i*4+k]=a});un(b[6],n,3,2,(i,k,a)=>{D[i*4+k]=a});
  for(let k=0;k<4;k++)for(let i=0;i<n;i++){J[i*4+k]=R[B+b[3][0]+k*n+i];W[i*4+k]=R[B+b[4][0]+k*n+i]}
  for(let i=0;i<n;i++){Q[i*4+3]=R[e+i]+32*R[e+n+i];L[i*4+3]=R[e+n*2+i];Nn_[i*4+3]=R[e+n*3+i]>>1}
  let tot=0,rg=[];for(let f of m.i){rg.push([tot,f[0]]);tot+=f[0]}let X=new Uint16Array(tot);m.i.forEach((f,l)=>un([f[1]],f[0],1,3,(i,k,a)=>{X[rg[l][0]+i]=a}));
  if(nm.slice(0,3)==="cot"){/* 외투는 저고리 위에 치마폭을 덧댄 것이라, 저고리 아랫단이 폭 밖으로 삐져나오지 않게 안으로 오므린다 */
   let U=new Int32Array(n),K=new Map,f=a=>{while(U[a]!==a)a=U[a]=U[U[a]];return a},lo=new Int16Array(n).fill(32767);for(let i=0;i<n;i++){U[i]=i;let k=Q[i*4]+","+Q[i*4+1]+","+Q[i*4+2],v=K.get(k);v===void 0?K.set(k,i):U[i]=v}
   for(let i=0;i<rg[0][1];i+=3){let a=f(X[i]);U[f(X[i+1])]=a;U[f(X[i+2])]=a}for(let i=0;i<n;i++){let r=f(i);lo[r]=Math.min(lo[r],Q[i*4+1])}
   /* 치마폭 윗단은 저고리 겉면에 꼭 맞춰 허리에 이음새가 보이지 않게 하고, 저고리 아랫단은 그 안으로 넣는다 */
   let zc=100,jk=[],sk=[];for(let i=0;i<n;i++)if(Q[i*4+3]%32===1&&Nn_[i*4+3]<50){let x=Q[i*4],y=Q[i*4+1],z=Q[i*4+2]-zc,r=Math.hypot(x,z)||1,o=(x*Nn_[i*4]+z*Nn_[i*4+2])/r;if(lo[f(i)]<=6000)y>8900&&sk.push([i,r]);else if(y<10800)jk.push([i,r,x/r,y,z/r,o])}
   let mv=[];for(let[i,r]of sk){let x=Q[i*4]/r,y=Q[i*4+1],z=(Q[i*4+2]-zc)/r,W0=0,R_=0,N0=[0,0,0],bd=1e18,bj=-1;for(let q of jk){if(q[5]<40)continue;let d=((x-q[2])**2+(z-q[4])**2)*r*r+(y-q[3])**2;if(d<bd){bd=d;bj=q[0]}if(d>62500)continue;let w=1/(d+900);W0+=w;R_+=w*q[1];for(let k=0;k<3;k++)N0[k]+=w*Nn_[q[0]*4+k]}if(bj<0||!W0)continue;let t=Math.min(1,Math.max(0,(y-9000)/1200));t=t*t*(3-2*t);mv.push([i,r+(R_/W0+14-r)*t,x,z,t,N0.map(v=>v/W0),bj])}
   for(let[i,r,x,z,t,N0,j]of mv){Q[i*4]=Math.round(x*r);Q[i*4+2]=Math.round(z*r)+zc;let v=[0,1,2].map(k=>Nn_[i*4+k]*(1-t)+N0[k]*t),l=127/(Math.hypot(...v)||1);for(let k=0;k<3;k++)Nn_[i*4+k]=Math.round(v[k]*l);L[i*4+3]+=(L[j*4+3]*.5+122-L[i*4+3])*t;if(t>.5)for(let k=0;k<4;k++){J[i*4+k]=J[j*4+k];W[i*4+k]=W[j*4+k]}}
   for(let[i]of jk)if(Q[i*4+1]<10330){let t=Math.min(1,(10330-Q[i*4+1])/600),k=1-.34*t;Q[i*4]*=k;Q[i*4+2]=(Q[i*4+2]-zc)*k+zc}}
  let o=I[nm]={n,rg,Q,N:Nn_,T,J,W,L,D,X};for(let k of["Q","N","T","J","W","L","D","X"])tr.push(o[k].buffer);await rest();
  if(m.m){let h=Math.ceil(n/MW),G=new Uint16Array(MW*h*m.m.length*4).fill(32896);for(let t=0;t<m.m.length;t++){let f=m.m[t],o=t*h*MW;un([f[1]],n,3,2,(i,k,a)=>{G[(o+i)*4+k]=a+128<<8|128});un([f[3]],n,3,2,(i,k,a)=>{G[(o+i)*4+k]=G[(o+i)*4+k]&65280|a+128});if(t%4===3)await rest()}
   o.G=G;o.gh=h*m.m.length;o.gr=h;o.ms=m.m.map(f=>f[0]);o.eye=m.eye;tr.push(G.buffer)}}
 return[{bones:H.bones,par:H.par,J:H.J,lay:H.lay,hair:H.hair,items:I},tr]}
function hxhvWk(ab){return new Promise((ok,no)=>{let u=URL.createObjectURL(new Blob([`let hxhvDec=${hxhvDec.toString()};onmessage=async e=>{try{let[d,t]=await hxhvDec(e.data,()=>0);postMessage(d,t)}catch(x){postMessage({er:String(x)})}}`],{type:"text/javascript"})),w=new Worker(u),end=()=>{w.terminate();URL.revokeObjectURL(u)};w.onmessage=e=>{end();e.data.er?no(Error(e.data.er)):ok(e.data)};w.onerror=e=>{end();no(Error(e.message||"일꾼"))};w.postMessage(ab)})}
/* ----- 그림: 위 절반 RGB, 아래 절반 A 를 그래픽 카드에서 합쳐 겹 그림 한 장으로 만든다. 본체 기억에는 남기지 않는다 ----- */
async function hxhvTx(ns,sz){let R=g.R,n=ns.length,rt=new N.WebGLArrayRenderTarget(sz,sz,n,{format:N.RGBAFormat,type:N.UnsignedByteType,depthBuffer:!1,generateMipmaps:!1,minFilter:N.LinearMipmapLinearFilter,magFilter:N.LinearFilter,wrapS:N.ClampToEdgeWrapping,wrapT:N.ClampToEdgeWrapping});rt.texture.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());rt.texture.colorSpace=N.NoColorSpace;
 let mt=new N.ShaderMaterial({uniforms:{t:{value:null}},depthTest:!1,depthWrite:!1,blending:N.NoBlending,toneMapped:!1,vertexShader:"varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }",fragmentShader:"varying vec2 u; uniform sampler2D t; void main(){ float h=.5/float(textureSize(t,0).y); float y=clamp(u.y*.5,h,.5-h); gl_FragColor=vec4(texture2D(t,vec2(u.x,y)).rgb,texture2D(t,vec2(u.x,y+.5)).r); }"}),sc=new N.Scene,ms=new N.Mesh(new N.PlaneGeometry(2,2),mt),cm=new N.Camera;ms.frustumCulled=!1;sc.add(ms);
 let gt_=async f=>{let r=await fetch("assets/hum/"+f+".webp");if(!r.ok)throw Error(f+" "+r.status);let b=await r.blob();return createImageBitmap(b,{premultiplyAlpha:"none",colorSpaceConversion:"none"}).catch(()=>createImageBitmap(b))},get=f=>{let p=gt_(f);p.catch(()=>0);return p},Q=ns.slice(0,3).map(get);
 try{for(let i=0;i<n;i++){let bm=await Q[i];if(i+3<n)Q[i+3]=get(ns[i+3]);let t=new N.Texture(bm);t.flipY=!1;t.premultiplyAlpha=!1;t.colorSpace=N.NoColorSpace;t.generateMipmaps=!1;t.minFilter=t.magFilter=N.LinearFilter;t.needsUpdate=!0;mt.uniforms.t.value=t;
  let o=R.getRenderTarget(),oa=R.autoClear,ol=R.getActiveCubeFace?.()||0;rt.texture.generateMipmaps=i===n-1;R.autoClear=!1;R.setRenderTarget(rt,i);R.render(sc,cm);R.setRenderTarget(o,ol);R.autoClear=oa;t.dispose();bm.close?.();await ls(12)}}
 catch(e){rt.dispose();throw e}finally{mt.dispose();ms.geometry.dispose()}
 return rt}
async function hxhvTxA(sz){let F=async(k,ns)=>{let r=await hxhvTx(ns,sz),o=hxhvU[k].rt;hxhvU[k].value=r.texture;hxhvU[k].rt=r;o?.dispose()},q=(c,n)=>Array.from({length:n},(_,i)=>c+i);hxhvR.ts=sz;await F("uHC",q("c",13));await F("uHF",q("f",12));await F("uHH",q("h",hxhvD.hair.length))}
/* ----- 셰이더 ----- */
var hxhvVd=`flat VR float hK; flat VR vec4 hP0,hP1,hP2; VR vec4 hL,hN; VR vec2 hU;`,
hxhvVs=`attribute vec4 aQ,aN,aI,aW,aL,aD; attribute vec2 aT; attribute float iR; uniform highp sampler2D uHB; uniform highp usampler2D uHM; uniform float uHS[38];
vec4 hb(int x){ return texelFetch(uHB,ivec2(x,int(iR+.5)),0); }
void hxSkin(out vec3 p,out vec3 n,out vec3 rn){ vec3 P=aQ.xyz*1e-4; n=aN.xyz; float pt=mod(aQ.w,32.); vec4 s2=hb(119),s8=hb(125); P+=aD.xyz*.0006*s2.w;
 #if defined(HXF) && !defined(HXD)
 { int v=gl_VertexID,cx=v&511,cy=v>>9; for(int j=0;j<5;j++){ vec4 w=hb(120+j); for(int k=0;k<4;k++){ float a=w[k]; if(a==0.)continue; int t=j*4+k; if(t>18)break; vec3 m=vec3(texelFetch(uHM,ivec2(cx,cy+t*HXG),0).xyz),d=floor(m/256.); P+=(d-128.)*uHS[t]*a; n+=(m-d*256.-128.)/127.*a; } } }
 #endif
 #ifdef HXF
 /* 목을 감싸는 깃이 있는 옷에서는 목을 조금 가늘게 해 깃 앞을 뚫지 않게 한다 */
 if(pt==10.||pt==11.)P-=normalize(aN.xyz)*s8.w*(1.-smoothstep(1.505,1.545,P.y+max(0.,P.z-.02)*.5));
 #else
 /* 바지 윗부분은 긴 윗옷 안쪽으로 당겨 겉으로 뚫고 나오지 않게 한다 */
 if(pt<.5)P-=normalize(aN.xyz)*.007*smoothstep(90.,15.,aL.w);/* 옷에 가린 살은 안으로 넣는다 */
 if(pt==2.)P-=normalize(aN.xyz)*s8.x*smoothstep(s8.y,s8.y+.10,aL.y*1e-4);
 #endif
 #ifdef HXH
 /* 모자 달린 옷: 등 뒤로 내려온 머리카락은 옷 안으로 넣는다 */
 P.z+=hb(124).w*smoothstep(1.53,1.45,P.y)*smoothstep(.045,-.02,P.z);
 #endif
 rn=normalize(n); vec4 q=vec4(P,1.),a=vec4(0.),b=a,c=a; { ivec4 I=ivec4(aI+.5)*3; a=hb(I.x)*aW.x;b=hb(I.x+1)*aW.x;c=hb(I.x+2)*aW.x; if(aW.y>0.){a+=hb(I.y)*aW.y;b+=hb(I.y+1)*aW.y;c+=hb(I.y+2)*aW.y;} if(aW.z>0.){a+=hb(I.z)*aW.z;b+=hb(I.z+1)*aW.z;c+=hb(I.z+2)*aW.z;} if(aW.w>0.){a+=hb(I.w)*aW.w;b+=hb(I.w+1)*aW.w;c+=hb(I.w+2)*aW.w;} }
 p=vec3(dot(a,q),dot(b,q),dot(c,q));
 #ifndef HXF
 /* 팔을 내리면 어깨 바깥이 공처럼 부푸는 것을 눌러 목에서 어깨로 비스듬히 내려오게 한다 */
 { vec2 s=vec2(abs(aL.x)*1e-4-.18,aL.y*1e-4-1.385); vec4 s9=hb(126); float k=aL.x>0.?s9.x:s9.y; if(k>0.&&s.y>-.22){ vec2 e=(s-vec2(.045,.0))/vec2(.062,.095),t=(s-vec2(.0,.075))/vec2(.055,.05); vec3 d=vec3(-sign(aL.x)*.026*exp(-dot(e,e)),-.014*exp(-dot(e,e))-.016*exp(-dot(t,t)),0.)*k; p+=vec3(dot(hb(9).xyz,d),dot(hb(10).xyz,d),dot(hb(11).xyz,d)); } }
 #endif
 n=normalize(vec3(dot(a.xyz,rn),dot(b.xyz,rn),dot(c.xyz,rn))); }`,
/* 빛: 살은 끝이 붉게 번지는 감싸는 빛과 두 겹 반짝임, 머리카락은 결을 따라 흐르는 반짝임, 옷은 가장자리 보풀 빛 */
hxhvLt=`
float hxDg(float nh,float r){ float a=r*r,a2=a*a,d=(nh*a2-nh)*nh+1.; return a2/(3.14159265*d*d); }
float hxVg(float nl,float nv,float r){ float a=r*r,k=a*.5+.0005; return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); }
void hxRE(const in IncidentLight L_,const in vec3 gp,const in vec3 N_,const in vec3 V_,const in vec3 cN,const in PhysicalMaterial mt,inout ReflectedLight rl){
 vec3 L=L_.direction,H=normalize(L+V_); float nl=dot(N_,L),s=saturate(nl),nh=saturate(dot(N_,H)),vh=saturate(dot(V_,H)),nv=saturate(dot(N_,V_))+1e-4;
 if(hxKd==1){ vec3 w=vec3(.30,.115,.07),d=saturate((nl+w)/((1.+w)*(1.+w))); float nb=dot(hxNb,L); vec3 db=saturate((nb+w)/((1.+w)*(1.+w))); d=vec3(mix(d.r,db.r,.55),mix(d.g,db.g,.22),mix(d.b,db.b,.12));
  rl.directDiffuse+=L_.color*d*BRDF_Lambert(mt.diffuseColor); float F=.028+.972*pow(1.-vh,5.); float r1=mt.roughness,r2=max(r1*.52,.16);
  rl.directSpecular+=L_.color*s*hxSp*F*(hxDg(nh,r1)*hxVg(s,nv,r1)*.68+hxDg(nh,r2)*hxVg(s,nv,r2)*.32); }
 #ifdef HXH
 else if(hxKd==2){ vec3 T=hxT; float df=saturate(nl*.62+.38); df*=df; rl.directDiffuse+=L_.color*df*BRDF_Lambert(mt.diffuseColor);
  vec3 T1=normalize(T+N_*(.10+hxSh*.28)),T2=normalize(T-N_*(.16-hxSh*.34)); float a=dot(T1,H),b=dot(T2,H),e=smoothstep(-.25,.35,nl); float k1=pow(sqrt(max(0.,1.-a*a)),90.)*saturate(.42+hxSh*2.2),k2=pow(sqrt(max(0.,1.-b*b)),22.);
  rl.directSpecular+=min(L_.color,vec3(6.))*e*hxSp*(vec3(.012)*k1+(mt.diffuseColor*.30+.0022)*k2); float bk=pow(saturate(dot(-L,V_)),5.)*(1.-abs(nl))*.22; rl.directDiffuse+=L_.color*bk*mt.diffuseColor; }
 #endif
 else { RE_Direct_Physical(L_,gp,N_,V_,cN,mt,rl); if(hxFz>0.){ float f=pow(1.-nv,3.2)*hxFz; rl.directDiffuse+=L_.color*f*saturate(nl*.5+.5)*(mt.diffuseColor*.55+.006); } } }
#undef RE_Direct
#define RE_Direct hxRE
`,
hxhvFs=`uniform float uNight,uT,uWet,uSnow; uniform sampler2D uNoise; uniform vec3 uSun; uniform highp sampler2DArray uHF,uHC,uHH;
float gR,gMt=0.,gAl=1.,gH=0.,hxFz=0.,hxSp=1.,hxSh=0.,hxAo=1.,hxEs=1.; int hxKd=0; vec3 gEm=vec3(0.),v1,v2,v3,hxT=vec3(0.,1.,0.),hxNb=vec3(0.,0.,1.); vec2 hxNx=vec2(0.); vec3 hxFd=vec3(0.); float hxAr=0.,hxAm=0.,hxU=0.,hxKq=1.;
float hxUv(vec3 L,float bt){ float sg=L.x<0.?-1.:1.; if(bt>.5)return sg*(.0955*atan((abs(L.x)-.095)*1.,L.z)+.3); if(hxAr>.5)return sg*(.0515*atan(abs(L.x)-.235,L.z)+.32); return .14854*atan(L.x/.17,L.z/.115); }
mat3 hxTF(vec3 p,vec3 n,vec2 u){ vec3 q0=dFdx(p),q1=dFdy(p); vec2 s0=dFdx(u),s1=dFdy(u); vec3 a=cross(q1,n),b=cross(n,q0),T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)); d=d==0.?0.:inversesqrt(d); return mat3(T*d,B*d,n); }
vec3 hxBp(vec3 n,float h0,float hx,float hy,vec3 p){ vec3 sx=dFdx(p),sy=dFdy(p),r1=cross(sy,n),r2=cross(n,sx); float d=dot(sx,r1),m=abs(d); if(m<1e-13)return n; vec3 q=sign(d)*((hx-h0)*r1+(hy-h0)*r2)/m; float l=dot(q,q); return normalize(n-q*min(1.,1.2*inversesqrt(l+1e-9))); }
/* 살 바탕: 옛 모형과 같은 색에서 시작한다 */
vec3 hxSk(vec3 t){ float s0=smoothstep(.36,.56,dot(t,vec3(.33))); vec3 k=pow(t,mix(vec3(1.,1.04,1.10),vec3(1.,1.11,1.30),s0))*mix(.96,.93,s0); return k*(1.-.30*smoothstep(.48,.92,dot(t,vec3(.33)))); }
`,
/* 옷 주름: 굽은 곳에 모이는 부드러운 골. 높이를 이웃 두 점에서 다시 재므로 네모 얼룩이 생기지 않는다 */
hxhvFo=`
float hxRg(float a){ float s=.5+.5*sin(a); return s*s*(1.6-.6*s); }
float hxFl(vec3 L,float bt,float sd){ float y=L.y,ax=abs(L.x),sg=sign(L.x),h=0.;
 if(bt<.5){ float am=hxAm; float ph=atan(L.z,(ax-.235))*sg+sd; float e=(y-1.13)/.075,w=exp(-e*e);
  h+=am*w*.0034*hxRg(y*150.+1.7*sin(ph*1.3+sd*3.)+1.1*sin(ph*2.7+y*30.));
  h+=am*(1.-w)*.0016*hxRg(y*74.+ph*2.2+1.9*sin(y*19.+sd*5.))*smoothstep(.80,.95,y);
  h+=am*.0026*exp(-pow((y-.905)/.036,2.))*hxRg(y*235.+1.5*sin(ph*2.+sd));
  vec2 q=vec2(ax-.150,y-1.345); float rr=length(q),an=atan(q.y,q.x); h+=(1.-am)*.0032*exp(-pow((rr-.075)/.06,2.))*hxRg(an*8.+sd*4.+rr*38.+sin(rr*40.));
  float bd=1.-am; h+=bd*.0034*exp(-pow((y-1.045)/.062,2.))*hxRg(y*104.+2.*sin(L.x*15.+sd*7.)+1.2*sin(L.x*31.+L.z*24.));
  h+=bd*.0020*smoothstep(1.36,1.18,y)*hxRg(L.x*34.+2.2*sin(y*8.+sd*2.)+L.z*16.); }
 else { float lx=ax-.095,ph=atan(L.z,lx)+sd; h+=.0036*exp(-pow((y-.50)/.062,2.))*hxRg(y*126.+1.8*sin(ph*1.2+sd*2.*sg)+1.*sin(ph*2.6));
  h+=.0046*exp(-pow((y-.135)/.052,2.))*hxRg(y*158.+1.7*sin(ph*1.5+sd*3.*sg)+1.2*sin(ph*3.1));
  h+=.0030*exp(-pow((y-.835)/.055,2.))*hxRg((y-ax*.9)*112.+1.4*sin(ph*2.+sd*sg)); h+=.0013*hxRg(ph*2.6+1.8*sin(y*11.+sd*4.*sg))*smoothstep(.12,.3,y)*(1.-smoothstep(.70,.84,y)); }
 return h; }
`,
/* 재단이 모형으로 이미 있는 옷(양복, 코트, 야상)은 깃을 그리지 않고 안쪽 셔츠·넥타이 자리만 칠한다 */
hxhvTp=`
void hxTop(inout vec3 c,int t,vec3 A,vec3 L,vec3 N_,float l,float p,float m){ float y=L.y,x=L.x,ax=abs(x),fr=step(0.,L.z),arm=hxAr,bd=1.-arm,z=fr*bd; vec3 b=c,wt=vec3(.78,.775,.75); bool md=l==3.||l==4.||l==8.; float sh=max(step(3.5,p),step(.45,m)*step(m,.8)*max(bd*step(ax,.125),arm*step(y,.94))),ti=step(.2,m)*step(m,.45)*step(ax,.072)*bd;
 if(!md){ if(t>0)hcTop(c,t,A,L,N_); return; }
 if(l==8.&&y<1.05&&sh+ti<.5){ /* 외투 앞 여밈과 뒤트임 */ float g=(1.-smoothstep(.0010,.0030,abs(x-(fr>.5?.012:0.))))*(fr>.5?1.:step(y,.80)); b*=1.-.55*g; c=b; }
 if(t==18){ c=mix(b,A,sh); c=mix(c,vec3(.13,.11,.08),(1.-sh)*z*step(length(vec2(ax-.086,y-1.236)),.0052)); if(sh<.5)gR=.88; return; }
 if(t==4||t==23||t==0){ vec3 S=wt,T=A; if(t==0){ T=mix(vec3(.10,.018,.022),vec3(.018,.028,.075),step(.5,fract(hP1.z*.37))); if(l==8.)S=mix(wt,vec3(.42,.38,.33),step(.5,fract(hP1.z*.61))); } else if(l==8.&&t==4)S=A;
  if(t==23){ T=A*(.75+.5*step(.5,fract((y+x)*34.))); if(l==8.)S=mix(S,T,z*step(ax,.0105+.010*smoothstep(1.36,1.18,y))*step(y,1.43)); }
  c=mix(mix(b,S,sh),T,ti); if(t==23&&sh+ti<.5){ c=mix(c,vec3(.72,.55,.18),z*hcIn(vec2(x,y),vec2(.100,1.245),vec2(.015,.019))); c=mix(c,A,hcL(y-.876,.0042)*arm); } if(sh+ti>.5)gR=mix(.82,.52,ti); return; }
 if(t==25){ c=mix(vec3(.80,.81,.80),A,max(sh,ti)); if(sh+ti<.5){ float ln=z*(hcL(y-1.22,.0013)*step(.074,x)*step(x,.124)+hcBox(vec2(ax,y),vec2(.100,.98),vec2(.036,.045),.0012)); c=mix(c,vec3(.42,.44,.46),min(ln,1.)); c=mix(c,vec3(.06,.12,.4),z*hcS(.088,.092,x)*hcS(1.20,1.245,y)); c=mix(c,vec3(.1,.3,.6),z*hcIn(vec2(x,y),vec2(-.100,1.235),vec2(.020,.014))); } return; }
 if(t==16){ c=mix(b,A,max(sh,ti)); if(sh+ti>.5)return; float bl=bd*hcS(1.035,1.068,y); c=mix(c,vec3(.10,.06,.03),z*step(length(vec2(ax-.040,fract(y*9.)*.1111-.055)),.0085)*step(.86,y)*step(y,1.20)); c=mix(c,b*.70,bl); c=mix(c,vec3(.13,.08,.04),z*hcBox(vec2(x,y),vec2(0.,1.0515),vec2(.020,.019),.0035)); gH+=bl*.003; c=mix(c,b*.6,arm*hcS(.895,.915,y)); return; }
 vec3 k=c; hcTop(k,t,A,L,N_); c=mix(k,wt,max(sh,ti)); }
`,
/* 옷과 드러난 살 */
hxhvMc=`{ v1=up(hP0.x); v2=up(hP0.y); v3=up(hP0.z); vec3 L=hL.xyz,c; float pt=mod(hK,32.),ly=floor(hK/32.+.01),sd=fract(hP1.z*.1371)*6.283,pa=mod(hP1.y,4096.),ac=floor(hP1.y/4096.+.0001); hxAo=hL.w; hxAr=clamp((hN.w-.5)/max(fwidth(hN.w),1e-4)+.5,0.,1.); hxAm=smoothstep(.30,.72,hN.w); hxU=hxUv(L,abs(pt-2.)<.5?1.:0.); hxKq=smoothstep(3.,1.6,(length(dFdx(L))+length(dFdy(L)))/(length(dFdx(vViewPosition))+length(dFdy(vViewPosition))+1e-6));
 float px=fwidth(L.y)+fwidth(L.x)+fwidth(L.z),nz=texture2D(uNoise,L.xz*.23+L.y*.17).r; vec3 rN=normalize(hN.xyz);
 if(pt<.5){ hxKd=1; vec4 t=texture(uHC,vec3(hU,11.+ly)); vec3 r=t.rgb*1.6; r*=r; float nk_=smoothstep(1.27,1.37,L.y)*(1.-hxAm); r=mix(r,vec3(1.),nk_*.9); hxAo=mix(hxAo,.80,nk_*.8); c=hxSk(v3)*r; gR=.52; float k=1.-smoothstep(.0015,.006,px); gH=(t.a-.5)*.0011*k; hxEs=.55;
  /* 손가락 마디와 손톱 언저리에 도는 붉은 기 */
  c*=mix(vec3(1.),vec3(1.05,.93,.90),smoothstep(.90,.80,L.y)*hN.w); }
 else { vec4 t=texture(uHC,vec3(hU,ly)); float m=t.a; vec3 A=hcA(floor(ac/16.+.01)); int hT=int(floor(mod(pa+.5,256.)/8.)),hB=int(floor(pa/256.+.001)),w=int(mod(pa+.5,8.)); float r=t.r*1.6; r*=r; hxNx=t.gb*2.-1.; if(pt==1.&&hP2.w>.05){ float k=smoothstep(1.055,1.035,L.y)*(1.-hxAm); r=mix(r,1.,k); m=mix(m,1.,k); hxNx*=1.-k; } gR=.86; hxFz=.9; float dk=0.,bt=0.; hxEs=.42;
  if(pt==2.){ bt=1.; c=v2; if(hB>0)hcBot(c,hB,A,L); else c*=.93+.14*nz; if(hB==1||hB==2||hB==9||hB==0)hxFz=.5; }
  else if(pt==3.){ c=up(hP1.x); gR=.46; hxFz=0.; hxEs=.7; dk=step(m,.4); r=mix(r,1.,.12);
   if(hU.x<.5&&hU.y>.5){ /* 운동화: 그림에 있던 줄무늬는 쓰지 않고 끈 자리만 남긴다. 고무 밑창, 뒤꿈치 덧댐, 옆 이음선은 직접 그린다 */
    float lc=smoothstep(.054,.042,abs(hU.x-.243)); r=mix(1.,r,lc); hxNx*=lc; dk*=0.; gR=.68; float bz=L.z+.55*L.y,so=1.-smoothstep(.030,.033,L.y),wh=step(.45,dot(c,vec3(.33))); vec3 c0=c; float hl=1.-smoothstep(.000,.003,bz); c=mix(c,c0*mix(1.5,.62,wh)+mix(.02,.0,wh),hl); c*=1.-.45*(1.-smoothstep(.0008,.0022,abs(bz-.0015)))-.35*(1.-smoothstep(.0008,.0022,abs(bz-.082)))*(1.-lc); c=mix(c,mix(vec3(.62,.61,.58),vec3(.42,.40,.36),wh)*(.86+.14*step(.5,fract(L.y*150.))),so); } }
  else if(pt==7.){ c=mix(vec3(.012),vec3(.075,.032,.014),step(.62,fract(hP1.z*.273))); r=1.; m=1.; hxNx=vec2(0.); gR=.26; hxFz=0.; hxEs=1.; }
  else if(pt==5.){ c=hU.x>.5?vec3(.018):mix(vec3(.62),vec3(.045),step(.62,fract(hP1.z*.417))); gR=.93; }
  else { c=v1; if(hT==0&&pt<1.5){ float y=L.y; if(w==1)c=mix(c,v2*.6+.25,step(.5,fract(y*13.))); else if(w==2){float a=step(.5,fract(L.x*11.)),b=step(.5,fract(y*11.));c*=.62+.38*(a+b)*.5+.15*a*b;} else if(w==3)c=mix(c,vec3(.85),step(length(vec2(L.x-.078,(y-1.285)*1.1)),.017)*step(0.,L.z)); else if(w==4)c=mix(c,c*.45,step(1.24,y)); else if(w==5)c=mix(c,vec3(.75,.72,.68),step(abs(y-1.18),.035)); }
   vec3 c0=c; hxTop(c,hT,A,L,rN,ly,pt,m); if(hT==9||hT==11||hT==21||hT==1||hT==19||hT==20)c=mix(hT>18&&hT<21?c0*.92:hT==11?mix(c0,vec3(.04),.38):hT==9?mix(c0,A,.38):c0,c,hxKq); if(ly==4.||ly==3.)dk=step(m,.1); }
  c*=mix(clamp(r,.22,1.7),1.,pt==1.&&m>.3&&m<.8?.5:0.); if(dk>.5){ c=vec3(.028)*clamp(r*2.,.3,2.); hxFz=0.; }
  /* 실 짜임: 가까이에서만 보이고 멀어지면 고르게 사라진다 */
  float wv=1.-smoothstep(.00022,.00075,px); if(wv>0.&&pt!=3.&&pt!=7.){ float u=abs(rN.x)>.72?L.z:L.x+L.z*.35; float a=sin((u+L.y)*3900.),b=sin((u-L.y)*3900.); c*=1.+wv*.10*a*b; }
  c*=.965+.07*texture2D(uNoise,L.xy*3.1+L.z*2.3).g; if(!gl_FrontFacing)c*=.42;
  float nw=pt==3.?.8:ly==1.||ly==4.||ly==8.||ly==9.||ly==10.?1.:ly==6.?.7:ly==0.&&pt==2.?.30:.35; if(hT==14||hT==15)nw*=pt==1.?.45:1.; if(hT==17&&pt==1.)nw*=1.25; hxFd=vec3(pt==3.||pt==5.||pt==7.?0.:nw,bt,sd); }
 float upn=dot(normalize(vNormal),viewMatrix[1].xyz); gR=mix(gR,gR*.50,uWet*smoothstep(-.1,.6,upn)); if(pt>.5)c*=1.-.34*uWet*smoothstep(-.3,.5,upn); if(uSnow>0.)c=mix(c,vec3(.86,.89,.93),uSnow*.55*smoothstep(.55,.9,upn));
 diffuseColor.rgb=max(c,vec3(0.)); diffuseColor.a=1.; }`,
/* 얼굴, 목, 눈, 속눈썹, 이 */
hxhvMf=`{ v3=up(hP0.z); vec3 L=hL.xyz,c; float pt=mod(hK,32.); hxAo=hL.w; float px=fwidth(L.x)+fwidth(L.y)+fwidth(L.z),fc=hP1.w; vec3 hc=up(hP0.w);
 if(pt<11.5){ hxKd=1; bool nk=pt>10.5; vec4 t=nk?texture(uHC,vec3(hU,11.+mod(hP2.z,2.))):texture(uHF,vec3(hU,fc)); vec3 r=t.rgb*1.6; r*=r; float nk_=smoothstep(1.558,1.500,L.y); r=mix(r,vec3(1.),nk_*.9); hxAo=mix(hxAo,.80,nk_*.8); float lm=dot(r,vec3(.33)); c=hxSk(v3); float dk=1.-smoothstep(.10,.40,dot(v3,vec3(.33)));
  /* 어두운 살에서는 입술·홍조의 붉은 비율을 눌러 준다 */
  r=mix(r,vec3(lm)*mix(vec3(1.),r/max(lm,1e-3),.72),dk); c*=r; float lp=0.,ed=0.; vec2 f=vec2(abs(L.x),L.y-1.648); 
  if(!nk){ float fr=smoothstep(.04,.09,L.z); lp=clamp((r.r-r.g-.13)*3.2,0.,1.)*fr*smoothstep(.034,.020,abs(L.x))*smoothstep(-.098,-.080,f.y)*smoothstep(-.044,-.056,f.y);
   float br=fr*smoothstep(.62,.30,lm)*smoothstep(.008,.014,f.y); c=mix(c,hc*.55+c*.10,br*.75);
   float ns=exp(-dot(f/vec2(.016,.016)-vec2(0.,-1.5),f/vec2(.016,.016)-vec2(0.,-1.5))),ck=exp(-dot((f-vec2(.043,-.034))/vec2(.021,.018),(f-vec2(.043,-.034))/vec2(.021,.018)))*fr,fh=exp(-dot((f-vec2(0.,.050))/vec2(.042,.020),(f-vec2(0.,.050))/vec2(.042,.020)))*fr,er=smoothstep(.070,.080,f.x);
   c*=mix(vec3(1.),vec3(1.08,.88,.84),clamp(ck*.36+ns*.45*fr+er*.5,0.,1.)*mix(1.,.5,dk)); c*=.97+.06*texture2D(uNoise,L.xy*9.).g;
   c=mix(c,c*mix(vec3(1.06,.80,.80),vec3(1.),dk),lp*.55);
   gR=mix(.52,.40,clamp(fh+ns*fr*1.1+ck*.15,0.,1.)); gR=mix(gR,.30,lp); ed=exp(-dot((f-vec2(.0285,0.))/vec2(.019,.0085),(f-vec2(.0285,0.))/vec2(.019,.0085)))*fr; gR=mix(gR,.34,ed*.6); c*=mix(vec3(1.),vec3(.90,.80,.79),ed*.55); hxSp=1.-.5*er; }
  else gR=.52;
  /* 머리 난 자리: 머리카락 모형 아래 두피를 머리색으로 칠해 이마 선이 자연스럽게 이어진다 */
  if(hP2.z>=0.){ float th=abs(atan(L.x,L.z-.035)),ln=mix(.070,.063,smoothstep(.0,.35,th)); ln=mix(ln,.050,smoothstep(.35,.75,th)); ln=mix(ln,-.004,smoothstep(.78,1.18,th)); ln=mix(ln,.018,smoothstep(1.5,1.62,th)); ln=mix(ln,-.078,smoothstep(1.85,2.3,th));
   float nz=texture2D(uNoise,vec2(th*2.6,L.y*9.)).r-.5,st_=texture2D(uNoise,vec2(L.x*21.+L.z*9.,L.y*2.6)).g-.5; float s_=smoothstep(-.007,.011,f.y-ln+nz*.012+st_*.016); s_*=smoothstep(1.52,1.56,L.y); c=mix(c,hc*(.62+.7*(st_+.35)),s_*.93); gR=mix(gR,.60,s_); hxSp=mix(hxSp,.35,s_); }
  float k=1.-smoothstep(.0008,.0030,px); gH=(t.a-.5)*(lp>.3?.0008:.0010)*k; gR=clamp(gR+(.5-t.a)*.35*k,.2,.8); hxEs=.62*mix(1.,.89,smoothstep(1.60,1.54,L.y)); }
 else if(pt<12.5){ /* 눈알: 바라보는 쪽으로 홍채를 옮기고, 각막 안쪽에 잠긴 것처럼 시선에 따라 조금 밀린다 */
  vec2 q=(hU*1024.-vec2(617.,895.))/250.; vec3 V=normalize(vViewPosition),n=normalize(vNormal); vec2 gz=hP2.xy; mat3 F_=hxTF(-vViewPosition,n,hU); vec2 of=vec2(dot(V,F_[0]),dot(V,F_[1])); vec2 u=q-sin(gz)*vec2(.46,-.46); float rr=length(u); vec2 pu=u+of*.045*smoothstep(.25,.0,rr);
  vec3 t=texture(uHF,vec3((clamp(pu,-.47,.47)*250.+vec2(617.,895.))/1024.,fc)).rgb; t*=t; float w=fwidth(rr)+.004,ir=1.-smoothstep(.243-w,.243+w,rr),r2=length(pu),l0=dot(t,vec3(.4,.5,.1));
  float hh=fract(hP1.z*.7123); bool wst=hP1.z>399.5; vec3 ic=wst?(hh<.4?vec3(.16,.26,.34):hh<.65?vec3(.17,.21,.10):vec3(.20,.10,.04)):mix(vec3(.085,.038,.017),vec3(.19,.088,.036),hh*hh);
  float an=atan(pu.y,pu.x),fb=.62+.75*texture2D(uNoise,vec2(an*1.9,r2*1.1)).r*(.6+.6*texture2D(uNoise,vec2(an*5.1,.3)).g); vec3 I=ic*fb*(1.15-.5*smoothstep(.08,.24,r2)); I*=mix(1.,.28,smoothstep(.185,.238,r2)); I+=ic*.9*pow(saturate(.5-dot(pu,vec2(0.,-3.2))),2.)*smoothstep(.24,.12,r2)*.45; I=mix(I,vec3(.0025),1.-smoothstep(.088,.102,r2));
  vec3 S=mix(vec3(.60,.565,.54),t*1.05,.5); S*=mix(vec3(1.),vec3(.95,.66,.62),smoothstep(.26,.46,abs(q.x))*.75); c=mix(S,I,ir);
  float yo=L.y-hP2.w,up_=smoothstep(.0005,.0068,yo),lo=smoothstep(-.0050,-.0085,yo),sd=smoothstep(.0085,.0150,abs(abs(L.x)-.0285)); hxAo=mix(1.,.30,up_)*mix(1.,.62,lo)*mix(1.,.55,sd); c*=mix(vec3(1.),vec3(.62,.50,.48),up_*.75);
  hxKd=0; gR=mix(.16,.055,ir); hxEs=1.25*(1.-up_*.75); gMt=0.; hxFz=0.; }
 else if(pt<13.5){ float a=texture(uHF,vec3(hU,fc)).a; vec2 d=fwidth(hU)*1024.; a*=1.+.35*log2(max(1.,max(d.x,d.y))); a*=mix(.52,1.,smoothstep(-.004,.001,L.y-hP2.w)); gAl=clamp((a-.34)*2.6,0.,1.); if(gAl<.08)discard; c=min(hc*.18,vec3(.014)); gR=.6; hxEs=.2; }
 else { vec3 t=texture(uHF,vec3(hU,fc)).rgb; c=t*t*mix(.25,.80,hL.w)*vec3(.98,.95,.90); gR=.22; hxEs=.5*hL.w; hxKd=0; }
 float upn=dot(normalize(vNormal),viewMatrix[1].xyz); if(pt<11.5)gR=mix(gR,gR*.55,uWet*smoothstep(-.4,.4,upn));
 diffuseColor.rgb=max(c,vec3(0.)); diffuseColor.a=gAl; }`,
/* 머리카락 */
hxhvMh=`{ vec3 L=hL.xyz,hc=up(hP0.w); float ly=floor(hK/32.+.01); vec4 t=texture(uHH,vec3(hU,ly)); vec2 dx=dFdx(hU)*float(textureSize(uHH,0).x),dy=dFdy(hU)*float(textureSize(uHH,0).x); float ml=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
 float an=atan(L.x,L.z-.01)+L.y*.35,px=fwidth(an)*.09+1e-6,s1=texture2D(uNoise,vec2(an*1.9,L.y*.55)).r-.5,s2=(texture2D(uNoise,vec2(an*9.5,L.y*1.1)).g-.5)*(1.-smoothstep(.0004,.0016,px));
 /* 끝자락은 가닥 굵기로 들쭉날쭉하게 끊어 오려 낸 종이처럼 보이지 않게 한다 */
 float a=t.a*(1.+ml*.28)+(s2*1.5+s1*.5)*smoothstep(1.,.55,t.a); gAl=clamp((a-.42)/max(fwidth(a),.12)+.5,0.,1.); if(gAl<.10)discard; float r=t.r*1.6; r*=r; hxNx=(t.gb*2.-1.)*.16*(1.-smoothstep(.8,3.2,ml)); hxKd=2;
 /* 가닥: 머리 축을 도는 각도로 잔 결을 만든다. 멀어지면 사라진다 */
 hxSh=s1*.42+s2*.75+clamp((r-1.)*.25,-.2,.2); hxAo=hL.w; float s=.55+.45*clamp(r,.0,1.7); vec3 c=(hc*1.12+.0035)*s; c*=mix(vec3(1.),vec3(1.10,1.,.90),clamp(r-1.,0.,1.)*.6); c*=1.+s2*.75+s1*.25;
 if(!gl_FrontFacing){ c*=.85; hxSp=.35; } hxSp*=mix(.25,1.,smoothstep(.45,.95,hL.w)); gR=.66; hxEs=.15+.35*uWet; gR=mix(gR,.36,uWet); c*=1.-.35*uWet; diffuseColor.rgb=c; diffuseColor.a=gAl; }`,
hxhvNm=`{ vec3 vp=-vViewPosition; hxNb=normal; float fd=gl_FrontFacing?1.:-1.;
 #if defined(HXC)
 { if(hxKd==1){ normal=normalize(vNormal); if(!gl_FrontFacing&&dot(normal,vViewPosition)<0.)normal=-normal; hxNb=normal; } mat3 F_=hxTF(vp,normal,hU); vec2 k=hxNx*vec2(1.,HXNY); if(hxKd==1)k=vec2(0.); normal=normalize(F_*vec3(k*1.15*fd,sqrt(max(.05,1.-dot(k,k)))));
  float px=length(fwidth(hL.xyz)),kd=hxKq; if(hxFd.x>0.&&px<.02){ vec3 L=hL.xyz,a=dFdx(L),b=dFdy(L); if(kd>0.){ float h=hxFl(L,hxFd.y,hxFd.z); normal=hxBp(normal,h,hxFl(L+a,hxFd.y,hxFd.z),hxFl(L+b,hxFd.y,hxFd.z),vp/(hxFd.x*kd*(1.-smoothstep(.004,.02,px))*1.15+1e-3)); float cv=h*140.*hxFd.x*kd; diffuseColor.rgb*=.90+.10*smoothstep(0.,.28,cv); } }
  float q=1.-smoothstep(.0008,.0035,px); if(gH!=0.&&q>0.){ normal=hxBp(normal,0.,clamp(dFdx(gH),-.002,.002)*.55*q,clamp(dFdy(gH),-.002,.002)*.55*q,vp); } }
 #elif defined(HXF)
 /* 뒤집힌 작은 세모와 이음새 틈이 검은 점으로 찍히지 않게 살은 언제나 보는 쪽을 향한다 */
 normal=normalize(vNormal); if(!gl_FrontFacing&&dot(normal,vViewPosition)<0.)normal=-normal; hxNb=normal;
 if(hxKd==1&&gH!=0.)normal=hxBp(normal,0.,clamp(dFdx(gH),-.0012,.0012),clamp(dFdy(gH),-.0012,.0012),vp);
 #else
 { mat3 F_=hxTF(vp,normal,hU); vec2 k=hxNx*vec2(1.,HXNY); normal=normalize(F_*vec3(k*fd,sqrt(max(.05,1.-dot(k,k))))); vec3 dn=-viewMatrix[1].xyz; hxT=normalize(dn-normal*dot(dn,normal)+vec3(1e-4)); hxT=normalize(hxT+F_[0]*k.x*.25); }
 #endif
 }`;
function hxhvPt(){/* 무늬 함수는 옛 재질에서 그대로 가져오고, 자갈처럼 보이던 잡음 줄만 뺀다 */
 let a=cq.indexOf("vec3 hcA(float i)"),b=cq.indexOf("#endif\nvec3 wallc");if(a<0||b<0)throw Error("무늬 함수를 찾지 못함");let s=cq.slice(a,b),n=s.length;
 s=s.replace("arm=smoothstep(.168,.186,ax)*step(y,1.365)+step(.205,ax)","arm=hxAr").replaceAll("abs(N_.x)>.72?L.z:x","hxU").replace(/(\bL\.)?\bx\+L\.z\b/g,"hxU").replace("step(1.425,y)*bd))","step(1.425,y)*step(ax,.092)*bd))").replace("step(1.40,y)*bd)","step(1.40,y)*step(ax,.10)*bd)").replace(/gH\+=sfx\*\([^;]*;\s*c\*=1\.\+sfx\*[^;]*;/,"").replace(/gH\+=n1\*\(w1\*\.017[^;]*;\s*c\*=1\.\+n1\*[^;]*;/,"");if(n-s.length<160)throw Error("주름 잡음 줄을 찾지 못함");return s}
var hxhvFl=e=>e.replace(/\bVR\b/g,"varying");
function hxhvMk(k,own){/* k: C 옷, F 얼굴, H 머리카락 */let m=new N.MeshStandardMaterial({side:k==="F"?N.FrontSide:N.DoubleSide});if(k!=="C")m.alphaToCoverage=!0;if(k==="F")m.side=N.DoubleSide;m.shadowSide=N.DoubleSide;m.defines={...m.defines,["HX"+k]:1,HXG:hxhvD.items.hd_m.gr,HXNY:"-1."};
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,Jn,hxhvU,own);s.vertexShader=s.vertexShader.replace("#include <common>",`#include <common>\n${hxhvFl(hxhvVd)}\n${hxhvVs}`).replace("#include <beginnormal_vertex>","vec3 hxP,objectNormal,hxRn; hxSkin(hxP,objectNormal,hxRn);").replace("#include <begin_vertex>","vec3 transformed=hxP; hK=aQ.w; hP0=hb(117); hP1=hb(118); hP2=hb(119); \n#ifdef HXC\n hP2.w=hb(125).x;\n#else\n hP2.w=hb(125).z;\n#endif\n hL=vec4(aL.xyz*1e-4,aL.w/255.); hN=vec4(hxRn,aN.w); hU=aT;");
  let f=s.fragmentShader.replace("#include <common>",`#include <common>\n${hxhvFl(hxhvVd)}\n${cS}\n${hxhvFs}\n${k==="C"?hxhvPt()+hxhvTp+hxhvFo:""}`).replace("#include <map_fragment>",k==="C"?hxhvMc:k==="F"?hxhvMf:hxhvMh).replace("#include <roughnessmap_fragment>","float roughnessFactor=gR;").replace("#include <metalnessmap_fragment>","float metalnessFactor=gMt;").replace("#include <emissivemap_fragment>","totalEmissiveRadiance=gEm;").replace("#include <normal_fragment_maps>",hxhvNm)
   .replace("#include <lights_physical_pars_fragment>",()=>N.ShaderChunk.lights_physical_pars_fragment+hxhvLt).replace("#include <lights_fragment_begin>",()=>N.ShaderChunk.lights_fragment_begin.replace("directLight.color*=sh;","directLight.color*=hxKd==1?gl_FrontFacing?vec3(pow(sh,.62),sh,sh*(.94+.06*sh)):vec3(.8):vec3(hxKd==2&&!gl_FrontFacing?max(sh,.35):sh);"))
   .replace("#include <lights_fragment_end>",`#include <lights_fragment_end>\n{ float ao=clamp(hxAo,0.,1.); vec3 a3=hxKd==1?pow(vec3(ao),vec3(.72,1.,1.08)):vec3(ao); reflectedLight.indirectDiffuse*=mix(vec3(.16),vec3(1.),a3); reflectedLight.indirectSpecular*=mix(.12,1.,ao*ao)*hxEs; reflectedLight.directDiffuse*=mix(vec3(.55),vec3(1.),a3); reflectedLight.directSpecular*=mix(.3,1.,ao);\n if(hxFz>0.){ float f=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); reflectedLight.indirectDiffuse*=1.+f*.55*hxFz; } }`);
  s.fragmentShader=f};m.customProgramCacheKey=()=>"hxh"+k;return m}
function hxhvDp(k){let m=new N.MeshDepthMaterial({depthPacking:N.RGBADepthPacking,side:N.DoubleSide});m.defines={...m.defines,HXD:1,["HX"+k]:1,HXG:1};m.onBeforeCompile=s=>{Object.assign(s.uniforms,Jn,hxhvU);s.vertexShader=s.vertexShader.replace("#include <common>",`#include <common>\n varying vec3 hD;\n${hxhvVs}`).replace("#include <begin_vertex>","vec3 hxN_,hxR_,transformed; hxSkin(transformed,hxN_,hxR_); hD=vec3(aT,aQ.w);");
  s.fragmentShader=s.fragmentShader.replace("#include <common>","#include <common>\n varying vec3 hD; uniform highp sampler2DArray uHH,uHF;").replace("#include <map_fragment>",k==="H"?"if(texture(uHH,vec3(hD.xy,floor(hD.z/32.+.01))).a<.45)discard;":k==="F"?"if(mod(hD.z,32.)>12.5)discard;":"")};m.customProgramCacheKey=()=>"hxhd"+k;return m}
/* 안경: 옛 머리 모형(hm1, hw1)에 붙어 있던 것이라 새 얼굴에 맞춰 직접 만든다. 테 둘, 코걸이, 다리 둘 */
function hxhvGl(G){let Q=[],Nr=[],J=[],W=[],X=[],rg=[],ey=hxhvD.items["hd_"+G].eye[0][1],f=G==="f",zz=x=>.1555-2.4*Math.max(0,Math.abs(x)-.018)**2,hb_=hxhvD.bones.indexOf("head");if(hb_<0)hb_=5;
 let tube=(P,r,cl,n)=>{let b=Q.length/4,m=P.length;for(let i=0;i<m;i++){let a=P[cl?(i+m-1)%m:Math.max(0,i-1)],c=P[cl?(i+1)%m:Math.min(m-1,i+1)],t=new N.Vector3(c[0]-a[0],c[1]-a[1],c[2]-a[2]).normalize(),u=new N.Vector3(0,0,1);if(Math.abs(t.z)>.8)u.set(0,1,0);let v=new N.Vector3().crossVectors(t,u).normalize();u.crossVectors(v,t);
   for(let k=0;k<n;k++){let q=k/n*Math.PI*2,x=Math.cos(q),y=Math.sin(q),d=[0,1,2].map(j=>v.getComponent(j)*x+u.getComponent(j)*y);Q.push(...d.map((e,j)=>Math.round((P[i][j]+e*r)*1e4)),7);Nr.push(...d.map(e=>Math.round(e*127)),0);J.push(hb_,0,0,0);W.push(255,0,0,0)}}
  for(let i=0;i<(cl?m:m-1);i++)for(let k=0;k<n;k++){let a=b+i*n+k,c=b+i*n+(k+1)%n,d=b+(i+1)%m*n+k,e=b+(i+1)%m*n+(k+1)%n;X.push(a,d,c,c,d,e)}};
 for(let[sg_,n]of[[22,6],[14,4],[10,3]]){let s0=X.length,cx=.0325,cy=ey-.004,hw=f?.0262:.0255,hh=f?.0205:.0178,ex=f?.86:.62;for(let s of[-1,1]){let P=[];for(let i=0;i<sg_;i++){let a=i/sg_*Math.PI*2,c=Math.cos(a),q=Math.sin(a),x=cx+Math.sign(c)*Math.abs(c)**ex*hw,y=cy+Math.sign(q)*Math.abs(q)**ex*hh;P.push([s*x,y,zz(x)-(cy-y>0?(cy-y)*.12:0)])}tube(P,.00165,1,n);
   /* 안경 쓰는 여자 머리는 귀를 덮으므로 다리는 머리카락 속으로 들어가는 데까지만 만든다 */tube(f?[[s*(cx+hw),cy+.007,zz(cx+hw)],[s*.0655,ey+.004,.138],[s*.0675,ey+.005,.118]]:[[s*(cx+hw),cy+.007,zz(cx+hw)],[s*.070,ey+.004,.139],[s*.0775,ey+.006,.100],[s*.0825,ey+.008,.052],[s*.0815,ey+.004,.030]],.0016,0,n)}
  tube([[-.0078,cy+.004,.1545],[-.004,cy+.0065,.1565],[.004,cy+.0065,.1565],[.0078,cy+.004,.1545]],.0015,0,n);rg.push([s0,X.length-s0])}
 let n=Q.length/4,q=new Int16Array(Q),l=new Int16Array(q);for(let i=0;i<n;i++)l[i*4+3]=255;return{n,rg,Q:q,N:new Int8Array(Nr),T:new Uint16Array(n*2),J:new Uint8Array(J),W:new Uint8Array(W),L:l,D:new Int8Array(n*4),X:new Uint16Array(X)}}
/* ----- 묶음: 조각마다, 세밀함 3단계마다 하나씩 ----- */
function hxhvSlot(nm){let s=hxhvI[nm];if(s)return s;let o=hxhvD.items[nm];if(!o)return null;let k=nm.slice(0,2)==="hd"?"F":/^h[mf]\d/.test(nm)?"H":"C",at={aQ:new N.BufferAttribute(o.Q,4),aN:new N.BufferAttribute(o.N,4,!0),aT:new N.BufferAttribute(o.T,2,!0),aI:new N.BufferAttribute(o.J,4),aW:new N.BufferAttribute(o.W,4,!0),aL:new N.BufferAttribute(o.L,4),aD:new N.BufferAttribute(o.D,4)},ix=new N.BufferAttribute(o.X,1);
 s=hxhvI[nm]={k,ix,g:[],m:[],a:[],n:[0,0,0]};for(let l=0;l<3;l++){let G=new N.InstancedBufferGeometry;for(let a in at)G.setAttribute(a,at[a]);G.setIndex(ix);G.setDrawRange(...o.rg[l]);G.instanceCount=0;let r=new N.InstancedBufferAttribute(new Float32Array(HXHC),1);r.setUsage(N.DynamicDrawUsage);G.setAttribute("iR",r);G.boundingSphere=new N.Sphere(new N.Vector3,1e4);
  let m=new N.Mesh(G,hxhvM[k==="F"?nm:k]);m.frustumCulled=!1;m.raycast=()=>{};m.visible=!1;m.receiveShadow=!0;m.castShadow=!0;m.customDepthMaterial=hxhvM["d"+k];m.renderOrder=k==="H"?-3:-4;
  /* 그림자는 한 단계 성긴 삼각형으로 그린다 */let lo=o.rg[l],sh=o.rg[Math.min(2,l?2:1)];m.onBeforeShadow=()=>{G.drawRange.start=sh[0];G.drawRange.count=sh[1]};m.onAfterShadow=()=>{G.drawRange.start=lo[0];G.drawRange.count=lo[1]};
  hxhvGp.add(m);s.g.push(G);s.m.push(m);s.a.push(r)}
 hxhvSl.push(s);return s}
/* ----- 옷차림 번호 → 새 조각 ----- */
var hxhvTT=[,"jkt","jkt","jkt","sut","lng","hod","hod","lng","tee","ssh","sht","lng","tee","puf","puf","cot","jkt","fld","lng","ttl","ssh","lng","sut","lng","cot","tee","ssh"],hxhvOT={m0:"sht",m1:"tee",m2:"hod",m3:"sut",m4:"puf",m5:"tee",m6:"cot",w0:"sht",w1:"tee",w2:"drs",w3:"sut",w4:"lng",w5:"cot",w6:"lng"},hxhvTk={tee:[.004,.90],ssh:[.006,.88],sht:[.006,.88],lng:[.010,.86],ttl:[.010,.86],hod:[.014,.82],jkt:[.015,.82],puf:[.015,.80],fld:[.015,.76],sut:[.016,.74],cot:[.058,.52],drs:[.02,.4]};
var hxhvH=(a,b)=>{let x=Math.sin(a*127.1+b*311.7+7.3)*43758.5453;return x-Math.floor(x)};
function hxhvSet(L,st){/* 겉모습이 바뀌었을 때만 다시 고른다 */
 let f=L.m[0]==="w",G=f?"f":"m",pat=Math.floor(L.pat||0),hT=Math.floor(pat%256/8),hB=Math.floor(pat%4096/256),tp=hT?hxhvTT[hT]||"lng":hxhvOT[L.m]||"tee",lw,A=f?EG:AG,i=A.indexOf(L.hd||(f?"hw0":"hm0")),hg=f?"f":"m";if(L.m==="w2"&&!hT)tp="drs";
 if(tp==="drs")lw="leg";else if(L.m==="w3")lw="ski";else if(L.m==="w4")lw="lsk";else if(L.m==="m5"&&!hT&&!hB||hB===8)lw="sho";else if(hB===3||hB===6||tp==="sut"&&!hB)lw="slk";else lw="jen";
 if(i<0){i=(f?AG:EG).indexOf(L.hd);hg=f?"m":"f"}
 let fc=L.face||0,v=Math.abs(Math.floor(fc*1.0001))%997,old=L.old||0,wt=st.w,wst=fc>=399.5;st.g=G;st.face=fc;st.seed=hxhvH(fc,1);
 st.sl=[tp+"_"+G,lw+"_"+G,"hd_"+G,i<0?null:`h${hg}${i}_${hg}`,L.hd==="hm1"||L.hd==="hw1"?"gls_"+G:null].filter(Boolean).map(hxhvSlot);if(st.sl.some(x=>!x))return!1;
 let ys=[0,1,2,3,5],yf=[6,7,8,10,11],ch=hxhvH(v,2)*5|0;st.fl=old?f?9:4:(f?yf:ys)[ch];
 /* 얼굴 모양 열 가지 가운데 셋을 섞어 사람마다 다르게 만든다 */wt.fill(0);let a=hxhvH(v,3)*10|0,b=hxhvH(v,4)*10|0,c=hxhvH(v,5)*10|0;wt[a]+=.62+.25*hxhvH(v,6);wt[b]+=.40*hxhvH(v,7)+.12;wt[c]+=.38*(hxhvH(v,8)-.35);if(wst){wt[3]+=.35;wt[8]+=.4}st.lid=.10+.13*hxhvH(v,11)+(old?.08:0);wt[10]=old?.85+.2*hxhvH(v,9):.06*hxhvH(v,10);
 let t=hxhvTk[tp]||[0,1];st.tk=t[0];st.ty=t[1];st.nk=tp==="ttl"?.013:0;st.wd=(tp==="cot"?.045:tp==="puf"?.03:tp==="jkt"||tp==="hod"||tp==="fld"||tp==="sut"?.012:0)+(lw==="lsk"||lw==="sho"?.02:lw==="ski"?.01:0);st.hh=tp==="hod"?.075:0;st.ey=hxhvD.items["hd_"+G].eye[0][1];st.k0=L.m;st.k1=L.pat;st.k2=L.hd;st.k3=L.face;st.ok=1;return!0}
function hxhvNew(L){let st={g:"m",M:new Float32Array(468),face:0,seed:0,fat:0,ex:new Float32Array(8),look:[0,0],w:new Float32Array(20),x:0,y:0,z:0,fr:-9,sel:0,ok:0,sl:null};for(let i=0;i<39;i++)st.M[i*12]=st.M[i*12+5]=st.M[i*12+10]=1;return st}
/* 같은 차림을 여럿이 나눠 쓰는 무리에서는 바로 앞 자리에서 가장 가까운 상태를 이어받는다 */
function hxhvFind(L,x,y,z){let A=hxhvW.get(L);if(!A)return null;let b=null,d=A.length===1?1e12:16;for(let i=0;i<A.length;i++){let s=A[i];if(s.fr===hxhvR.fr)continue;let q=(s.x-x)**2+(s.y-y)**2+(s.z-z)**2;if(q<d){d=q;b=s}}return b}
function hxhvPut(L,x,y,z){let A=hxhvW.get(L);if(!A)hxhvW.set(L,A=[]);for(let i=0;i<A.length;i++)if(A[i].fr<hxhvR.fr-240){let s=A[i];s.fr=-9;return s}let s=hxhvNew(L);A.push(s);return s}
/* ----- 한 장면의 시작과 끝 ----- */
var hxhvQs=()=>{let q=g.q||1,au=M?.opt?.q==="auto";return q<.72?0:q<.9?1:q<1.05?au?2:1:q<1.3?2:3},hxhvCp=[4,8,16,28],hxhvRg=[13,20,34,60],hxhvLd=[[2.4,6.5],[3.2,9],[5.5,15],[9,24]];
function hxhvBeg(){let R=hxhvR;R.n=0;R.fr++;if(!R.on)return;let q=hxhvQs();if(q!==R.q){R.q=q;R.cap=hxhvCp[q];if(q>=2&&R.ts<1024&&!R.tb){R.tb=1;hxhvTxA(1024).catch(()=>{}).finally(()=>{R.tb=0})}}
 let t=g.t||0,d=t-R.gt;R.gt=t;R.dt=d>0&&d<.12?d:d>=.12?.12:0;let p=g.cam.position;R.ax=Math.round(p.x);R.ay=Math.round(p.y);R.az=Math.round(p.z);hxhvGp.position.set(R.ax,R.ay,R.az);R.zf=Math.tan((g.cam.fov||62)*Math.PI/360)/.6009;
 /* 앞 장면에서 잰 거리로 이번에 새 모형을 쓸 사람의 바깥 경계를 정한다 */R.cut=R.nd>=R.cap?hxhvDs[R.cap-1]:1e9;R.nd=0;for(let i=0;i<hxhvSl.length;i++){let s=hxhvSl[i];s.n[0]=s.n[1]=s.n[2]=0}}
function hxhvRank(d){let n=hxhvR.nd,A=hxhvDs,m=HXHC;if(n>=m&&d>=A[m-1])return;let i=Math.min(n,m-1);while(i>0&&A[i-1]>d){A[i]=A[i-1];i--}A[i]=d;if(n<m)hxhvR.nd=n+1}
function hxhvEnd(){let R=hxhvR;if(!R.on)return;for(let i=0;i<hxhvSl.length;i++){let s=hxhvSl[i];for(let l=0;l<3;l++){let n=s.n[l],m=s.m[l];m.visible=n>0;s.g[l].instanceCount=n;if(n){let a=s.a[l];a.clearUpdateRanges();a.addUpdateRange(0,n);a.needsUpdate=!0}}}if(R.n)hxhvU.uHB.value.needsUpdate=!0}
/* ----- 한 사람 그리기. 그렸으면 참 ----- */
/* 옛 그리기에 넘기는 행렬만 받아 낸다. 기울기와 비탈은 동작 쪽이 뼈에 넣으므로 nf 로 온 사람은 자리와 방향만 쓴다 */
var hxhvB={add(m){hxhvMt.copy(m);return 0},put(x,y,z,h,s){let e=hxhvMt.elements,c=Math.cos(h),n=Math.sin(h),k=typeof s==="number"?s:1;e[0]=c*k;e[1]=0;e[2]=-n*k;e[3]=0;e[4]=0;e[5]=k;e[6]=0;e[7]=0;e[8]=n*k;e[9]=0;e[10]=c*k;e[11]=0;e[12]=x;e[13]=y;e[14]=z;e[15]=1;return 0}};
function hxhvDraw(L,lod,cb){let R=hxhvR,pose=e0[0],me=L===S.look;if(L.hxl||!L.m)return!1;let q_=hxhvNf;q_.on?hxhvB.put(q_.x,q_.y,q_.z,q_.h,1):cb(hxhvB);let e=hxhvMt.elements,x=e[12],y=e[13],z=e[14],p=g.cam.position,d=Math.hypot(x-p.x,y+1-p.y,z-p.z)*R.zf;if(!(d<hxhvRg[R.q]*1.15))return!1;hxhvRank(me?0:d);
 let st=hxhvFind(L,x,y,z),was=st&&st.sel&&st.fr>=R.fr-2;if(!me&&(d>hxhvRg[R.q]*(was?1.12:1)||d>R.cut*(was?1.12:1)+(was?.4:0))||R.n>=Math.min(HXHC,R.cap+(me?4:3))){if(st)st.sel=0;return!1}
 if(!st)st=hxhvPut(L,x,y,z);if(!st.ok||st.k0!==L.m||st.k1!==L.pat||st.k2!==L.hd||st.k3!==L.face)if(!hxhvSet(L,st)){L.hxl=1;return!1}
 let c=hxhvC,xc=L.xc|0,nf_=hxhvNf.on,f=L.fat||0;if(!was){st.nw=1}else st.nw=0;st.x=x;st.y=y;st.z=z;st.fr=R.fr;st.sel=1;st.fat=f>0?Math.min(1.15,f*.60):Math.max(-.35,f*.35);
 if(nf_){c.x=hxhvNf.x;c.y=hxhvNf.y;c.z=hxhvNf.z;c.h=hxhvNf.h;c.lean=hxhvNf.l;c.mat=null;c.sl=L.sl||hxhvZ;c.roll=me?hxhvNf.r:void 0}else{c.x=x;c.y=y;c.z=z;c.h=Math.atan2(e[8],e[10]);c.lean=0;c.mat=hxhvMt;c.sl=hxhvZ;c.roll=0}
 c.ph=t0[2];c.am=t0[3];c.pose=pose;c.cr=(xc&15)/15;c.wb=(xc>>4&15)/15;c.k=e0[3];c.fs=e0[2];c.dist=d;c.me=me;c.old=L.old||0;
 if(hxhPose(st,c,R.dt)===!1){st.sel=0;return!1}
 let row=R.n++,B=hxhvU.uHB.value.image.data,o=row*HXHW*4,m=st.M,k=c.k,A=hxhvA,X=e[12]-R.ax,Y=e[13]-R.ay,Z=e[14]-R.az;A[0]=e[0]*k;A[1]=e[4]*k;A[2]=e[8]*k;A[3]=e[1]*k;A[4]=e[5]*k;A[5]=e[9]*k;A[6]=e[2]*k;A[7]=e[6]*k;A[8]=e[10]*k;
 for(let i=0,j=0,q=o;i<39;i++,j+=12)for(let r=0;r<9;r+=3){let a=A[r],b=A[r+1],w=A[r+2];B[q++]=a*m[j]+b*m[j+4]+w*m[j+8];B[q++]=a*m[j+1]+b*m[j+5]+w*m[j+9];B[q++]=a*m[j+2]+b*m[j+6]+w*m[j+10];B[q++]=a*m[j+3]+b*m[j+7]+w*m[j+11]+(r===0?X:r===3?Y:Z)}
 o+=468;let a=L.a;B[o]=a[0];B[o+1]=a[1];B[o+2]=a[2];B[o+3]=a[3];B[o+4]=L.shoe;B[o+5]=L.pat||0;B[o+6]=L.face||0;B[o+7]=st.fl;B[o+8]=st.look[0];B[o+9]=st.look[1];B[o+10]=st.g==="f"?1:0;B[o+11]=st.fat;
 for(let i=0;i<11;i++)B[o+12+i]=st.w[i];for(let i=0;i<8;i++)B[o+23+i]=st.ex[i];B[o+23]=Math.min(1,st.lid+(1-st.lid)*st.ex[0]);B[o+31]=st.hh;B[o+32]=st.tk;B[o+33]=st.ty;B[o+34]=st.ey;B[o+35]=st.nk;{/* 팔이 내려온 정도 (왼, 오른) */let G=hxhG[st.g];for(let s=0;s<2;s++){let u=G.arm[s].u,j=(7+s*4)*12,x=m[j]*u[0]+m[j+1]*u[1]+m[j+2]*u[2],y=m[j+4]*u[0]+m[j+5]*u[1]+m[j+6]*u[2],z=m[j+8]*u[0]+m[j+9]*u[1]+m[j+10]*u[2],t=(-(x*m[37]+y*m[41]+z*m[45])-.70)/.27;t=t<0?0:t>1?1:t;B[o+36+s]=t*t*(3-2*t)}}
 let D=hxhvLd[R.q],l=d<D[0]*(st.lo===0?1.12:1)?0:d<D[1]*(st.lo<=1?1.1:1)?1:2;st.lo=l;for(let i=0;i<st.sl.length;i++){let s=st.sl[i],n=s.n[l]++;s.a[l].array[n]=row}
 return!0}
/* ----- 가로채기 ----- */
{let k=nf;nf=function(e,t,n,i,s,o,r,a=0,c=1,l=0,f){let q=hxhvNf;q.on=1;q.x=t;q.y=n;q.z=i;q.h=s;q.l=l;q.r=f?2*Math.atan2(f.z,f.w):0;try{k(e,t,n,i,s,o,r,a,c,l,f)}finally{q.on=0}}}
{let k=JS;JS=(e,t,n)=>{if(hxhvR.on)try{if(hxhvDraw(e,t,n))return}catch(x){hxhvOff(x)}k(e,t,n)}}
{let a=ES,b=PS;ES=()=>{a();hxhvBeg()};PS=()=>{b();hxhvEnd()}}
{let k=hxpSw;hxpSw=function(o,x){o.hxl=1;/* 방탄모와 조끼는 옛 몸에 맞춰 만든 것이다 */return k(o,x)}}
function hxhvOff(e){hxhvR.on=0;hxhvR.err=String(e&&e.message||e);console.warn("새 사람을 쓰지 못해 옛 모형으로 그립니다: "+hxhvR.err);if(hxhvGp)hxhvGp.visible=!1}
/* ----- 준비: 게임이 돌기 시작한 뒤 조금씩 읽는다 ----- */
async function hxhvLoad(){let R=hxhvR,T0=performance.now();R.st=1;let f=async u=>{let r=await fetch(u);if(!r.ok)throw Error(u+" "+r.status);return r};
 let ab=await(await f("assets/hum/hum.json")).arrayBuffer(),an=await(await f("assets/hum/anim.json")).json();
 try{hxhvD=await hxhvWk(ab.slice(0))}catch(_){let t=performance.now();hxhvD=(await hxhvDec(ab,async()=>{if(performance.now()-t>5){await ls(8);t=performance.now()}}))[0]}ab=null;R.st=2;await ls(8);
 for(let k of["hd_m","hd_f"]){let o=hxhvD.items[k],t=o.gt=new N.DataTexture(o.G,512,o.gh,N.RGBAIntegerFormat,N.UnsignedShortType);t.internalFormat="RGBA16UI";t.minFilter=t.magFilter=N.NearestFilter;t.generateMipmaps=!1;t.unpackAlignment=4;t.needsUpdate=!0;o.ms19=new Float32Array(38);o.ms19.set(o.ms)}
 hxhvD.items.gls_m=hxhvGl("m");hxhvD.items.gls_f=hxhvGl("f");
 let bt=hxhvU.uHB.value=new N.DataTexture(new Float32Array(HXHW*HXHC*4),HXHW,HXHC,N.RGBAFormat,N.FloatType);bt.minFilter=bt.magFilter=N.NearestFilter;bt.generateMipmaps=!1;bt.needsUpdate=!0;hxhvU.uHM.value=hxhvD.items.hd_m.gt;hxhvU.uHS.value=hxhvD.items.hd_m.ms19;
 await hxhAnimInit(hxhvD,an);await ls(8);R.q=hxhvQs();R.cap=hxhvCp[R.q];await hxhvTxA(R.q>=2?1024:512);R.st=3;
 for(let k of"CFH"){hxhvM[k]=hxhvMk(k);hxhvM["d"+k]=hxhvDp(k)}/* 얼굴 모양 자료가 남녀 다르므로 재질도 따로 둔다 */for(let k of["hd_m","hd_f"]){let o=hxhvD.items[k];hxhvM[k]=hxhvMk("F",{uHM:{value:o.gt},uHS:{value:o.ms19}})}hxhvGp=new N.Group;hxhvGp.name="hxh";
 /* 셰이더를 미리 만들어 처음 보일 때 멈칫하지 않게 한다 */
 let tg=new N.Group;for(let[n,k]of[["tee_m","C"],["hd_m","F"],["hm0_m","H"]]){let s=hxhvSlot(n);for(let d of["","d"]){let m=new N.Mesh(s.g[2],hxhvM[d+k]);m.receiveShadow=!d;tg.add(m)}}
 let o=g.R.getRenderTarget();if(g.pp&&Tf)g.R.setRenderTarget(Tf);let pr=g.R.compileAsync(tg,g.cam,g.scene);g.R.setRenderTarget(o);await pr;
 let gl=g.R.getContext();for(let k in hxhvM){let p=g.R.properties.get(hxhvM[k]).currentProgram;if(p&&!gl.getProgramParameter(p.program,gl.LINK_STATUS))throw Error("셰이더 "+k+": "+(gl.getShaderInfoLog(p.fragmentShader)||gl.getShaderInfoLog(p.vertexShader)||gl.getProgramInfoLog(p.program)||"").slice(0,400))}
 g.scene.add(hxhvGp);R.st=4;R.on=1;R.ms=Math.round(performance.now()-T0)}
(function hxhvGo(){if(typeof hxhPose!=="function"||typeof hxhAnimInit!=="function"||typeof DecompressionStream==="undefined"){hxhvR.err="동작 없음";return}if(!g.R||!g.scene||!g.scene.environment||!g.state||!Kn){setTimeout(hxhvGo,400);return}setTimeout(()=>hxhvLoad().catch(hxhvOff),900)})();
