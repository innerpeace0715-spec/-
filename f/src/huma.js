/* ===== 새 사람의 움직임: 동작 기록 섞기, 발 붙이기, 손 맞추기, 쓰러짐 ===== */
/* 뼈 순서: 0 골반 1~3 허리·가슴 4 목 5 머리 6~9 왼팔 10~13 오른팔 14~17 왼다리 18~21 오른다리 22~27 왼손가락 28~33 오른손가락 34 35 아래팔 비틀림 36 37 위팔 비틀림 38 머리카락 */
var hxhA=null,hxhG=null,hxhPar=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20,9,22,9,24,9,26,13,28,13,30,13,32,8,12,7,11,5],hxhReady=!1,
hxhQ=new Float64Array(160),hxhX=new Float64Array(120),hxhT=new Float64Array(88),hxhU=new Float64Array(88),hxhHp=new Float64Array(3),hxhW1=new Float64Array(12),hxhLA=[new Float64Array(7),new Float64Array(7)],hxhF=new Float64Array(8),hxhLP=[new Float64Array(24),new Float64Array(24)],hxhV=new Float64Array(24),hxhR=new Float64Array(64),hxhMir=[0,1,2,3,4,5,10,11,12,13,6,7,8,9,18,19,20,21,14,15,16,17],hxhFx=0;
var hxhC=(a,b,c)=>a<b?b:a>c?c:a,hxhL=(a,b,t)=>a+(b-a)*t,hxhS=(a,b,x)=>{x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x)},hxhFr=x=>x-Math.floor(x),hxhH=p=>{p=hxhFr(p*.1031);p*=p+33.33;p*=p+p;return hxhFr(p)},hxhWr=a=>{a%=6.283185307;return a>Math.PI?a-6.283185307:a<-Math.PI?a+6.283185307:a};
/* ----- 회전 셈 (모두 x y z w) ----- */
function hxhMul(o,i,a,j,b,k){let ax=a[j],ay=a[j+1],az=a[j+2],aw=a[j+3],bx=b[k],by=b[k+1],bz=b[k+2],bw=b[k+3];o[i]=aw*bx+ax*bw+ay*bz-az*by;o[i+1]=aw*by-ax*bz+ay*bw+az*bx;o[i+2]=aw*bz+ax*by-ay*bx+az*bw;o[i+3]=aw*bw-ax*bx-ay*by-az*bz}
function hxhMcj(o,i,a,j,b,k){/* 켤레(a)*b */let ax=-a[j],ay=-a[j+1],az=-a[j+2],aw=a[j+3],bx=b[k],by=b[k+1],bz=b[k+2],bw=b[k+3];o[i]=aw*bx+ax*bw+ay*bz-az*by;o[i+1]=aw*by-ax*bz+ay*bw+az*bx;o[i+2]=aw*bz+ax*by-ay*bx+az*bw;o[i+3]=aw*bw-ax*bx-ay*by-az*bz}
function hxhRot(o,i,q,j,x,y,z){let a=q[j],b=q[j+1],c=q[j+2],w=q[j+3],u=2*(b*z-c*y),v=2*(c*x-a*z),t=2*(a*y-b*x);o[i]=x+w*u+b*t-c*v;o[i+1]=y+w*v+c*u-a*t;o[i+2]=z+w*t+a*v-b*u}
function hxhPre(o,i,ax,r){/* 축 0 x 1 y 2 z 로 앞에서 곱한다: o = R(r)*o */let s=Math.sin(r*.5),c=Math.cos(r*.5),x=o[i],y=o[i+1],z=o[i+2],w=o[i+3];if(ax===0){o[i]=c*x+s*w;o[i+1]=c*y-s*z;o[i+2]=c*z+s*y;o[i+3]=c*w-s*x}else if(ax===1){o[i]=c*x+s*z;o[i+1]=c*y+s*w;o[i+2]=c*z-s*x;o[i+3]=c*w-s*y}else{o[i]=c*x-s*y;o[i+1]=c*y+s*x;o[i+2]=c*z+s*w;o[i+3]=c*w-s*z}}
function hxhAx(o,i,x,y,z,r){let s=Math.sin(r*.5);o[i]=x*s;o[i+1]=y*s;o[i+2]=z*s;o[i+3]=Math.cos(r*.5)}
function hxhExp(o,i,x,y,z){let a=Math.sqrt(x*x+y*y+z*z),s=a<1e-5?.5:Math.sin(a*.5)/a;o[i]=x*s;o[i+1]=y*s;o[i+2]=z*s;o[i+3]=Math.cos(a*.5)}
function hxhMix(o,a,w,f,t){/* o ← o 와 a 를 섞는다 (뼈 f~t) */if(w<=0)return;for(let i=f*4,e=t*4;i<e;i+=4){let d=o[i]*a[i]+o[i+1]*a[i+1]+o[i+2]*a[i+2]+o[i+3]*a[i+3],p=1-w,q=d<0?-w:w,x=o[i]*p+a[i]*q,y=o[i+1]*p+a[i+1]*q,z=o[i+2]*p+a[i+2]*q,s=o[i+3]*p+a[i+3]*q,n=1/Math.sqrt(x*x+y*y+z*z+s*s||1);o[i]=x*n;o[i+1]=y*n;o[i+2]=z*n;o[i+3]=s*n}}
function hxhSl(o,i,a,j,b,k,w){let d=a[j]*b[k]+a[j+1]*b[k+1]+a[j+2]*b[k+2]+a[j+3]*b[k+3],p=1-w,q=d<0?-w:w,x=a[j]*p+b[k]*q,y=a[j+1]*p+b[k+1]*q,z=a[j+2]*p+b[k+2]*q,s=a[j+3]*p+b[k+3]*q,n=1/Math.sqrt(x*x+y*y+z*z+s*s||1);o[i]=x*n;o[i+1]=y*n;o[i+2]=z*n;o[i+3]=s*n}
/* 방향 d 와 옆축 a 로 만든 틀(d, a, d×a)의 회전 */
function hxhFrm(o,i,dx,dy,dz,ax,ay,az){let n=1/Math.sqrt(dx*dx+dy*dy+dz*dz||1e-12);dx*=n;dy*=n;dz*=n;let t=ax*dx+ay*dy+az*dz;ax-=dx*t;ay-=dy*t;az-=dz*t;n=ax*ax+ay*ay+az*az;if(n<1e-9){if(Math.abs(dx)<.9){ax=1-dx*dx;ay=-dx*dy;az=-dx*dz}else{ax=-dy*dx;ay=1-dy*dy;az=-dy*dz}n=ax*ax+ay*ay+az*az}n=1/Math.sqrt(n);ax*=n;ay*=n;az*=n;
 let cx=dy*az-dz*ay,cy=dz*ax-dx*az,cz=dx*ay-dy*ax,r=dx+ay+cz,s,x,y,z,w;if(r>0){s=Math.sqrt(r+1)*2;w=.25*s;x=(az-cy)/s;y=(cx-dz)/s;z=(dy-ax)/s}else if(dx>ay&&dx>cz){s=Math.sqrt(1+dx-ay-cz)*2;w=(az-cy)/s;x=.25*s;y=(ax+dy)/s;z=(cx+dz)/s}else if(ay>cz){s=Math.sqrt(1+ay-dx-cz)*2;w=(cx-dz)/s;x=(ax+dy)/s;y=.25*s;z=(cy+az)/s}else{s=Math.sqrt(1+cz-dx-ay)*2;w=(dy-ax)/s;x=(cx+dz)/s;y=(cy+az)/s;z=.25*s}o[i]=x;o[i+1]=y;o[i+2]=z;o[i+3]=w}
/* ----- 자료 읽기 ----- */
function hxhSk(J0){let J=new Float64Array(117),D=new Float64Array(117),t=new Float64Array(16),cj=(a,i)=>{a[i]*=-1;a[i+1]*=-1;a[i+2]*=-1};for(let i=0;i<38;i++)for(let k=0;k<3;k++)J[i*3+k]=J0[i][k];J[115]=J[16]+.005;J[116]=J[17]-.085;for(let i=1;i<39;i++)for(let k=0;k<3;k++)D[i*3+k]=J[i*3+k]-J[hxhPar[i]*3+k];
 let G={J,D,arm:[],leg:[],hand:[],fin:[]},v=(a,b)=>[J[b*3]-J[a*3],J[b*3+1]-J[a*3+1],J[b*3+2]-J[a*3+2]],X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],L=a=>Math.hypot(...a);
 for(let s=0;s<2;s++){let a=7+s*4,u=v(a,a+1),w=v(a+1,a+2),h=X(u,w),qu=new Float64Array(4),qw=new Float64Array(4);hxhFrm(qu,0,...u,...h);hxhFrm(qw,0,...w,...h);cj(qu,0);cj(qw,0);G.arm.push({a,u:u.map(x=>x/L(u)),w:w.map(x=>x/L(w)),l1:L(u),l2:L(w),qu,qw});
  a=14+s*4;u=v(a,a+1);w=v(a+1,a+2);qu=new Float64Array(4);qw=new Float64Array(4);hxhFrm(qu,0,...u,1,0,0);hxhFrm(qw,0,...w,1,0,0);cj(qu,0);cj(qw,0);G.leg.push({a,l1:L(u),l2:L(w),qu,qw});
  let H=9+s*4,f=22+s*6,fi=v(H,f+2),ix=v(f+2,f),n=X(fi,ix);if(!s)n=n.map(x=>-x);let nl=L(n);n=n.map(x=>x/nl);let qh=new Float64Array(4);hxhFrm(qh,0,...fi,...n);cj(qh,0);/* 손바닥 가운데: 손목에서 */let pc=[0,1,2].map(k=>(D[(f+2)*3+k]+D[f*3+k])*.5*.80-n[k]*.022);G.hand.push({q:qh,pc,n,fi});
  let ax=[];for(let b of[f,f+2,f+4]){let d=v(b,b+1),p=b===f+4?[fi[0]/L(fi)*.45-n[0]*.8-ix[0]/L(ix)*.6,fi[1]/L(fi)*.45-n[1]*.8-ix[1]/L(ix)*.6,fi[2]/L(fi)*.45-n[2]*.8-ix[2]/L(ix)*.6]:n.map(x=>-x),c=X(d,p),l=L(c);ax.push(c.map(x=>x/l))}G.fin.push(ax)}
 G.th=J[14*3+1];G.hz=J[2]-J[14*3+2];G.fy=J[16*3+1];G.ty=J[17*3+1];G.by=J[17*3+1]-J[16*3+1];G.so=0;G.fl=Math.hypot(D[17*3],D[17*3+1],D[17*3+2]);return G}
function hxhAnimInit(header,b){hxhG={m:hxhSk(header.J.m),f:hxhSk(header.J.f)};hxhG.m.so=.019;hxhG.f.so=.015;/* 신발 밑창 두께 */
 let go=u8=>{let dv=new DataView(u8.buffer,u8.byteOffset),n=dv.getUint32(0,!0),h=JSON.parse(new TextDecoder().decode(u8.subarray(4,4+n))),p=4+n,F=h.F,un=(N,sc)=>{let o=new Float32Array(F*N),T=F*N,k=0;for(let c=0;c<N;c++){let v=0;for(let f=0;f<F;f++,k++){let z=u8[p+k]|u8[p+k+T]<<8|u8[p+k+T*2]<<16;v+=z&1?-(z+1>>1):z>>1;o[f*N+c]=v*sc}}p+=T*3;return o},q=un(88,1/32767),H=un(3,1e-4);hxhA={c:h.clips,q,h:H};for(let k in h.clips){let c=h.clips[k];if(c.c)c.c=c.c.map(s=>Uint8Array.from(s,x=>+x))}return hxhReady=!0};
 if(b&&b.z){let r=atob(b.z),u=new Uint8Array(r.length);for(let i=0;i<r.length;i++)u[i]=r.charCodeAt(i);b=u}if(b instanceof ArrayBuffer)b=new Uint8Array(b);if(b[0]===31&&b[1]===139)return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer().then(x=>go(new Uint8Array(x)));return Promise.resolve(go(b))}
/* 동작 한 장 꺼내기: f 는 장 번호(소수) */
function hxhSm(o,C,f,a=0,e=22){let n=C.n,i=Math.floor(f),t=f-i,j;if(C.y){i%=n;i<0&&(i+=n);j=i+1===n?0:i+1}else{if(i>=n-1){i=n-1;t=0}if(i<0){i=0;t=0}j=Math.min(n-1,i+1)}let q=hxhA.q,A=(C.o+i)*88,B=(C.o+j)*88,p=1-t;for(let k=a*4,E=e*4;k<E;k+=4){let x=q[A+k],y=q[A+k+1],z=q[A+k+2],w=q[A+k+3],X=q[B+k],Y=q[B+k+1],Z=q[B+k+2],W=q[B+k+3],g=x*X+y*Y+z*Z+w*W<0?-t:t;x=x*p+X*g;y=y*p+Y*g;z=z*p+Z*g;w=w*p+W*g;g=1/Math.sqrt(x*x+y*y+z*z+w*w);o[k]=x*g;o[k+1]=y*g;o[k+2]=z*g;o[k+3]=w*g}
 let h=hxhA.h;A=(C.o+i)*3;B=(C.o+j)*3;hxhV[0]=h[A]*p+h[B]*t;hxhV[1]=h[A+1]*p+h[B+1]*t;hxhV[2]=h[A+2]*p+h[B+2]*t}
/* ----- 옛 자세 공식 (ped) 을 그대로 옮긴 각도: [팔 앞뒤, 팔꿈치, 팔 벌림, 아래팔 돌림, 다리, 무릎, 손 쥠] ----- */
function hxhAng(po,ph,am,qf,cr,wb,t,fs){let sn=Math.sin,cs=Math.cos,mx=hxhL,cl=hxhC,still=am<.05?1:0;for(let s=0;s<2;s++){let sg=s?-1:1,sd=s?0:1,A=hxhLA[s],arm=0,elb=0,leg=0,kne=0,aut=0,fy=0,cu=.24,s0=sn(ph+(sd?0:Math.PI)),c0=cs(ph+(sd?0:Math.PI)),gR=hxhS(.62,.95,am),gA=am<.02?0:.80*am**.62,gv=.8+.45*hxhH(fs*3.7+1),swk=Math.max(0,cs(ph+(sd?0:Math.PI)+.62)),wk=am<.02?0:hxhS(0,.16,am);
 leg=s0*gA+gR*.10;kne=-wk*(mx(.09,.30,gR)+mx(.98,1.45,gR)*swk*Math.min(1,am*3.2)+.13*Math.max(0,s0)*Math.max(0,-c0)*2);arm=-s0*gA*mx(.62,.85,gR)*gv+gR*.12;elb=.13+.10*hxhH(fs*5.1)+wk*(mx(.12,1.25,gR)+Math.max(0,-s0)*mx(.28,.35,gR));
 let w5=1-hxhS(.05,.3,am),q=cl(qf,0,1);
 switch(po){case 26:leg=1.16;kne=-1.62;arm=1.24;elb=.26;aut=.17;cu=.95;break;case 27:if(sd){arm=2.72;elb=.42;cu=1}break;case 1:leg=1.45;kne=-1.35;arm=.95;elb=.45;cu=.85;break;case 2:arm=2.6;elb=.5;aut=.25;leg=0;kne=0;cu=.06;break;
 case 3:if(sd){arm=.55+.18*sn(t*4+fs*9);elb=1.1+.2*sn(t*5.1+fs)}break;case 4:if(sd){arm=1.25;elb=1}break;case 5:{let q5=cl(sd?(qf<1.5?qf:0):(qf>1.5?qf-2:0),0,1);arm=mx(.7,1.5,q5);elb=mx(1.7,.1,q5);leg=mx(leg,sg*.18,w5);kne=mx(kne,-.14,w5);cu=1;break}
 case 6:if(sd){arm=.75;elb=1.75}break;case 7:leg=1.45;kne=-1.45;arm=.55;elb=.7;break;
 case 8:arm=.4+.3*sn(ph*1.3);aut=1+.3*sn(ph*2);leg=.35*s0;kne=-.5;break;
 case 9:if(!sd){arm=1.5+qf;elb=.04}else{arm=1.38+qf;elb=.22;aut=-.42}cu=1;break;
 case 10:if(!sd){arm=mx(.95,1.25,q);elb=mx(1.85,.12,q)}else{arm=mx(.8,.35,q);elb=mx(1.85,1.25,q);fy=.35}leg=mx(leg,sg*.18,w5);kne=mx(kne,-.14,w5);cu=1;break;
 case 11:arm=.7;elb=1.5;aut=.18;if(sd){leg=mx(.75,1.5,q);kne=mx(-1.75,-.06,q)}else{leg=-.10;kne=-.16}cu=.9;break;
 case 12:arm=1.12;elb=1.28;aut=mx(-.30,.02,.5+.5*sn(t*7+fs*5));break;case 13:arm=1.1;elb=2;cu=1;break;
 case 14:if(!sd){arm=.95;elb=2.05}else{arm=.7+.45*sn(t*1.4+fs);elb=.7+.3*sn(t*2.1+fs);aut=.25}leg=sg*.07*sn(t*2.2);kne=-.06-.06*sn(t*4.4);break;
 case 15:if(!sd){arm=.90+qf;elb=1.40}else{arm=1.24+qf;elb=.42;aut=-.10;arm=mx(arm,.42+qf*.55,wb);elb=mx(elb,1.62,wb);aut=mx(aut,.05,wb)}cu=1;break;
 case 16:if(!sd){arm=mx(2.9,.9,q);elb=mx(1.1,.1,q);cu=.95}else{arm=mx(1.35,.25,q);elb=mx(.25,.6,q);cu=.45}break;
 case 17:q=cl(qf,0,1.3);leg=1.45;kne=-1.45;if(!sd){arm=mx(.62,1.12,q);elb=mx(.95,2.02,q);cu=.95}else{arm=.62;elb=.95;aut=-.12;cu=.45}break;
 case 18:q=cl(qf,0,1.3);if(!sd){arm=mx(sn(ph)*am*.55,1.45,q);elb=mx(am*.45+.08,.30,q);cu=.6}else{arm=.12;elb=.75;cu=1}break;
 case 19:arm=.05;elb=sd?mx(2.2,.15,qf):mx(.15,2.2,qf);cu=1;break;case 20:arm=.62;elb=2.35;leg=1.1*qf;kne=-1.9*qf;cu=1;break;case 21:arm=1.5-qf*.95;elb=.05+qf*1.55;aut=qf*.35;leg=.1;kne=-1.5;cu=1;break;
 case 22:arm=.1;elb=.12;aut=mx(.15,2.75,qf);leg=.32*(1-qf)*.6;kne=-leg*1.7;break;case 23:leg=1.25;kne=-2.15;arm=1.75;elb=2.3;aut=-.15;break;case 25:leg=1.25;kne=-2.15;arm=1.05;elb=sd?.62:.5;fy=sd?.3:0;cu=1;break;case 24:arm=sd?.34:.42;elb=sd?1.50:1.42;fy=1.12;cu=.6}
 if(po!==15&&po<30&&po!==0){arm+=cr*.30;elb+=cr*.55;aut+=wb*(.95+.28*sn(t*9+sg*1.7));arm+=wb*.25*sn(t*7+sg);elb+=wb*.25}
 A[0]=arm;A[1]=elb;A[2]=aut;A[3]=fy;A[4]=leg;A[5]=kne;A[6]=cu}
 let q=po===20?hxhC(qf,0,1):1,l=po===20?1.1*q:1.25,m=po===20?-.8*q:-.9;return po===7||po===17?.36:po===20||po===23||po===25?.42*(1-cs(l))+.49*(1-cs(m)):po===22?-.07*sn(hxhC(qf,0,1)*3.1416):0}
/* 쓰러짐 공식 30~34: 각도와 [앞뒤 기울기, 옆 기울기, 돌기, 내려앉기, 띄우기, 축x, 축y] */
function hxhFall(v,T,fs){let e=Math.exp,ab=Math.abs,mx=hxhL,cl=hxhC,sm=hxhS,F=hxhF,r3=hxhH(fs*41.9),sg3=r3>.5?1:-1;F.fill(0);F[6]=.04;for(let s=0;s<2;s++){let sd=s?0:1,A=hxhLA[s],r1=hxhH(fs*17.3+sd*3.1),r2=hxhH(fs*29.7+sd*5.7),r4=hxhH(fs*7.7+sd*11),arm,elb,aut,leg,kne;
 if(v===0){let f=cl((T-.07)/.66,0,1);f=f*f*(1.6-.6*f);let b=sm(0,.28,T)*(1-sm(.55,.95,T)),q=sm(.5,1.05,T),z=Math.max(0,T-.73);F[0]=-1.52*f+.10*e(-6*z)*ab(Math.sin(13*z));F[3]=.91*(1-Math.cos(.55*b));F[4]=.115*f;F[2]=(r3-.5)*.9*f;F[1]=(r3-.5)*.14*f;arm=mx(1.15*sm(0,.22,T)*(.7+.6*r1),.10,q);aut=mx(.55*b,r2>.35?.55+1.15*r1:.30,q);elb=mx(.5+.7*b*r2,r2>.35?.18+.45*r4:1.42,q);leg=mx(.55*b,r4>.55?.62:.05,q);kne=mx(-1.1*b,r4>.55?-1.18:-.10,q)}
 else if(v===1){let f0=sm(0,.34,T),f=cl((T-.16)/.60,0,1);f*=f;let q=sm(.45,.95,T),z=Math.max(0,T-.76);F[0]=1.5*f-.07*e(-7*z)*ab(Math.sin(14*z));F[3]=(.42*(1-Math.cos(.35*f0))+.49*(1-Math.cos(.70*f0)))*(1-q);F[4]=.125*f;F[2]=(r3-.5)*.7*f;arm=mx(1.35*f0,.04,q);elb=mx(.55,r1>.5?.45:.05,q);aut=mx(.15,r1>.5?2.35:.35+.5*r2,q);leg=mx(.35*f0,-.03,q);kne=mx(-1.05*f0,-.05-.55*r4*r4,q)}
 else if(v===2){let f0=sm(0,.42,T),f=cl((T-.20)/.62,0,1);f*=f;let q=sm(.55,1.15,T);F[1]=sg3*1.42*f;F[0]=.34*f0*(1-f)+.10*f;F[3]=(.42*(1-Math.cos(.85*f0))+.49*(1-Math.cos(.70*f0)))*(1-.95*f);F[4]=.165*f;F[2]=sg3*.9*f0;F[5]=-sg3*.10*f;leg=mx(.85*f0,.30+.62*r1,q);kne=mx(-1.55*f0,-.55-.85*r2,q);arm=mx(.55*f0,.62+.45*r1,q);elb=mx(1.35*f0,.65+.8*r2,q);aut=mx(.12,.08,q)}
 else if(v===3){let f0=sm(0,.40,T);f0*=f0;let h=.95+.7*r3,f=cl((T-h)/.60,0,1);f*=f;let q=sm(h+.25,h+.8,T);F[0]=.16*f0+.20*sm(.4,h,T)+1.18*f;F[3]=.49*(1-Math.cos(1.54*f0))*(1-f);F[4]=.125*f;F[6]=.07;F[1]=sg3*.28*f;F[2]=sg3*.25*f;leg=mx(.12*f0,-.02+(r1>=.5?.25*r1:0),q);kne=mx(-1.66*f0,-.12-(r1>=.5?.5*r1:0),q);arm=mx(mx(.2,.78,f0),r2>.5?.45:.05,q);elb=mx(mx(.3,1.85,f0),r2>.5?1.6:.4,q);aut=mx(-.10*f0,r2>.5?.15:1.2*r1+.4,q)}
 else{let f0=sm(0,.50,T),f=cl((T-.55)/.95,0,1);f=f*f*(3-2*f);let q=sm(.9,1.7,T);F[3]=.80*f0*f0*(1-f);F[0]=-.18*f0-1.33*f;F[4]=.115*Math.max(f,f0*.8);F[2]=(r3-.5)*.6*f;F[1]=(r3-.5)*.25*f0;leg=mx(1.35*f0,r1>.4?.75:.12,q);kne=mx(mx(-2.1*f0,-.55,f0*f0),r1>.4?-1.30:-.12,q);arm=mx(-.55*f0,.08,q);elb=mx(.35*f0,.25+(r2>=.6?1:0),q);aut=mx(.35*f0,.25+.9*r4,q)}
 A[0]=arm;A[1]=elb;A[2]=aut;A[3]=0;A[4]=leg;A[5]=kne;A[6]=.35+.3*r1}}
/* 옛 모형 기준의 관절 자리. P: 팔꿈치 손 | 아래팔 방향 접힘축 위팔 접힘축 | 무릎 발목 무릎앞방향 */
function hxhPt(s,po,al=.815){let P=hxhLP[s],A=hxhLA[s],sg=s?-1:1,ca=Math.cos(A[0]),sa=Math.sin(A[0]),o=A[2]*sg,co=Math.cos(o),so=Math.sin(o),ce=Math.cos(A[1]),se=Math.sin(A[1]),w=A[3]*sg,cw=Math.cos(w),sw=Math.sin(w),yw=s===0&&(po===15||po===9)?(po===15?.62:.70):0,cy=Math.cos(yw),sy=Math.sin(yw);
 let up=(k,x,y,z)=>{let Y=ca*y+sa*z,Z=-sa*y+ca*z,X=co*x-so*Y;Y=so*x+co*Y;P[k]=X*cy-Z*sy;P[k+1]=Y;P[k+2]=X*sy+Z*cy},fo=(k,x,y,z)=>{let Y=ce*y+se*z,Z=-se*y+ce*z,X=x*cw-Z*sw;Z=x*sw+Z*cw;up(k,X,Y,Z)};
 up(0,sg*.035,-.255,-.004);fo(3,sg*.007,al-1.13,.038);fo(6,0,-1,0);fo(9,-1,0,0);up(12,-1,0,0);P[3]+=P[0]+sg*.18;P[4]+=P[1]+1.385;P[5]+=P[2];P[0]+=sg*.18;P[1]+=1.385;
 let l=A[4],k=A[4]+A[5];P[15]=sg*.105;P[16]=.91-.42*Math.cos(l)+.015*Math.sin(l);P[17]=-.01+.42*Math.sin(l)+.015*Math.cos(l);P[18]=sg*.115;P[19]=P[16]-.405*Math.cos(k)-.035*Math.sin(k);P[20]=P[17]+.405*Math.sin(k)-.035*Math.cos(k);P[21]=sg*.12;P[22]=Math.sin(l);P[23]=Math.cos(l)}
/* ----- 두 뼈 맞추기: 뿌리 자리, 목표, 굽는 쪽 → 두 뼈의 전체 회전 ----- */
function hxhIk(L,ox,oy,oz,tx,ty,tz,px,py,pz,q1,i1,q2,i2){let dx=tx-ox,dy=ty-oy,dz=tz-oz,d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6,a=L.l1,b=L.l2,m=(a+b)*.9985,lo=Math.abs(a-b)+.12,r=d>m?m:d<lo?lo:d;dx/=d;dy/=d;dz/=d;let t=px*dx+py*dy+pz*dz;px-=dx*t;py-=dy*t;pz-=dz*t;let n=Math.sqrt(px*px+py*py+pz*pz);if(n<1e-5){px=-dy*dx;py=1-dy*dy;pz=-dy*dz;n=Math.sqrt(px*px+py*py+pz*pz)||1}px/=n;py/=n;pz/=n;let c=(a*a+r*r-b*b)/(2*a*r),s=Math.sqrt(Math.max(0,1-c*c)),ux=dx*c+px*s,uy=dy*c+py*s,uz=dz*c+pz*s,vx=dx*r-ux*a,vy=dy*r-uy*a,vz=dz*r-uz*a,hx=py*dz-pz*dy,hy=pz*dx-px*dz,hz=px*dy-py*dx;
 hxhFrm(hxhR,0,ux,uy,uz,hx,hy,hz);hxhMul(q1,i1,hxhR,0,L.qu,0);hxhFrm(hxhR,0,vx,vy,vz,hx,hy,hz);hxhMul(q2,i2,hxhR,0,L.qw,0);return d-m}
/* 손 방향: 손가락 쪽 d 와 손등 쪽 n */
function hxhHnd(o,i,G,s,dx,dy,dz,nx,ny,nz){hxhFrm(hxhR,0,dx,dy,dz,nx,ny,nz);hxhMul(o,i,hxhR,0,G.hand[s].q,0)}
/* 걷기 동작에서 s 발이 몸 바로 아래에 디뎌 있는 장 */
function hxhP0(G,A,s){let P=A.p0||=[-1,-1];if(P[s]<0){let b=9;P[s]=0;for(let i=0;i<A.n;i++){if(!A.c[s][i])continue;hxhSm(hxhU,A,i);let Q=hxhQ,X=hxhX;for(let k=0;k<4;k++)Q[k]=hxhU[k];X[0]=X[1]=X[2]=0;for(let j=14+s*4;j<18+s*4;j++)hxhBn(Q,X,G.D,j,hxhU,j);let d=Math.abs(X[(17+s*4)*3+2]-.09);if(d<b){b=d;P[s]=i}}}return P[s]}
/* 사람마다 다른 값 */
function hxhNew(st){let r=k=>hxhH(((st.seed||0)%997)*7.31+k*3.17+1.7),I={n:0,t:r(1)*40,r,px:0,pz:0,py:0,vx:0,vz:0,v:0,vy:0,ax:0,az:0,h:0,yr:0,fi:r(2),wi:1,am0:0,tr:0,key:"",pk:"",kt:0,q:new Float64Array(88),qp:new Float64Array(88),ox:new Float64Array(66),ov:new Float64Array(66),hp:new Float64Array(3),hq:new Float64Array(3),hx:new Float64Array(6),io:0,aw:0,pel:0,cu:new Float64Array(6),ly:0,lp:0,ty:0,tp:0,lt:0,ey:0,ep:0,et:0,bt:1+r(3)*4,bk:0,bl:0,mt:0,mo:0,ha:new Float64Array(4),hv:new Float64Array(3),
 ft:[0,1].map(()=>({x:0,z:0,y:0,ox:0,oz:0,oy:0,c:0,p:-1,sx:0,sz:0,sy:0,cw:1,dy:0,bt:0,q:new Float64Array(4),kx:0,ky:0,kz:0})),al:0,ar:0,ap:0,rd:null,gu:0,sw:0,da:0,cd:.94+.12*r(4),as:.75+.45*r(5),sl:(r(6)-.5),wk:r(7)};return I}
var hxhStr=(v,I)=>{let T=hxhTb,i=1;while(i<T.length-1&&v>T[i][0])i++;let a=T[i-1],b=T[i];return hxhL(a[1],b[1],hxhC((v-a[0])/(b[0]-a[0]),0,1.4))*(I.cd)},hxhTb=[[0,.5],[.5,.92],[1.06,1.36],[1.5,1.6],[2.12,1.94],[2.92,2.24],[4,2.62],[6.3,3.0],[9,3.7]],
hxhLm=[["wm",1.06],["wq",2.12],["jg",2.95],["rn",4.0],["sp",8.6]],hxhLf=[["wf",1.09],["wq",2.12],["jg",2.95],["rn",4.0],["sp",8.6]],hxhGun={9:1,15:1},hxhHold={1:3,5:3,6:1,9:3,10:3,13:3,15:3,16:2,17:3,18:3,19:3,21:3,25:3,26:3,27:1,12:3},hxhSeat={1:1,7:1,17:1,21:1,23:1,25:1,26:1};
/* 팔 방향을 가슴 기준 옛 각도로: 전체 회전 q 의 위팔·아래팔·손 */
function hxhArmD(G,s,Q,po){let P=hxhLP[s],a=G.arm[s].a,c=12,sg=s?-1:1,R=hxhR,o=16;let x=P[0]-sg*.18-sg*.02,y=P[1]-1.385,z=P[2];hxhRot(R,o,Q,c,x,y,z);hxhRot(R,o+3,Q,c,P[12],P[13],P[14]);hxhRot(R,o+6,Q,c,P[6],P[7],P[8]);hxhRot(R,o+9,Q,c,P[9],P[10],P[11]);
 hxhFrm(R,0,R[16],R[17],R[18],R[19],R[20],R[21]);hxhMul(Q,a*4,R,0,G.arm[s].qu,0);hxhFrm(R,0,R[22],R[23],R[24],R[25],R[26],R[27]);hxhMul(Q,a*4+4,R,0,G.arm[s].qw,0);Q[a*4+8]=Q[a*4+4];Q[a*4+9]=Q[a*4+5];Q[a*4+10]=Q[a*4+6];Q[a*4+11]=Q[a*4+7]}
/* 빗장뼈: 팔을 들면 어깨가 따라 올라간다 (가슴 기준 방향 d) */
function hxhCla(Q,s,dy,dz,b){let a=6+s*4,sg=s?-1:1,u=hxhC((dy+.25)*.36,0,.42),f=hxhC(dz*.22-.03,0,.2);hxhR[40]=0;hxhR[41]=0;hxhR[42]=0;hxhR[43]=1;hxhPre(hxhR,40,2,sg*(u-b));hxhPre(hxhR,40,1,-sg*f);hxhMul(Q,a*4,Q,12,hxhR,40)}
function hxhPose(st,c,dt){if(!hxhReady)return!1;let I=st.hx||=hxhNew(st),G=hxhG[st.g]||hxhG.m,M=st.M,po=Math.round(c.pose||0),k=c.k||1,am=c.am||0,ph=c.ph||0,cr=c.cr||0,wb=c.wb||0,qf=0,fs=c.fs||0,fe=st.g==="f",T=hxhT,Q=hxhQ,X=hxhX,mat=!!c.mat,C=hxhC,L=hxhL,S=hxhS,fat=C(st.fat||0,-1,1.8);dt=dt>0?Math.min(dt,.1):0;if(!(ph===ph))ph=0;
 if(po===9)cr=0;if(dt===0&&I.n&&I.key===po+(mat?"m":""))return!0;
 /* 진행도가 눌러 담긴 자세 */
 if(po===5||po>=9&&po<=11||po===13||po===15||po===16||po>=17&&po<=23){if(c.q!==void 0)qf=C(c.q,-2.9,4.9);else{qf=(ph%8+8)%8-3;ph=Math.floor(ph*.125)*.0245437}}
 I.t+=dt;let t=I.t,r=I.r,dn=po>=30,x=c.x||0,z=c.z||0,y=c.y||0,h=c.h||0,sh=Math.sin(h),ch=Math.cos(h);
 /* ----- 1. 실제로 움직인 빠르기 ----- */
 let first=!I.n,dx=x-I.px,dz=z-I.pz,dd=Math.hypot(dx,dz),jump=!first&&(dd>25*dt+.35||Math.abs(y-I.py)>3);if(first||jump||mat){I.vx=I.vz=0;let v0=mat?0:am*4.2;if(first||jump){I.vx=sh*v0;I.vz=ch*v0;I.v=v0;I.yr=0;I.vy=0}I.am0=mat&&am>.05?1:0;I.ax=I.az=0}else if(dt>0){let e=1-Math.exp(-dt*14),ox=I.vx,oz=I.vz;I.vx+=(dx/dt-I.vx)*e;I.vz+=(dz/dt-I.vz)*e;let e2=1-Math.exp(-dt*7);I.ax+=((I.vx-ox)/dt-I.ax)*e2;I.az+=((I.vz-oz)/dt-I.az)*e2;I.yr+=(C(hxhWr(h-I.h)/dt,-9,9)-I.yr)*(1-Math.exp(-dt*9));I.vy+=((y-I.py)/dt-I.vy)*(1-Math.exp(-dt*12));
  if(Math.hypot(I.vx,I.vz)<.12&&am>.28)I.tr+=dt;else I.tr=0;I.am0=I.tr>.35?1:0}
 I.px=x;I.pz=z;I.py=y;I.h=h;let vf=(I.vx*sh+I.vz*ch)/k,vl=(I.vx*ch-I.vz*sh)/k,sp=Math.hypot(vf,vl);if(I.am0){sp=am*4.2;vf=sp;vl=0}let af=(I.ax*sh+I.az*ch),al=(I.ax*ch-I.az*sh);
 I.v+=(sp-I.v)*(first||jump?1:1-Math.exp(-dt*12));let v=I.v,free=!mat&&!dn,swim=(c.lean||0)>.5&&po===0,loco=!hxhSeat[po]&&!dn&&!swim;
 /* 어느 쪽으로 가는가: 뒤로 걷기, 옆걸음 */
 let dir=sp>.12?Math.atan2(vl,vf):0,bk=0;if(Math.abs(dir)>1.85){bk=1;dir=hxhWr(dir+Math.PI)}dir=C(dir,-1.75,1.75)*S(.15,.5,sp);I.dr=(I.dr||0)+(dir-(I.dr||0))*(1-Math.exp(-dt*9));I.bk=(I.bk||0)+(bk-(I.bk||0))*(1-Math.exp(-dt*10));dir=I.dr;
 /* ----- 2. 바탕 동작: 서기 + 걷기·달리기 ----- */
 let cl=hxhA.c,wi=loco?1-S(.10,.42,v):1,str=1,sc=1,cn0=1,cn1=1,U=hxhU,hp=hxhHp;if(loco&&I.wi>.97&&wi<=.97&&wi<I.wi)I.ws=1;if(!first&&!jump&&loco)wi=C(wi,I.wi-dt*7,I.wi+dt*7);I.wi=wi;
 {let B=fe?cl.fi:cl.id,f=t*30*(.8+.3*r(8))+r(9)*B.n;hxhSm(T,B,f);hp[0]=hxhV[0];hp[1]=hxhV[1]+(fe?0:0);hp[2]=hxhV[2]}
 if(wi<1){let TB=fe?hxhLf:hxhLm,i=0;while(i<TB.length-2&&v>TB[i+1][1])i++;let a=TB[i],b=TB[i+1],w=C((v-a[1])/(b[1]-a[1]),0,1),na=a[0],nb=b[0];w=w*w*(3-2*w);if(i===0){if(I.wk<.3)na=fe?"wf2":"wm2";else if(I.wk>.9&&!c.me)na="ws";if(c.hurt)na="wn";if(c.old)na="wo"}
  let A=cl[na],D=cl[nb],W=hxhT0;str=hxhStr(v,I)*(1-.4*S(.7,2.8,Math.abs(I.yr)));/* 급하게 돌 때는 잰걸음 */if(I.ws){/* 막 걷기 시작: 한 발이 몸 아래에 있는 때부터 */I.ws=0;I.fi=hxhP0(G,A,I.sf=I.sf?0:1)/A.n}let sb=L(A.s,D.s,w);hxhSm(W,A,I.fi*A.n);let hx=hxhV[0],hy=hxhV[1],hz=hxhV[2],nr=A.g==="m"&&fe?.982:A.g==="f"&&!fe?1.018:1;hy*=nr;let ia=Math.floor(I.fi*A.n)%A.n,c0=A.c[0][ia]*(1-w),c1=A.c[1][ia]*(1-w);
  if(w>0){hxhSm(U,D,I.fi*D.n);hxhMix(W,U,w,0,22);hx=L(hx,hxhV[0],w);hy=L(hy,hxhV[1]*(fe?.982:1),w);hz=L(hz,hxhV[2],w);let j=Math.floor(I.fi*D.n)%D.n;c0+=D.c[0][j]*w;c1+=D.c[1][j]*w}
  if(I.bk>.01){let E=cl.wb;hxhSm(U,E,I.fi*E.n);hxhMix(W,U,I.bk,0,22);hx=L(hx,hxhV[0],I.bk);hy=L(hy,hxhV[1]*(fe?.982:1),I.bk);hz=L(hz,hxhV[2],I.bk);let j=Math.floor(I.fi*E.n)%E.n;c0=L(c0,E.c[0][j],I.bk);c1=L(c1,E.c[1][j],I.bk);sb=L(sb,E.s,I.bk)}
  sc=C(str/sb,.45,1.5);if(dt>0){/* 디딘 발이 뒤로 밀려 있으면 조금 서두른다 */let e=0,q=1/(Math.hypot(I.vx,I.vz)+.05);for(let s=0;s<2;s++){let f=I.ft[s];if(f.c)e=Math.max(e,-(f.ox*I.vx+f.oz*I.vz)*q)}I.fi=hxhFr(I.fi+v*dt/(sb*sc)*(1+C((e-.05)*7,0,.9)))}let u=1-wi;hxhMix(T,W,u,0,22);hp[0]=L(hp[0],hx,u);hp[1]=L(hp[1],hy,u);hp[2]=L(hp[2],hz,u);cn0=v<.13?1:c0>.5?1:0;cn1=v<.13?1:c1>.5?1:0;sc=L(1,sc,u)}
 hp[1]+=G.so;let ru=S(2.3,3.2,v)*(1-wi);/* 발은 여기까지의 골반을 따른다. 아래의 기울기·틀기는 윗몸 몫이다 */for(let i=0;i<4;i++)hxhBq[i]=T[i];hxhBq[4]=hp[0];hxhBq[5]=hp[1];hxhBq[6]=hp[2];
 /* ----- 3. 사람마다 다른 버릇, 숨, 기울기 ----- */
 let br=Math.sin(t*(1.35+v*.35)+r(10)*6),lean=c.lean||0,big=Math.abs(lean)>.5,lp=big?0:lean;if(!big&&free&&!c.me)lp+=C(af*.014,-.10,.12);let rl=(c.roll||0)+(c.me&&c.roll!==void 0?0:free?C(-I.yr*v*.010,-.16,.16):0);
 I.al+=((lp)-I.al)*(first?1:1-Math.exp(-dt*9));I.ar+=(rl-I.ar)*(first?1:1-Math.exp(-dt*8));lp=I.al;rl=I.ar;
 let sw=mat||big?0:1,cp=po===15||dn?0:cr,tw=I.yr*.03*sw;
 if(!dn){hxhPre(T,0,0,lp*.45);hxhPre(T,0,2,rl*.6);hp[2]+=lp*.42;hp[0]-=rl*.5;hxhPre(T,4,0,lp*.25+cp*.12+.012*br);hxhPre(T,8,0,lp*.2+cp*.12);hxhPre(T,12,0,cp*.14-.016*br+I.sl*.10);hxhPre(T,16,0,-cp*.16+I.sl*.05-lp*.2);hxhPre(T,20,0,-cp*.12-lp*.3);hxhPre(T,8,2,rl*.2);hxhPre(T,12,1,C(tw,-.16,.16));hxhPre(T,16,1,C(tw*1.6,-.3,.3));hxhPre(T,20,2,-rl*.5);
  if(fe&&wi<1&&ru<1){let a=Math.cos(I.fi*6.2832)*(1-wi)*(1-ru)*.045;hxhPre(T,0,2,a);hxhPre(T,4,2,-a*1.1)}
  for(let s=0;s<2;s++){let a=(6+s*4)*4,sg=s?-1:1;hxhPre(T,a,2,sg*(.012*br-.075))}}
 /* ----- 4. 자세별 ----- */
 let dy=0,seat=0,arms=0,key=po+(mat?"m":"")+(swim?"s":""),qa=0,gun=0,aimP=0,stn=0,lookP=0;
 if(key!==I.key){I.pk=I.key;I.kt=0}else I.kt+=dt;
 if(dn)hxhDown(st,c,I,G,po-30,ph,dt,first,jump);else{if(I.rd){if(I.rd.up>0)I.rd.up=0;I.rd=null}I.gu=0;
 dy=hxhAng(po,ph,am,qf,cr,wb,t,fs);let hy=po===1||po===26||po===21||seat;for(let s=0;s<2;s++)hxhPt(s,po,po===16?.775:.815);
 qa=C(qf,0,1);arms=hxhHold[po]||0;gun=hxhGun[po]?(c.gun||(po===15?2:1)):0;seat=hxhSeat[po]?1:0;
 /* 무기를 들고 걷는 동안(자세 0) 오른손을 옛 자리에 */
 if(po===0&&!swim&&(c.wp!==void 0?c.wp:c.me&&hxhWp()))arms=2;if(cr>0&&arms&2&&!mat&&po!==15&&(c.wp!==void 0?c.wp:c.me&&hxhWp())){/* 무기 그림은 숙인 것을 모른다: 숙이지 않은 손 자리를 쓴다 */let P=hxhLP[1],K=hxhKw;hxhAng(po,ph,am,qf,0,wb,t,fs);hxhPt(1,po,po===16?.775:.815);for(let i=0;i<15;i++)K[i]=P[i];hxhAng(po,ph,am,qf,cr,wb,t,fs);hxhPt(1,po);for(let i=0;i<15;i++)P[i]=K[i]}
 if(po===0&&swim){arms=0}
 if(seat){/* 앉기·타기·쪼그리기: 엉덩관절을 옛 자리에 */let pit=po===1?-.20:po===7||po===17?-.10:po===26?.42:po===23?.55:po===25?.50:0;hxhAx(T,0,1,0,0,pit);hxhPre(T,0,2,Math.sin(t*.21+r(11)*6)*.012);let e=po===26?.10:po===23?.24:po===25?.16:po===21?0:.06;hxhAx(T,4,1,0,0,e);hxhAx(T,8,1,0,0,e*.9+.012*br);hxhAx(T,12,1,0,0,e*.6-.012*br);hxhAx(T,16,1,0,0,po===26?-.28:po===23?.25:po===25?-.25:.02);hxhAx(T,20,1,0,0,po===26?-.42:po===23?.30:po===25?-.40:-pit*.6);
  hxhRot(hxhV,0,T,0,0,G.J[1]-G.th,G.J[2]-G.J[44]);hp[0]=0;hp[1]=.925-dy+hxhV[1];hp[2]=(po===23||po===25?-.12:-.012)+hxhV[2]}
 else if(po===20){let q=qa;hp[1]-=dy*.95;hp[2]-=.10*q;hxhPre(T,0,0,.42*q);hxhPre(T,4,0,.08*q);hxhPre(T,12,0,-.10*q);hxhPre(T,20,0,-.32*q)}
 else if(po===22){hp[1]-=dy}
 if(cp>0&&!seat){hp[1]-=(.42*(1-Math.cos(cp*.92))+.49*(1-Math.cos(cp*.78)))*.92;hp[2]-=.05*cp;hxhPre(T,0,0,cp*.16)}
 if(po===5||po===10||po===13){/* 싸움 자세: 옆으로 서서 무릎을 굽힌다 */let w=1-ru,q=po===5?(qf>1.5?C(qf-2,0,1):C(qf,0,1)):qa,L_=po===5&&qf<=1.5;stn=.15*wi;hp[1]-=.045*w;hp[1]+=Math.sin(t*5+r(12)*6)*.008*wi;let yw=po===10?L(.55,-.42,q):-.30+(q>0?(L_?-.35:.62)*q:0);hp[2]+=.05*q;hxhPre(T,0,1,yw*.32*w);hxhPre(T,0,0,.05*w);hxhPre(T,4,1,yw*.2);hxhPre(T,8,1,yw*.2);hxhPre(T,12,1,yw*.3);hxhPre(T,8,0,.08);hxhPre(T,12,0,.10+.06*q);hxhPre(T,16,1,-yw*.5);hxhPre(T,20,1,-yw*.5*w);hxhPre(T,20,0,.04)}
 else if(gun){let lw=po===15?S(-.38,-.10,qf):1,p=qf;aimP=p*lw;stn=(po===15?.15:.12)*wi;let yw=po===15?-.42:-.20;hp[1]-=.03*(1-ru);hxhPre(T,0,1,yw*.45*(wi*.5+.5));hxhPre(T,4,1,yw*.15);hxhPre(T,8,1,yw*.2);hxhPre(T,12,1,yw*.2);hxhPre(T,4,0,.03-p*.08);hxhPre(T,8,0,.06-p*.12);hxhPre(T,12,0,.08-p*.14);hp[2]+=.02;hxhPre(T,16,1,-yw*.45);hxhPre(T,20,1,-yw*.5);hxhPre(T,20,0,.10*lw-p*.35);hxhPre(T,20,2,(po===15?-.17:-.05)*lw)}
 else if(po===11){let q=qa;stn=0;hxhPre(T,0,0,-.18*q);hxhPre(T,0,1,-.3*q);hxhPre(T,4,0,-.10*q);hxhPre(T,8,0,.10);hxhPre(T,12,0,.16);hxhPre(T,12,1,.2*q);hp[2]-=.05*q;hp[1]-=.02}
 else if(po===16){let q=qa,b=1-q;hxhPre(T,0,1,L(-.35,.30,q)*.5);hxhPre(T,4,1,L(-.25,.25,q)*.6);hxhPre(T,8,1,L(-.25,.25,q)*.6);hxhPre(T,12,1,L(-.3,.3,q)*.6);hxhPre(T,8,0,L(-.12,.18,q));hxhPre(T,20,1,L(.5,-.4,q)*.6);stn=.18*wi;hp[2]+=L(-.05,.08,q)}
 else if(po===14){let b=t*4.4*(.95+.1*r(13)),s1=Math.sin(b*.5);hp[0]+=s1*.045;hp[1]-=.03+.022*Math.abs(Math.sin(b*.5+.6));hxhPre(T,0,2,-s1*.09);hxhPre(T,0,1,Math.sin(b*.25)*.22);hxhPre(T,4,2,s1*.08);hxhPre(T,8,1,-Math.sin(b*.5+.7)*.12);hxhPre(T,12,2,s1*.07);hxhPre(T,16,0,.05+.07*Math.sin(b));hxhPre(T,20,2,-s1*.08)}
 else if(po===8){hp[1]-=.02+.03*Math.abs(Math.sin(ph*1.5))}
 else if(po===24){hxhPre(T,12,0,-.05);hxhPre(T,20,0,.03)}
 else if(po===2&&wi>.5){hxhPre(T,12,0,-.05);hxhPre(T,20,0,.08)}
 /* 말하기·부르기·전화: 기록된 윗몸 */
 if(po===3||po===4){let A=po===3?(r(14)<.45&&fe?cl.tf:cl.tk):cl.wv,f=A.y?t*30*(.85+.2*r(15))+r(16)*A.n:hxhPing(t*30*.9+r(16)*A.n,A.n);hxhSm(U,A,f,0,14);if(po===4)hxhMr(U);let w=S(0,.2,I.kt+.1);w=1;hxhMix(T,U,w*.55,1,6);if(po===4)hxhMix(T,U,w,6,10);else hxhMix(T,U,w*.78,6,14)}
 let umb=0;if(po===6){umb=c.umb!==void 0?c.umb:hxhUmb();if(!umb&&I.wk<.38&&!c.me){/* 귀에 대고 통화 */let A=cl.ph;hxhSm(U,A,t*30*.9+r(16)*A.n,0,14);hxhMix(T,U,.5,1,6);hxhMix(T,U,1,6,10);arms=0}else if(!umb)lookP=-.34}}
 /* 윗몸 전체 회전 */
 if(!dn){for(let i=0;i<14;i++){if(i===0){Q[0]=T[0];Q[1]=T[1];Q[2]=T[2];Q[3]=T[3]}else hxhMul(Q,i*4,Q,hxhPar[i]*4,T,i*4)}
 let D=po===2||po===8||po===11||po===14||po===20||po===22||po===23||po===24||po===7||swim?3:0;if(po===14)D=3;
 let Tk=arms|D;if(po===6&&arms)Tk=1;if(po===27)Tk=1;I.fr=po===3?0:3&~Tk&~(po===4||po===6?1:0);
 for(let s=0;s<2;s++)if(Tk>>s&1){let P=hxhLP[s],sg=s?-1:1,A=hxhLA[s];if(swim){/* 헤엄: 팔을 번갈아 크게 돌린다 */let a=ph*.62+(s?Math.PI:0),u=Math.cos(a);A[0]=Math.PI*.5+a%6.2832;A[1]=.25+.75*C(-Math.sin(a),0,1);A[2]=.12;A[3]=0;A[6]=.12;hxhPt(s,0)}
  if(po===7){/* 앉아서 손은 허벅지 위에 */A[0]=.52+.05*I.sl;A[1]=.62+.1*r(17+s);A[2]=.06;A[3]=.25;hxhPt(s,0)}if(po===2){A[2]=-.30;A[1]=.75+.2*r(17+s);A[0]=2.35;hxhPt(s,0)}
  hxhCla(Q,s,(P[1]-1.385)/.255,P[2]/.255,.02);hxhArmD(G,s,Q,po);hxhMcj(T,(6+s*4)*4,Q,12,Q,(6+s*4)*4);for(let b=7+s*4;b<10+s*4;b++)hxhMcj(T,b*4,Q,b*4-4,Q,b*4)}
 /* 늘어뜨린 팔: 몸에 가깝게, 살짝 굽혀서 */
 for(let s=0;s<2;s++)if(!(Tk>>s&1)&&po!==3&&!(po===4&&!s)){let a=(7+s*4)*4,sg=s?-1:1,W=1-ru*.5,ad=-hxhArm0(st)*W+fat*.055+wb*(.95+.28*Math.sin(t*9+sg*1.7));if(ad){/* 부모(빗장뼈) 틀에서 벌림 조절 */hxhPre(T,a,2,sg*ad)}hxhPre(T,a,0,.05+.10*I.wi*(1-cp));{/* 엄지가 앞을 보게 손목을 조금 돌린다 */let e=G.arm[s].w;hxhAx(hxhR,60,e[0],e[1],e[2],-sg*.5);hxhMul(T,a+8,hxhR,60,T,a+8)}if(cp+wb>.01){let e=G.arm[s],b=cp*.45+wb*.3;hxhFlx(T,a+4,e,b);hxhPre(T,a,0,-cp*.28)}}
 /* 앉은 다리 */
 if(seat){for(let s=0;s<2;s++){let P=hxhLP[s],e=G.leg[s],a=e.a,sg=s?-1:1,j=a*3;hxhRot(hxhV,0,T,0,G.D[j],G.D[j+1],G.D[j+2]);let ax=P[18],ay=P[19]-dy,az=P[20]+.035,pt=0,px=sg*.16,py=P[22],pz=P[23]+.35;ay+=G.fy-.085;
   if(po===7||po===17){ay=G.fy+G.so;az+=.02+.05*(r(18+s)-.5);ax=sg*(fe?.075:.115);px=sg*(fe?.02:.16)}else if(po===1){pt=-.35;ax=sg*.125;az-=.02;ay+=.01;s||(pt=-.2)}else if(po===26){ax=sg*.155;pt=.10;px=sg*.12;ay+=.02}else if(po===25||po===23){ay=G.fy+G.so+(s?.075:.0);az=s?-.16:.10;ax=sg*.13;pt=s?.62:.12;px=sg*.32;pz=1}else if(po===21){ax=sg*.2;px=sg*.3;pt=0}
   hxhIk(e,hp[0]+hxhV[0],hp[1]+hxhV[1],hp[2]+hxhV[2],ax,ay,az,px,py,pz,Q,a*4,Q,a*4+4);hxhAx(Q,a*4+8,1,0,0,pt+(po===21?0:0));hxhPre(Q,a*4+8,1,sg*(fe&&po===7?.04:.16));hxhMcj(T,a*4,Q,0,Q,a*4);hxhMcj(T,a*4+4,Q,a*4,Q,a*4+4);hxhMcj(T,a*4+8,Q,a*4+4,Q,a*4+8);hxhAx(T,a*4+12,1,0,0,pt>.3?-pt*.9:0)}}
 if(swim)for(let s=0;s<2;s++){let e=G.leg[s],a=e.a*4,f=Math.sin(ph*1.7+(s?Math.PI:0));hxhAx(T,a,1,0,0,-.05-f*.24);hxhAx(T,a+4,1,0,0,.22+.16*f);hxhAx(T,a+8,1,0,0,.75);hxhAx(T,a+12,1,0,0,.1)}
 if(swim){hxhPre(T,20,0,-.55);hxhPre(T,16,0,-.3)}
 if(po===11){let P=hxhLP[0],e=G.leg[0],a=e.a;hxhRot(hxhV,0,T,0,G.D[a*3],G.D[a*3+1],G.D[a*3+2]);hxhIk(e,hp[0]+hxhV[0],hp[1]+hxhV[1],hp[2]+hxhV[2],.06,P[19],P[20]+.06*qa,.1,P[22],P[23]+.3,Q,a*4,Q,a*4+4);hxhAx(Q,a*4+8,1,0,0,L(.3,-1.35,qa));hxhKk[0]=L(.10,.05,qa);hxhKk[1]=P[19];hxhKk[2]=P[20]+.06*qa;for(let i=0;i<4;i++)hxhKk[3+i]=Q[a*4+8+i];hxhMcj(T,a*4,Q,0,Q,a*4);hxhMcj(T,a*4+4,Q,a*4,Q,a*4+4);hxhMcj(T,a*4+8,Q,a*4+4,Q,a*4+8)}}
 /* ----- 5. 자세가 바뀌면 남은 차이를 부드럽게 없앤다 ----- */
 let snap=first||jump||(I.key!==""&&I.key.includes("m")!==mat);if(key!==I.key){if(!snap){hxhIn(I,T,hp,dt||.016);I.io=1.1;I.ia=dt||.016}else I.ia=0;I.key=key;I.ip=seat||hxhSeat[parseInt(I.pk)]?10:po===5||po===10||po===11||po===13||po===16?21:po===27?9:dn?16:15}
 if(snap)I.io=0;if(I.io>0){I.io-=dt;hxhOut(I,T,hp,dt,loco,dn?0:arms)}
 if(loco!==I.lc){I.lc=loco;I.fc=loco&&!snap&&!!I.jp}
 I.n=1;hxhFin(st,c,I,G,T,hp,dt,{dt,po,k,am,seat,dn,mat,swim,loco,wi,ru,v,sc,cn0,cn1,dir,first:first||jump,arms:dn?0:arms,gun,qf,qa,dy,stn,lookP,aimP,cr:cp,wb,big,lean,lp,sh,ch,x,z,h,ph,fe,fat,cu:hxhLA});return!0}
var hxhBq=new Float64Array(8),hxhT0=new Float64Array(88),hxhPing=(f,n)=>{f=(f%(2*n-2)+2*n-2)%(2*n-2);return f<n?f:2*n-2-f},hxhArm0=st=>st.g==="f"?-.05:.02;
/* 이 판에서 비가 오는지, 주인공이 무기를 들었는지 (게임 밖 시험에서는 항상 아님) */
function hxhUmb(){try{return g.rain>.14&&!g.inside&&!g.track}catch(e){return!1}}
function hxhWp(){try{return ri()!=="fist"&&!S.hide&&!S.swim}catch(e){return!1}}
function hxhGt(){try{return ee[ri()].two?2:1}catch(e){return 0}}
function hxhGn(){try{return ee[ri()].gun}catch(e){return!1}}
function hxhGw(){try{return hwxGN(ri())}catch(e){return""}}
/* 총 모형에서 오른손이 쥘 손잡이와 왼손이 받칠 총열 덮개 자리를 잰다: [손잡이 위아래, 앞뒤, 덮개 위아래, 앞뒤] (총 기준 m) */
var hxhGc={};function hxhGm(nm){let c=hxhGc[nm];if(c)return c;c=[-.055,-.014,-.052,.25];try{let G=Ws(nm);if(!G)return c;let P=G.attributes.position,I=G.index.array,lo=new Float32Array(90).fill(9),z0=-.45,sz=0,sn=0;
  for(let i=0;i<I.length;i++){let a=I[i],e=I[i%3===2?i-2:i+1],za=P.getZ(a),zb=P.getZ(e),ya=P.getY(a),yb=P.getY(e);let n=Math.max(1,Math.ceil(Math.abs(za-zb)/.01));for(let k=0;k<=n;k++){let t=k/n,j=Math.round((za+(zb-za)*t-z0)*100),y=ya+(yb-ya)*t;if(j>=0&&j<90&&y<lo[j])lo[j]=y}
   {for(let k=0;k<6;k++){let t=k/6,y=ya+(yb-ya)*t,z=za+(zb-za)*t;if(y<-.03&&y>-.085&&z>-.14&&z<.035){sz+=z;sn++}}}}
  let U=z=>lo[Math.round((z-z0)*100)];if(sn>12&&U(sz/sn)<-.055){c[0]=-.052;c[1]=sz/sn+.007}else{let y=U(-.08);if(y<8){c[0]=hxhC(y+.008,-.05,.004);c[1]=-.07}}
  let bs=9,bz=0;for(let z=.13;z<.44;z+=.01){let y=U(z),y2=Math.min(U(z-.03)??9,U(z+.03)??9);if(y>8||y<-.045||y2<-.06||y2>8)continue;let q=Math.abs(z-.25)+(y>.06?(y-.06)*4:0);if(q<bs){bs=q;bz=z}}if(bs<9){c[3]=bz;c[2]=hxhC(U(bz),-.045,.05)-.010}else c[2]=-.03;
  }catch(e){}return hxhGc[nm]=c}
/* 좌우 바꾸기 (뼈 0~13) */
function hxhMr(q){for(let i=0;i<14;i++){let j=hxhMir[i];if(j<i)continue;let a=i*4,b=j*4,x=q[a],y=q[a+1],z=q[a+2],w=q[a+3];q[a]=q[b];q[a+1]=-q[b+1];q[a+2]=-q[b+2];q[a+3]=q[b+3];if(j!==i){q[b]=x;q[b+1]=-y;q[b+2]=-z;q[b+3]=w}}}
/* 팔꿈치를 더 굽힌다: 기준 자세의 접힘축 */
function hxhFlx(T,i,e,r){let u=e.u,w=e.w,x=u[1]*w[2]-u[2]*w[1],y=u[2]*w[0]-u[0]*w[2],z=u[0]*w[1]-u[1]*w[0],n=1/Math.hypot(x,y,z);hxhAx(hxhR,60,x*n,y*n,z*n,r);hxhMul(T,i,T,i,hxhR,60)}
function hxhIn1(I,T,i,dt){let a=i*4,b=i*3;for(let k=0;k<2;k++){let q=k?I.qp:I.q,x=-T[a],y=-T[a+1],z=-T[a+2],w=T[a+3],X_=q[a],Y=q[a+1],Z=q[a+2],W=q[a+3],rx=W*x+X_*w+Y*z-Z*y,ry=W*y-X_*z+Y*w+Z*x,rz=W*z+X_*y-Y*x+Z*w,rw=W*w-X_*x-Y*y-Z*z;if(rw<0){rx=-rx;ry=-ry;rz=-rz;rw=-rw}let s=Math.sqrt(rx*rx+ry*ry+rz*rz),f=s<1e-6?2:2*Math.atan2(s,rw)/s;rx*=f;ry*=f;rz*=f;if(k){I.ov[b]=hxhC((I.ox[b]-rx)/dt,-7,7);I.ov[b+1]=hxhC((I.ox[b+1]-ry)/dt,-7,7);I.ov[b+2]=hxhC((I.ox[b+2]-rz)/dt,-7,7)}else{I.ox[b]=rx;I.ox[b+1]=ry;I.ox[b+2]=rz}}}
function hxhIn(I,T,hp,dt){for(let i=0;i<22;i++)hxhIn1(I,T,i,dt);
 for(let k=0;k<3;k++){I.hx[k]=I.hp[k]-hp[k];I.hx[k+3]=hxhC((I.hp[k]-I.hq[k])/dt,-2,2)}}
function hxhOut(I,T,hp,dt,nl,am_){let y=I.ip||15,e=Math.exp(-y*dt),R=hxhR,ox=I.ox,ov=I.ov;for(let i=0;i<(nl?14:22);i++){if(am_&&i>5&&i<14&&am_>>(i>9?1:0)&1)continue;let b=i*3,n=0;for(let k=b;k<b+3;k++){let j=ov[k]+ox[k]*y;ox[k]=(ox[k]+j*dt)*e;ov[k]=(ov[k]-j*y*dt)*e;n+=Math.abs(ox[k])}if(n>1e-4){hxhExp(R,60,ox[b],ox[b+1],ox[b+2]);hxhMul(T,i*4,R,60,T,i*4)}}for(let k=0;k<3;k++){let j=I.hx[k+3]+I.hx[k]*y;I.hx[k]=(I.hx[k]+j*dt)*e;I.hx[k+3]=(I.hx[k+3]-j*y*dt)*e;hp[k]+=I.hx[k]}}
/* ----- 6~9. 뼈 이어 붙이기, 발, 손, 눈길, 머리카락, 행렬 ----- */
function hxhBn(Q,X,D,i,T,k){let p=hxhPar[i];hxhMul(Q,i*4,Q,p*4,T,k*4);let j=i*3;hxhRot(X,j,Q,p*4,D[j],D[j+1],D[j+2]);p*=3;X[j]+=X[p];X[j+1]+=X[p+1];X[j+2]+=X[p+2]}
/* 발이 보는 쪽을 기준으로 앞뒤로 숙인다 */
function hxhPl(Q,i,r){hxhRot(hxhPv,0,Q,i,0,0,1);let x=hxhPv[0],z=hxhPv[2],n=Math.hypot(x,z);if(n<.05){hxhPre(Q,i,0,r);return}hxhAx(hxhPq,0,z/n,0,-x/n,r);hxhMul(Q,i,hxhPq,0,Q,i)}
var hxhPv=new Float64Array(3),hxhPq=new Float64Array(4);
function hxhFin(st,c,I,G,T,hp,dt,o){let Q=hxhQ,X=hxhX,D=G.D,C=hxhC,L=hxhL,S=hxhS,R=hxhR,V=hxhV,k=o.k,r=I.r,t=I.t,sl=c.sl,sx=0,sz=0;if(sl&&!o.mat&&!o.big){sx=sl[0]*o.ch-sl[1]*o.sh;sz=sl[0]*o.sh+sl[1]*o.ch}
 hxhFt=hxhFa=0;/* 옆걸음·뒷걸음: 골반을 가는 쪽으로 돌리고 허리로 되돌린다 */
 if(o.loco&&Math.abs(o.dir)>.01){let a=C(o.dir*.8,-.85,.85)*(1-o.wi);hxhFa=a;hxhFt=o.dir*(1-o.wi)-a;hxhPre(T,0,1,a);hxhPre(hxhBq,0,1,a);let b=-a;hxhPre(T,4,1,b*.3);hxhPre(T,8,1,b*.35);hxhPre(T,12,1,b*.3)}
 Q[0]=T[0];Q[1]=T[1];Q[2]=T[2];Q[3]=T[3];X[0]=hp[0];X[1]=hp[1];X[2]=hp[2];let hq0=Q[0],hq1=Q[1],hq2=Q[2],hq3=Q[3];if(o.loco){let B=hxhBq;for(let i=0;i<4;i++)Q[i]=B[i];X[0]=B[4];X[1]=B[5];X[2]=B[6]}for(let i=14;i<22;i++)hxhBn(Q,X,D,i,T,i);if(o.loco){Q[0]=hq0;Q[1]=hq1;Q[2]=hq2;Q[3]=hq3;X[0]=hp[0];X[1]=hp[1];X[2]=hp[2];for(let s=0;s<2;s++){let j=(14+s*4)*3,n=6+s*3;hxhRot(V,0,Q,0,D[j],D[j+1],D[j+2]);{/* 무릎이 다리 줄에서 벗어난 쪽만 남긴다 */let kx=X[j+3]-X[j],ky=X[j+4]-X[j+1],kz=X[j+5]-X[j+2],ux=X[j+6]-X[j],uy=X[j+7]-X[j+1],uz=X[j+8]-X[j+2],w=(kx*ux+ky*uy+kz*uz)/(ux*ux+uy*uy+uz*uz);hxhKn[s*3]=kx-ux*w;hxhKn[s*3+1]=ky-uy*w;hxhKn[s*3+2]=kz-uz*w}for(let i=0;i<3;i++)X[j+i]=X[i]+V[i]}}
 /* 발 */
 if(o.loco){let need=0,gd=[0,0],F=I.ft,an=!o.mat&&!I.am0,e10=Math.exp(-dt*9),tl=hxhFT;for(let s=0;s<2;s++){let f=F[s],a=14+s*4,b=(a+2)*3,w=(a+3)*3,sg=s?-1:1,cn=s?o.cn1:o.cn0;if(o.po===11&&s===0&&o.wi>.4)cn=0;
   let ax=X[b],ay=X[b+1],az=X[b+2],bx=X[w],by=X[w+1],bz=X[w+2],sa=Math.sin(hxhFa),ca=Math.cos(hxhFa),dz=((bx-hxhBq[4])*sa+(bz-hxhBq[6])*ca)*(o.sc-1);if(o.po===22){let q=sg*.20*o.qa;ax+=q;bx+=q}if(o.cr>0||o.gun||o.po===5||o.po===10||o.po===13||o.po===16){let q=sg*(.03+.03*o.wi);if(o.stn&&s)hxhPre(Q,(a+2)*4,1,-.45*o.wi);ax+=q;bx+=q}
   ax+=dz*sa;bx+=dz*sa;az+=dz*ca;bz+=dz*ca;if(hxhFt){/* 발이 지나는 길만 돌리고 발 방향은 둔다 */let e=Math.cos(hxhFt),n=Math.sin(hxhFt),X_=bx*e+bz*n,Z_=bz*e-bx*n;ax+=X_-bx;az+=Z_-bz;bx=X_;bz=Z_}if(o.stn){let q=sg*o.stn;az+=q;bz+=q}
   if(o.po===20){/* 앉았다 일어서기: 두 발을 나란히 벌린다 */let u=S(0,.25,o.qa),q=sg*.18-bx,j=-.02-bz;ax+=q*u;bx+=q*u;az+=j*u;bz+=j*u;hxhPre(Q,(a+2)*4,1,sg*.22*u)}
   if(o.po===11&&s===0&&o.wi>.4){let K=hxhKk;ax=K[0];ay=K[1];az=K[2];for(let i=0;i<4;i++)Q[(a+2)*4+i]=K[3+i];hxhRot(V,0,K,3,D[w],D[w+1],D[w+2]);bx=ax+V[0];by=ay+V[1];bz=az+V[2]}
   /* 바닥에 닿은 정도: 뒤꿈치와 앞꿈치 중 낮은 쪽 */
   hxhRot(V,0,Q,(a+2)*4,0,-.045,-.045);let lw=Math.min(by-G.ty,ay+V[1]-(G.fy-.045))-G.so;if(o.po===11&&s===0&&o.wi>.4)lw=0;f.cw+=((cn?1:0)-f.cw)*(o.first?1:1-Math.exp(-dt*26));let up=-lw*(lw<0?1:f.cw);if(!cn&&o.v>.2){/* 옮기는 발은 바닥을 끌지 않는다 */let q=(1-f.cw)*.022*S(.2,.7,o.v);if(lw+up<q)up=q-lw}if(o.po===22)up=0;ay+=up;by+=up;
   if(an){let wx=o.x+(bx*o.ch+bz*o.sh)*k,wz=o.z+(-bx*o.sh+bz*o.ch)*k;hxhRot(V,0,Q,(a+2)*4,0,0,1);let fy=Math.atan2(V[0],V[2])+o.h;
    if(o.first){f.ox=f.oz=f.oy=0;f.c=0;f.p=-1;f.dy=f.bt=0}else if(I.fc){/* 앉거나 누워 있다가: 지금 발이 있는 자리에서 시작 */let j=(17+s*4)*3,J=I.jp,qx=o.x+(J[j]*o.ch+J[j+2]*o.sh)*k,qz=o.z+(-J[j]*o.sh+J[j+2]*o.ch)*k;f.ox=qx-wx;f.oz=qz-wz;f.oy=0;f.c=0;f.p=-1;f.dy=C(J[j+1]-G.ty-G.so,0,.5);f.bt=1;{let a=(14+s*4)*3,m=(J[a+1]+J[a+7])/2;f.kx=J[a+3]-(J[a]+J[a+6])/2;f.ky=J[a+4]-m;f.kz=J[a+5]-(J[a+2]+J[a+8])/2}for(let i=0;i<4;i++)f.q[i]=I.fq[s*4+i];if(cn){f.p=1e-3;f.sx=f.ox;f.sz=f.oz;f.sy=0;if(s)f.p=-1}}
    if(f.p>=0){/* 제자리에서 발을 옮겨 딛는다 */f.p+=dt/.30;let u=S(0,1,f.p);f.ox=f.sx*(1-u);f.oz=f.sz*(1-u);f.oy=f.sy*(1-u);let li=Math.sin(Math.PI*C(f.p,0,1))*.055*C((Math.hypot(f.sx,f.sz)+Math.abs(f.sy)*.2)*7,.15,1);ay+=li;by+=li;if(f.p>=1){f.p=-1;f.c=0}else if(o.v>.5)f.p=-1}
    else if(cn){if(!f.c){f.c=1;f.x=wx+f.ox;f.z=wz+f.oz;f.y=fy+f.oy}f.ox=f.x-wx;f.oz=f.z-wz;f.oy=hxhWr(f.y-fy);let d=Math.hypot(f.ox,f.oz),lim=o.wi>.7?.09:.16;
     if(o.v<.13&&F[1-s].p<0&&(d>lim||Math.abs(f.oy)>.5)){f.p=0;f.sx=f.ox;f.sz=f.oz;f.sy=f.oy}else if(d>.30){let q=.30/d;f.ox*=q;f.oz*=q;f.x=wx+f.ox;f.z=wz+f.oz}if(Math.abs(f.oy)>1){f.oy=C(f.oy,-1,1);f.y=fy+f.oy}}
    else{f.c=0;f.ox*=e10;f.oz*=e10;f.oy*=e10}
    let mx=(f.ox*o.ch-f.oz*o.sh)/k,mz=(f.ox*o.sh+f.oz*o.ch)/k;/* 앞꿈치를 축으로 발 돌리기 */hxhPre(Q,(a+2)*4,1,f.oy);let rx=ax-bx,rz=az-bz,cy=Math.cos(f.oy),sy=Math.sin(f.oy);bx+=mx;bz+=mz;ax=bx+rx*cy+rz*sy;az=bz-rx*sy+rz*cy;if(f.dy>.001){f.dy*=Math.exp(-dt*9);ay+=f.dy;by+=f.dy}if(f.bt>0){f.bt-=dt*3.4;if(f.bt>0){let u=f.bt*f.bt*(3-2*f.bt);hxhSl(Q,(a+2)*4,Q,(a+2)*4,f.q,0,u);hxhRot(V,0,Q,(a+2)*4,-D[w],-D[w+1],-D[w+2]);ax=bx+V[0];ay=by+V[1];az=bz+V[2]}}}
   else{f.c=0;f.ox=f.oz=f.oy=0}
   if(sx||sz){/* 비탈 */let g0=sx*bx+sz*bz,w_=.65+.35*f.cw;hxhPre(Q,(a+2)*4,0,-Math.atan(sz)*w_);hxhPre(Q,(a+2)*4,2,Math.atan(sx)*w_);hxhRot(V,0,Q,(a+2)*4,-D[w],-D[w+1],-D[w+2]);ax=bx+V[0];az=bz+V[2];ay=by+V[1]+g0;by+=g0;let u=(Math.abs(sx)+Math.abs(sz))*.09*(1-f.cw);ay+=u;by+=u}
   tl[s*6]=ax;tl[s*6+1]=ay;tl[s*6+2]=az;tl[s*6+3]=bx;tl[s*6+4]=by;tl[s*6+5]=bz;
   let hx=X[a*3],hy=X[a*3+1],hz=X[a*3+2],m=(G.leg[s].l1+G.leg[s].l2)*(o.wi>.6?.996:.9985),q=(ax-hx)**2+(az-hz)**2,lim=o.ru>.5?.05:.20;need=Math.max(need,Math.min(lim,(hy-ay-Math.sqrt(Math.max(.01,m*m-q)))*(cn?1:.3)))}
  I.fc=!1;I.pel=need>I.pel?L(I.pel,need,o.first?1:1-Math.exp(-dt*30)):L(I.pel,need,1-Math.exp(-dt*7));let pd=I.pel;X[1]-=pd;for(let s=0;s<2;s++){let a=14+s*4,j=a*3,e=G.leg[s],f=F[s],ax=tl[s*6],ay=tl[s*6+1],az=tl[s*6+2],ks_=o.first?1:1-Math.exp(-dt*22),kx=f.kx+=(hxhKn[s*3]-f.kx)*ks_,ky=f.ky+=(hxhKn[s*3+1]-f.ky)*ks_,kz=f.kz+=(hxhKn[s*3+2]-f.kz)*ks_;X[j+1]-=pd;let hx=X[j],hy=X[j+1],hz=X[j+2],m=(e.l1+e.l2)*.9985,d=Math.hypot(ax-hx,ay-hy,az-hz)-m;
    /* 뒤에 남은 발이 모자라면 앞꿈치를 두고 뒤꿈치를 든다 */
    if(d>0){let bx=tl[s*6+3],by=tl[s*6+4],bz=tl[s*6+5];for(let n=0;n<3&&d>.001;n++){hxhPl(Q,(a+2)*4,C(d*4.5,.02,.5));hxhRot(V,0,Q,(a+2)*4,-D[j+9],-D[j+10],-D[j+11]);ax=bx+V[0];ay=by+V[1];az=bz+V[2];d=Math.hypot(ax-hx,ay-hy,az-hz)-m}}
    /* 무릎은 동작이 굽던 쪽으로, 거의 펴졌으면 발끝 쪽으로 */
    hxhRot(V,0,Q,(a+2)*4,0,0,1);{/* 무릎이 옆으로 벌어지지 않게 발끝 쪽에서 크게 벗어나지 않는다 */let n=Math.hypot(V[0],V[2]);if(n>.25){let x=V[0]/n,z=V[2]/n,f=kx*x+kz*z,l=kx*z-kz*x,m;f=Math.max(f,0)+.03;m=f*(.42-.24*o.wi);l=C(l,-m,m);kx=x*f+z*l;kz=z*f-x*l}else{kx+=V[0]*.05;kz+=V[2]*.05}}hxhIk(e,hx,hy,hz,ax,ay,az,kx,ky+Math.max(0,V[1]*.05),kz,Q,a*4,Q,a*4+4);
    hxhRot(X,j+3,Q,a*4,D[j+3],D[j+4],D[j+5]);X[j+3]+=X[j];X[j+4]+=X[j+1];X[j+5]+=X[j+2];hxhRot(X,j+6,Q,a*4+4,D[j+6],D[j+7],D[j+8]);X[j+6]+=X[j+3];X[j+7]+=X[j+4];X[j+8]+=X[j+5];hxhMul(Q,(a+3)*4,Q,(a+2)*4,T,(a+3)*4);
    hxhRot(X,j+9,Q,(a+2)*4,D[j+9],D[j+10],D[j+11]);X[j+9]+=X[j+6];X[j+10]+=X[j+7];X[j+11]+=X[j+8];
    /* 발가락은 바닥에 붙어 꺾인다 */
    hxhRot(V,0,Q,(a+3)*4,0,0,1);let gy=sx*X[j+9]+sz*X[j+11],lo=X[j+10]-G.ty-G.so-gy;if(V[1]<-.02&&lo<.03){hxhPl(Q,(a+3)*4,Math.asin(C(V[1],-1,0)))}
    /* 되돌려 적어 두기 */hxhMcj(T,a*4,Q,0,Q,a*4);hxhMcj(T,a*4+4,Q,a*4,Q,a*4+4);hxhMcj(T,a*4+8,Q,a*4+4,Q,a*4+8)}}
 else{for(let s=0;s<2;s++){I.ft[s].c=0;I.ft[s].p=-1;I.ft[s].ox=I.ft[s].oz=I.ft[s].oy=0;I.ft[s].cw=1}I.pel*=Math.exp(-dt*8)}
 /* 눈길: 목과 머리가 나눠 돌고 눈이 먼저 간다 */
 hxhLook(st,c,I,o,dt);let lw=o.dn?0:o.gun||o.po===5||o.po===10||o.po===13?.25:o.big?0:1;hxhPre(T,16,1,I.ly*.35*lw);hxhPre(T,20,1,I.ly*.55*lw);hxhPre(T,16,0,-I.lp*.35*lw);hxhPre(T,20,0,-I.lp*.6*lw);
 for(let i=1;i<14;i++)hxhBn(Q,X,D,i,T,i);
 /* 늘어뜨린 손이 허벅지나 옷자락을 뚫지 않게 팔을 조금 벌린다 */
 if(!o.dn&&!o.seat&&o.loco&&I.fr)for(let s=0;s<2;s++){let a=7+s*4,j=a*3,h=j+6,sg=s?-1:1,A=I.ab||=[0,0],w=0;if(I.fr>>s&1){hxhRot(V,0,Q,0,1,0,0);let l=((X[h]-X[0])*V[0]+(X[h+1]-X[1])*V[1]+(X[h+2]-X[2])*V[2])*sg,q=S(X[1]+.12,X[1]-.02,X[h+1])*(1-.5*o.ru);w=C(((o.fe?.218:.234)+(st.wd||0)+Math.max(0,o.fat)*.05-l)/.5,0,.42)*q}A[s]+=(w-A[s])*(o.first?1:1-Math.exp(-dt*12));if(A[s]>.002){hxhAx(R,56,0,0,1,sg*A[s]);hxhMul(Q,a*4,R,56,Q,a*4);hxhMcj(T,a*4,Q,a*4-4,Q,a*4);for(let i=a+1;i<a+3;i++)hxhBn(Q,X,D,i,T,i)}}
 /* 쉬는 손: 손목이 앞으로 꺾이지 않게 손가락은 아래로, 손등은 바깥 앞쪽으로 */
 if(!o.dn&&!o.seat&&I.fr){let w=.88*o.wi+(1-o.wi)*(.75-.35*o.ru);for(let s=0;s<2;s++)if(I.fr>>s&1){let h=(9+s*4)*4,e=G.arm[s].w,f=h-4;hxhRot(V,0,Q,f,e[0],e[1],e[2]);hxhHnd(R,56,G,s,V[0]*.72,V[1]*.72-.30,V[2]*.72-.02,s?-1:1,0,.42);hxhSl(Q,h,Q,h,R,56,w);hxhMcj(T,h,Q,f,Q,h)}}
 /* 손 */
 if(o.arms){for(let n=0;n<2;n++){let s=1-n;if(!(o.arms>>s&1))continue;hxhArmK(st,c,I,G,s,o);let a=6+s*4,ox=I.ox,ov=I.ov;for(let i=a;i<a+4;i++)hxhMcj(T,i*4,Q,hxhPar[i]*4,Q,i*4);
   /* 자세가 바뀐 직후: 마지막 팔 모양과의 차이를 줄여 가며 다시 잇는다 */
   if(I.ia)for(let i=a;i<a+4;i++)hxhIn1(I,T,i,I.ia);if(I.io>0&&!o.first){let y=I.ip||15,e=Math.exp(-y*dt);for(let i=a;i<a+4;i++){let b=i*3;for(let k=b;k<b+3;k++){let j=ov[k]+ox[k]*y;ox[k]=(ox[k]+j*dt)*e;ov[k]=(ov[k]-j*y*dt)*e}hxhExp(R,60,ox[b],ox[b+1],ox[b+2]);hxhMul(T,i*4,R,60,T,i*4);hxhBn(Q,X,D,i,T,i)}}}}I.ia=0;
 /* 기억 */
 I.qp.set(I.q);{let J=I.jp||=new Float64Array(66),q=I.jq||=new Float64Array(4);for(let i=0;i<66;i++)J[i]=X[i];for(let i=0;i<4;i++)q[i]=Q[20+i];q=I.fq||=new Float64Array(8);for(let i=0;i<4;i++){q[i]=Q[64+i];q[4+i]=Q[80+i]}}I.q.set(T);I.hq.set(I.hp);I.hp[0]=X[0];I.hp[1]=X[1]+I.pel;I.hp[2]=X[2];
 /* 손가락: 검지 나머지 엄지 */
 for(let s=0;s<2;s++){let b=22+s*6,cu=o.arms||o.dn||o.seat||o.po===2||o.po===14||o.po===11||o.po===20||o.po===24?o.cu[s][6]:o.ru>.5?.7:.30;if(o.po===3||o.po===12)cu=.10+.12*Math.sin(t*1.7+s*2+r(20)*6);if(o.po===4&&!s)cu=.08;if(o.po===7)cu=.22;if(o.po===6&&!s)cu=.8;if(o.arms>>s&1&&o.po===0)cu=1;let g1=o.gun&&s?.45:cu,j=s*3,e=1-Math.exp(-dt*14);if(o.first)e=1;I.cu[j]+=(g1-I.cu[j])*e;I.cu[j+1]+=(cu-I.cu[j+1])*e;I.cu[j+2]+=((cu>.7?.9:I.fr>>s&1&&!o.dn?.62:cu*.8)-I.cu[j+2])*e;
  let fx=G.fin[s],h=(9+s*4)*4;for(let f=0;f<3;f++){let a=fx[f],u=I.cu[j+f]+(f<2?.03*r(21+f+s*2):0),B=b+f*2,g=f===2?u*.42:u*1.32+.10,g2=f===2?u*.75:u*1.55+.16;for(let n=0;n<2;n++){let i=B+n,p=hxhPar[i];hxhAx(R,60,a[0],a[1],a[2],n?g2:g);hxhMul(Q,i*4,Q,p*4,R,60);let q=i*3;hxhRot(X,q,Q,p*4,D[q],D[q+1],D[q+2]);X[q]+=X[p*3];X[q+1]+=X[p*3+1];X[q+2]+=X[p*3+2]}}
  /* 비틀림 뼈: 아래팔은 손의 돌림을, 위팔은 어깨의 돌림을 나눠 갖는다 */
  let e2=G.arm[s],a=e2.a,j2=(34+s)*4;hxhTw(R,56,T,(a+2)*4,e2.w,.55);hxhMul(Q,j2,Q,a*4+4,R,56);X[(34+s)*3]=X[a*3+3];X[(34+s)*3+1]=X[a*3+4];X[(34+s)*3+2]=X[a*3+5];j2+=8;hxhTw(R,56,T,a*4,e2.u,-.6);hxhMul(Q,j2,Q,a*4,R,56);X[(36+s)*3]=X[a*3];X[(36+s)*3+1]=X[a*3+1];X[(36+s)*3+2]=X[a*3+2]}
 /* 머리카락 */
 {let hv=I.hv,ha=I.ha,px=X[15],py=X[16],pz=X[17];/* 긴 머리는 등에 얹혀 있으므로 고개만 숙이면 등 쪽 방향을 따라 남는다 */hxhMcj(R,56,Q,20,Q,12);hxhRot(V,0,R,56,0,-1,0);let tx=C(-V[2]*.95,-1.1,.6),tz=C(V[0]*.75,-.45,.45);tx+=C(I.v*.03,0,.18);if(dt>0&&!o.first){let ex=(px-hv[0])/dt,ez=(pz-hv[2])/dt,ey=(py-hv[1])/dt;tz-=C(ex*.35+I.yr*.05,-.35,.35);tx+=C(ez*.25+ey*.2,-.3,.3);for(let n=0;n<2;n++){let g=n?tz:tx;ha[n+2]+=((g-ha[n])*120-ha[n+2]*9)*dt;ha[n]=C(ha[n]+ha[n+2]*dt,-1.1,.7)}}else if(o.first){ha[0]=tx;ha[1]=tz}hv[0]=px;hv[1]=py;hv[2]=pz;hxhExp(R,60,ha[0],0,ha[1]);hxhMul(Q,152,Q,20,R,60);hxhRot(X,114,Q,20,D[114],D[115],D[116]);X[114]+=px;X[115]+=py;X[116]+=pz}
 /* 몸 전체를 눕히는 기울기 (헤엄, 벤치): 발밑을 축으로 */
 if(o.big){hxhAx(R,60,1,0,0,o.lean);for(let i=0;i<39;i++){hxhMul(Q,i*4,R,60,Q,i*4);hxhRot(X,i*3,R,60,X[i*3],X[i*3+1],X[i*3+2])}}
 /* 행렬: 세계 회전 * 기준 자세 되돌리기 */
 let M=st.M,J=G.J;for(let i=0;i<39;i++){let a=i*4,x=Q[a],y=Q[a+1],z=Q[a+2],w=Q[a+3],xx=x*x*2,yy=y*y*2,zz=z*z*2,xy=x*y*2,xz=x*z*2,yz=y*z*2,wx=w*x*2,wy=w*y*2,wz=w*z*2,m0=1-yy-zz,m1=xy-wz,m2=xz+wy,m4=xy+wz,m5=1-xx-zz,m6=yz-wx,m8=xz-wy,m9=yz+wx,m10=1-xx-yy,b=i*3,u=J[b],v=J[b+1],n=J[b+2],j=i*12;M[j]=m0;M[j+1]=m1;M[j+2]=m2;M[j+3]=X[b]-m0*u-m1*v-m2*n;M[j+4]=m4;M[j+5]=m5;M[j+6]=m6;M[j+7]=X[b+1]-m4*u-m5*v-m6*n;M[j+8]=m8;M[j+9]=m9;M[j+10]=m10;M[j+11]=X[b+2]-m8*u-m9*v-m10*n}
 let H=st.hd||=[new Float32Array(3),new Float32Array(3)];for(let s=0;s<2;s++){let b=9+s*4,p=G.hand[s].pc;hxhRot(V,0,Q,b*4,p[0],p[1],p[2]);H[s][0]=X[b*3]+V[0];H[s][1]=X[b*3+1]+V[1];H[s][2]=X[b*3+2]+V[2]}
 hxhFace(st,c,I,o,dt);if(hxhDbg)hxhDbg(st,I,Q,X,o)}
var hxhKw=new Float64Array(15),hxhFt=0,hxhFa=0,hxhKk=new Float64Array(8),hxhKn=new Float64Array(6),hxhFT=new Float64Array(12),hxhDbg=null;
/* 돌림만 떼어 k 배 */
function hxhTw(o,i,q,j,a,k){let p=q[j]*a[0]+q[j+1]*a[1]+q[j+2]*a[2],w=q[j+3];if(w<0){p=-p;w=-w}let r=2*Math.atan2(p,w)*k;r=r>1.6?1.6:r<-1.6?-1.6:r;hxhAx(o,i,a[0],a[1],a[2],r)}
function hxhHand(st,side){let s=side===1||side==="R"||side==="r"?1:0;return st.hd?st.hd[s]:null}
/* 손을 옛 손 자리로: 총은 손잡이와 앞손잡이를 쥔다 */
function hxhArmK(st,c,I,G,s,o){let Q=hxhQ,X=hxhX,D=G.D,V=hxhV,P=hxhLP[s],R=hxhR,po=o.po,sg=s?-1:1,e=G.arm[s],a=e.a,C=hxhC,H=G.hand[s],tx=P[3],ty=P[4]-(po===17||po===25?o.dy:0),tz=P[5],dx=P[6],dy=P[7],dz=P[8],hx=P[9],hy=P[10],hz=P[11],nx,ny,nz;
 /* 손등 = 아래팔 × 접힘축 쪽에서 */
 let sd=s?1:-1;nx=(dy*hz-dz*hy);ny=(dz*hx-dx*hz);nz=(dx*hy-dy*hx);/* (아래팔×접힘축)=앞쪽: 손등은 바깥 */{let bx=dy*nz-dz*ny,by=dz*nx-dx*nz,bz=dx*ny-dy*nx;let m=bx*sg>=0||Math.abs(bx)<.2?1:-1;nx=hx*-sg;ny=hy*-sg;nz=hz*-sg}
 if(o.gun||po===0&&s&&c.me&&hxhGn()){let r=hxhLP[1],A=hxhLA[1],g_=hxhGm(c.me?hxhGw():po===15?"w_rifle":"w_gun"),l=po===15?1.56+o.qf:A[0]+A[1],bs=Math.sin(l),bc=-Math.cos(l),fy=bc,fz=bs,uy=bs,uz=-bc,gx=r[3],gy=r[4],gz=r[5],two=o.gun===2||o.gun==="r";if(s){tx=gx-.004;ty=gy+uy*g_[0]+fy*g_[1];tz=gz+uz*g_[0]+fz*g_[1];dx=.12;dy=fy*.95-uy*.26;dz=fz*.95-uz*.26;nx=-1;ny=.05*uy;nz=.05*uz}
  else if(two){let u=o.wb||0;tx=gx+.014;let f=hxhL(g_[3],.06,u),d=hxhL(g_[2],-.17,u);ty=gy+uy*d+fy*f;tz=gz+uz*d+fz*f;dx=-.62;dy=fy*.75+uy*.1;dz=fz*.75+uz*.1;nx=.25;ny=-uy;nz=-uz}
  else{tx=gx+.024;ty=gy+uy*-.066+fy*.006;tz=gz+uz*-.066+fz*.006;dx=-.50;dy=fy*.85-uy*.12;dz=fz*.85-uz*.12;nx=.80;ny=-uy*.35+fy*.35;nz=-uz*.35+fz*.35}}
 else if(po===5){/* 맨주먹은 끝까지 뻗는다 */if(!(c.wp!==void 0?c.wp:c.me&&hxhWp())){let q=s?C(o.qf-2,0,1)*(o.qf>1.5?1:0):o.qf<1.5?C(o.qf,0,1):0;tz+=.10*q;tx-=sg*.10*q}}
 else if(po===6){tx=.17;ty=1.335;tz=.33;dx=-.12;dy=.45;dz=.9;nx=.9;ny=-.3;nz=.1;if(hxhUmbN(c)){tx=.2;ty=1.32;tz=.33;dx=-.1;dy=.2;dz=1;nx=1;ny=0;nz=0}}
 else if(po===1){/* 운전대 */dx=-sg*.25;dy=.35;dz=.9;nx=sg*.55;ny=.75;nz=-.25}
 else if(po===26){dx=-sg*.1;dy=-.35;dz=.93;nx=sg*.15;ny=.9;nz=.35}
 else if(po===27){dx=-sg*.1;dy=1;dz=.25;nx=sg*.75;ny=0;nz=.65}
 else if(po===12){let b=.5+.5*Math.sin(I.t*7+(c.fs||0)*5);tx=sg*(.018+.10*(1-b));ty=1.235;tz=.34;dx=-sg*.12;dy=.62;dz=.78;nx=sg;ny=.1;nz=0}
 else if(po===10&&s===0){/* 왼손은 자루 아래를 함께 잡는다 */let r=hxhLP[1],q=o.qa;tx=hxhL(r[3]+.10,P[3]*.4+.02,q);ty=hxhL(r[4]-.06,P[4]+.02,q);tz=hxhL(r[5]+.06,P[5]+.05,q)}
 else if(po===21||po===19){}
 else if(po===17&&s===0){tx=.12;ty=o.dy?1.0-.36+.03:1;tz=.40;dx=-.35;dy=-.1;dz=.9;nx=.1;ny=1;nz=.1}
 /* 손목 자리 = 손바닥 가운데 - 손 회전*거리 */
 hxhHnd(R,48,G,s,dx,dy,dz,nx,ny,nz);hxhRot(V,0,R,48,H.pc[0],H.pc[1],H.pc[2]);let wx=tx-V[0],wy=ty-V[1],wz=tz-V[2];
 /* 닿지 않으면 어깨를 내민다 */
 let cb=6+s*4,cj=cb*3,ox=X[a*3],oy=X[a*3+1],oz=X[a*3+2],d=Math.hypot(wx-ox,wy-oy,wz-oz),m=(e.l1+e.l2)*.992;{let cx=X[cj],cy=X[cj+1],cz=X[cj+2],ux=ox-cx,uy=oy-cy,uz=oz-cz,ov=C((d-m*.93)*1.6,0,.42)+C((wy-oy)*.45,0,.3)*.7,l=Math.hypot(ux,uy,uz),gx=wx-cx,gy=wy-cy,gz=wz-cz,n=Math.hypot(gx,gy,gz)||1;if(ov>.002){gx/=n;gy/=n;gz/=n;let vx=ux/l+gx*ov,vy=uy/l+gy*ov,vz=uz/l+gz*ov;n=Math.hypot(vx,vy,vz);vx/=n;vy/=n;vz/=n;/* 짧은 회전 */let px=ux/l,py=uy/l,pz=uz/l,ax=py*vz-pz*vy,ay=pz*vx-px*vz,az=px*vy-py*vx,dw=1+px*vx+py*vy+pz*vz;n=1/Math.hypot(ax,ay,az,dw);R[52]=ax*n;R[53]=ay*n;R[54]=az*n;R[55]=dw*n;hxhMul(Q,cb*4,R,52,Q,cb*4);hxhRot(X,a*3,Q,cb*4,D[a*3],D[a*3+1],D[a*3+2]);X[a*3]+=cx;X[a*3+1]+=cy;X[a*3+2]+=cz;ox=X[a*3];oy=X[a*3+1];oz=X[a*3+2]}}
 /* 팔꿈치 방향: 옛 팔꿈치 쪽 + 아래·바깥 */
 let ex=P[0]-ox,ey=P[1]-(po===17||po===25?o.dy:0)-oy,ez=P[2]-oz,mx=(ox+wx)/2-ox,my=(oy+wy)/2-oy,mz=(oz+wz)/2-oz;ex=(ex-mx)*1.2+sg*(o.gun?s?.10:.02:.05);ey=ey-my-(o.gun?.16:.10);ez=ez-mz-.02;if(po===27){ex=sg*.3;ey=-.1;ez=.2}
 {/* 팔꿈치가 갑자기 뒤집히지 않게 */let E=I.el||=new Float64Array(6),j=s*3,n=1/(Math.hypot(ex,ey,ez)||1),u=o.first||I.ia?1:1-Math.exp(-o.dt*16);ex=E[j]+=(ex*n-E[j])*u;ey=E[j+1]+=(ey*n-E[j+1])*u;ez=E[j+2]+=(ez*n-E[j+2])*u}
 hxhIk(e,ox,oy,oz,wx,wy,wz,ex,ey,ez,Q,a*4,Q,a*4+4);for(let k=0;k<4;k++)Q[a*4+8+k]=R[48+k];
 for(let i=a+1;i<a+3;i++){let j=i*3;hxhRot(X,j,Q,(i-1)*4,D[j],D[j+1],D[j+2]);X[j]+=X[j-3];X[j+1]+=X[j-2];X[j+2]+=X[j-1]}}
var hxhUmbN=c=>c.umb!==void 0?c.umb:hxhUmb();
/* ----- 눈길과 표정 ----- */
function hxhLook(st,c,I,o,dt){let C=hxhC,r=I.r,rn=()=>{I.sd=((I.sd||(st.seed||1)*7919+13)*16807)%2147483647;return(I.sd&65535)/65535},ty=0,tp=o.lookP||0,tg=c.lk;if(!tg&&!c.me&&!o.mat&&!o.dn&&I.gz>0){try{tg=S.p&&Math.hypot(S.p.x-c.x,S.p.z-c.z)<6?hxhLk(S.p):null}catch(e){tg=null}}
 if(tg){let dx=tg[0]-c.x,dz=tg[2]-c.z,d=Math.hypot(dx,dz)||1,a=hxhWr(Math.atan2(dx,dz)-o.h);if(Math.abs(a)<1.9){I.ty=C(a,-1.15,1.15);I.tp=C(Math.atan2(tg[1]-(c.y||0)-1.6*o.k,d),-.6,.6);I.lt=.3}}
 I.lt-=dt;I.gz=(I.gz||0)-dt;if(I.gz<-6-14*r(30)){I.gz=rn()<.5?1.2+rn()*1.6:0}
 if(I.lt<=0){let mv=o.v>.4;I.lt=(mv?1.4:1.8)+rn()*3.6;let a=rn();I.ty=(rn()*2-1)*(a<.55?.22:mv?.55:.85);I.tp=(rn()-.55)*.24}
 let kk=o.lookP?.25:1;ty=I.ty*kk;tp+=I.tp*kk;if(o.po===3){ty*=.35}ty+=C(I.yr*.10,-.4,.4);let e=1-Math.exp(-dt*(4.2+2*r(31)));if(o.first)e=1;I.ly+=(ty-I.ly)*e;I.lp+=(tp-I.lp)*e;
 /* 눈은 머리보다 먼저 */let q=1-Math.exp(-dt*28);I.et-=dt;if(I.et<=0){I.et=.35+rn()*1.6;I.ex=(rn()-.5)*.13;I.ez=(rn()-.5)*.07}I.ey+=(C((ty-I.ly*.9)*1.0+(I.ex||0),-.5,.5)-I.ey)*q;I.ep+=(C((tp-I.lp*.95)+(I.ez||0),-.32,.32)-I.ep)*q;let l=st.look||=[0,0];l[0]=I.ey;l[1]=I.ep;
 /* 눈 깜박임 */I.bt-=dt;if(I.bt<=0){I.bl=.16;I.bt=rn()<.14?.26:1.6+rn()*4.2}if(Math.abs(ty-I.ly)>.5&&I.bl<=0&&I.bt>.6&&rn()<dt*4){I.bl=.16}if(I.bl>0)I.bl-=dt}
var hxhLkA=[0,0,0],hxhLk=p=>{hxhLkA[0]=p.x;hxhLkA[1]=p.y+1.6;hxhLkA[2]=p.z;return hxhLkA};
function hxhFace(st,c,I,o,dt){let E=st.ex;if(!E)return;let C=hxhC,S=hxhS,t=I.t,r=I.r,b=I.bl>0?S(0,.055,.16-I.bl)*S(0,.09,I.bl):0,po=o.po,op=0,sm=.06+.12*r(32),fr=0,bu=0,bd=0,pk=0,ag=0;
 if(o.dn){let T=o.ph;fr=.55;op=.35*(1-S(1.5,4,T))+.12;bd=.5;b=Math.max(b,T>5.5?.92:T>.6?.45*S(.6,1.4,T):.2);if(I.gu){b=.25;op=.2}sm=0}
 else if(po===2||po===23){bu=.75;op=.28+.06*Math.sin(t*9);fr=.35;sm=0;if(po===23)b=Math.max(b,.5)}
 else if(po===5||po===10||po===13||po===11||po===16){ag=.75;bd=.55;op=.12+.4*C(o.qa,0,1);sm=0}
 else if(o.gun){bd=.35;ag=.25;b=Math.max(b,.12);sm=0}else if(po===24){ag=.35;bd=.3;sm=0}else if(po===14||po===12||po===8){sm=.7;op=.18;bu=.2}else if(po===20||po===21||po===19){fr=.3;bd=.4;op=.15*C(o.qf,0,1);sm=0}
 else if(o.ru>.4||o.swim){op=.20+.10*Math.sin(t*7);bd=.15;sm=.02}
 if(c.mood){if(c.mood>0)sm=Math.max(sm,c.mood);else fr=Math.max(fr,-c.mood)}
 /* 말: 음절마다 입을 다르게 */
 if(po===3||c.tk){let w=t*(5.6+1.2*r(33)),i=Math.floor(w),f=w-i,a=hxhH(i*1.37+r(34)*90),g=hxhH(i*.137+3)<.10?0:1,v=Math.sin(Math.PI*f)*g*(.22+.62*a);op=v;pk=hxhH(i*2.11+5)>.62?v*.75:0;sm=.16*(1-pk);bu=.32*S(.55,.95,hxhH(Math.floor(w/7)+r(35)*50))}
 let e=1-Math.exp(-dt*(po===3||c.tk?26:9));if(o.first)e=1;E[0]=b;E[1]+=(op-E[1])*e;E[2]+=(sm-E[2])*e;E[3]+=(fr-E[3])*e;E[4]+=(bu-E[4])*e;E[5]+=(bd-E[5])*e;E[6]+=(pk-E[6])*e;E[7]+=(ag-E[7])*e}
/* ----- 쓰러짐: 점 15개를 막대로 이은 가벼운 인형. 옛 공식이 끄는 힘을 주어 마지막 방향이 같다 ----- */
/* 점: 0 골반 1 가슴 2 머리 3 4 어깨 5 6 팔꿈치 7 8 손목 9 10 엉덩관절 11 12 무릎 13 14 발목 (홀수가 왼쪽) */
var hxhRr=[.10,.115,.085,.075,.075,.045,.045,.035,.035,.095,.095,.055,.055,.05,.05],hxhMs=[.35,.3,.6,.7,.7,1,1,1.3,1.3,.5,.5,.8,.8,1.1,1.1],hxhB15=[0,3,5,7,11,8,12,9,13,14,18,15,19,16,20],hxhGp=new Float64Array(45);
function hxhRdN(G){let J=G.J,j=b=>[J[b*3],J[b*3+1],J[b*3+2]],P=hxhB15.map(j);P[2]=[0,1.665,.055];P[0]=[0,J[43]+.03,J[2]];P[1]=[0,J[10]-.02,J[11]];let E=[],a=(i,k,s=1,m=0)=>E.push([i,k,Math.hypot(P[i][0]-P[k][0],P[i][1]-P[k][1],P[i][2]-P[k][2])*s,m]);
 for(let[i,k]of[[0,1],[0,9],[0,10],[9,10],[1,3],[1,4],[3,4],[1,2],[2,3],[2,4],[0,3],[0,4],[1,9],[1,10],[3,9],[4,10],[3,10],[4,9],[3,5],[4,6],[5,7],[6,8],[9,11],[10,12],[11,13],[12,14]])a(i,k);
 /* 너무 접히지 않게 (최소 거리만) */a(3,7,.45,1);a(4,8,.45,1);a(9,13,.42,1);a(10,14,.42,1);for(let[i,k,d]of[[11,12,.12],[13,14,.10],[7,0,.17],[8,0,.17],[7,1,.17],[8,1,.17],[7,2,.13],[8,2,.13],[5,1,.2],[6,1,.2],[11,1,.28],[12,1,.28],[2,0,.52]])E.push([i,k,d,1]);
 return{E,x:new Float64Array(45),p:new Float64Array(45),t:0,ok:!0,slp:0,up:0,T0:0,rx:0,rz:0,pT:0,ov:0}}
/* 옛 공식의 점 자리 */
function hxhGuide(G,v,T,fs){hxhFall(v,T,fs);let F=hxhF,g=hxhGp,cf=Math.cos(F[0]),sf=Math.sin(F[0]),cr=Math.cos(F[1]),sr=Math.sin(F[1]),cy=Math.cos(F[2]),sy=Math.sin(F[2]),J=G.J,pt=(i,x,y,z)=>{y-=F[3];let X=cy*x+sy*z,Z=-sy*x+cy*z,Y=y-F[6];X-=F[5];/* 앞뒤 */let Y1=cf*Y-sf*Z,Z1=sf*Y+cf*Z,X1=cr*X-sr*Y1,Y2=sr*X+cr*Y1;g[i*3]=X1+F[5];g[i*3+1]=Math.max(Y2+F[6]+F[4],hxhRr[i]);g[i*3+2]=Z1};
 for(let s=0;s<2;s++)hxhPt(s,30);pt(0,0,.965,-.01);pt(1,0,1.29,-.01);pt(2,0,1.66,.05);for(let s=0;s<2;s++){let P=hxhLP[s],sg=s?-1:1;pt(3+s,sg*.185,1.40,.01);pt(5+s,P[0],P[1],P[2]);pt(7+s,P[3]-P[6]*.05,P[4]-P[7]*.05,P[5]-P[8]*.05);pt(9+s,sg*.104,.925,-.01);pt(11+s,P[15],P[16],P[17]);pt(13+s,P[18],P[19],P[20])}}
function hxhDown(st,c,I,G,v,T,dt,first,jump){let R=I.rd,fs=c.fs||0,g=hxhGp,V=hxhV;v=hxhC(v,0,4);if(!R||jump||R.k!==v){R=I.rd=hxhRdN(G);R.k=v;R.T0=T;R.pT=T;hxhGuide(G,v,T,fs);let x=R.x,p=R.p;if(!first&&!jump&&T<.5){/* 지금 몸에서 시작 */for(let i=0;i<15;i++){let b=hxhB15[i];x[i*3]=I.jp?I.jp[b*3]:g[i*3];x[i*3+1]=I.jp?I.jp[b*3+1]:g[i*3+1];x[i*3+2]=I.jp?I.jp[b*3+2]:g[i*3+2]}if(I.jp){x[0]=(x[27]+x[30])/2;x[1]=(x[28]+x[31])/2+.03;x[2]=(x[29]+x[32])/2;let q=I.jq;hxhRot(V,0,q,0,0,.05,.01);x[6]+=V[0];x[7]+=V[1];x[8]+=V[2]}
   /* 맞은 쪽으로 밀린다 */let r1=hxhH(fs*17.3+3.1)-.5,iz=[-1.7,1.5,.2,.35,-.8][v],ix=v===2?(hxhH(fs*41.9)>.5?-1.5:1.5):r1*.6;for(let i=0;i<15;i++){let w=(x[i*3+1]/1.5);p[i*3]=x[i*3]-ix*w/60;p[i*3+1]=x[i*3+1]-(-.1)/60;p[i*3+2]=x[i*3+2]-iz*w/60}}
  else{x.set(g);p.set(g)}}
 if(R.pT-T>Math.max(.0005,dt*.2)&&T<1.6){if(!R.up){R.up=1e-3;R.upT=Math.max(T,.15);hxhKeep(R,G)}}R.pT=T;
 if(R.up){/* 일어나기: 남은 시간만큼 기록된 동작을 넘긴다 */let u=hxhC(1-T/R.upT,0,1);R.up=Math.max(1e-3,u);I.gu=1;hxhRise(st,I,G,R,v,u);return}
 I.gu=0;hxhGuide(G,v,T,fs);
 let sx=0,sz=0,sl=c.sl;if(sl){let ch=Math.cos(c.h),sh=Math.sin(c.h);sx=sl[0]*ch-sl[1]*sh;sz=sl[0]*sh+sl[1]*ch}
 if(R.ok&&dt>0&&R.slp<1){let N=Math.min(4,Math.max(1,Math.round(dt*60))),e=1/60,x=R.x,p=R.p,E=R.E;/* 몸이 놓인 자리가 갑자기 멈추면 쏠린다 */let ch=Math.cos(c.h),sh=Math.sin(c.h),ax=hxhC(-(I.ax*ch-I.az*sh)*.35,-6,6),az=hxhC(-(I.ax*sh+I.az*ch)*.35,-6,6),kh=v===3?.95+.7*hxhH(fs*41.9):v===2?.45:v===1?.25:0,/* 무릎 꿇고 버티는 동안은 몸을 받쳐 준다 */ke=T<kh,gk=(ke?.13:T<.35?.10:T<1.2?.055:T<2.2?.030:.006);
  for(let n=0;n<N;n++){for(let i=0;i<15;i++){let j=i*3,gy=sx*x[j]+sz*x[j+2]+hxhRr[i],on=x[j+1]<gy+.012,fr=(on?.80:.988)*(T>1.8?.86:1),vx=(x[j]-p[j])*fr,vy=(x[j+1]-p[j+1])*(on?.9:.99),vz=(x[j+2]-p[j+2])*fr,m=Math.sqrt(vx*vx+vy*vy+vz*vz);if(vy>0)vy*=.55;/* 바닥에 부딪쳐 튀어 오르지 않게 */if(m>.16){m=.16/m;vx*=m;vy*=m;vz*=m}p[j]=x[j];p[j+1]=x[j+1];p[j+2]=x[j+2];let k=gk*(i<5||i>8?1:.5);x[j]+=vx+ax*e*e+(g[j]-x[j])*k;x[j+1]+=vy-9.2*e*e*(T<.5?.55:1)+(g[j+1]+sx*g[j]+sz*g[j+2]-x[j+1])*k*(ke||T<1?1:.35);x[j+2]+=vz+az*e*e+(g[j+2]-x[j+2])*k}
   for(let it=0;it<5;it++){for(let q=0;q<E.length;q++){let a=E[q],i=a[0]*3,j=a[1]*3,dx=x[j]-x[i],dy=x[j+1]-x[i+1],dz=x[j+2]-x[i+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6;if(a[3]&&d>=a[2])continue;let mi=hxhMs[a[0]],mj=hxhMs[a[1]],f=(d-a[2])/d/(mi+mj);dx*=f;dy*=f;dz*=f;x[i]+=dx*mi;x[i+1]+=dy*mi;x[i+2]+=dz*mi;x[j]-=dx*mj;x[j+1]-=dy*mj;x[j+2]-=dz*mj}
    hxhLim(x);for(let i=0;i<15;i++){let j=i*3,gy=sx*x[j]+sz*x[j+2]+hxhRr[i];if(x[j+1]<gy)x[j+1]=gy}}}
  /* 튀거나 셈이 깨지면 옛 공식으로 */let er=0,mv=0;for(let i=0;i<45;i++){let d=Math.abs(x[i]-g[i]);if(!(d<9))er=9;er=Math.max(er,d);mv+=Math.abs(x[i]-p[i])}if(er>1.5)R.ok=!1;R.slp=T>3.6?1:T>2.2&&mv<.05?R.slp+dt:0;R.t+=dt}
 let src=R.ok?R.x:g;if(!R.ok){R.ov=Math.min(1,R.ov+dt*4);for(let i=0;i<45;i++){let a=R.x[i];if(!(Math.abs(a)<9))a=g[i];R.x[i]=a+(g[i]-a)*R.ov}src=R.x}hxhBon(G,src,sx,sz,hxhT,hxhHp);if(R.t>.02&&dt>0)for(let i=64;i<81;i+=16)/* 발목이 휙 뒤집히지 않게 */hxhSl(hxhT,i,I.q,i,hxhT,i,1-Math.exp(-dt*26))}
/* 무릎은 골반 앞쪽으로만, 팔꿈치는 등 뒤로 넘어가지 않게 */
function hxhLim(x){let ax=x[27]-x[30],ay=x[28]-x[31],az=x[29]-x[32],ux=x[3]-x[0],uy=x[4]-x[1],uz=x[5]-x[2],fx=ay*uz-az*uy,fy=az*ux-ax*uz,fz=ax*uy-ay*ux,n=1/(Math.sqrt(fx*fx+fy*fy+fz*fz)||1);fx*=n;fy*=n;fz*=n;for(let s=0;s<2;s++){for(let L=0;L<2;L++){let r=(L?3:9)+s,m=(L?5:11)+s,e=(L?7:13)+s;r*=3;m*=3;e*=3;let dx=x[e]-x[r],dy=x[e+1]-x[r+1],dz=x[e+2]-x[r+2],d=dx*dx+dy*dy+dz*dz||1e-6,t=((x[m]-x[r])*dx+(x[m+1]-x[r+1])*dy+(x[m+2]-x[r+2])*dz)/d,b=(x[m]-x[r]-dx*t)*fx+(x[m+1]-x[r+1]-dy*t)*fy+(x[m+2]-x[r+2]-dz*t)*fz;if(L)b=-b;let lo=L?-.07:.012;if(b<lo){let k=(lo-b)*(L?-1:1);x[m]+=fx*k*.6;x[m+1]+=fy*k*.6;x[m+2]+=fz*k*.6;x[e]-=fx*k*.4;x[e+1]-=fy*k*.4;x[e+2]-=fz*k*.4}}}}
/* 점 → 뼈 회전 (지역) */
function hxhBon(G,x,sx,sz,T,hp){let Q=hxhQ,R=hxhR,V=hxhV,J=G.J,b=(i,k)=>x[i*3+k];
 let hx=b(9,0)-b(10,0),hy=b(9,1)-b(10,1),hz=b(9,2)-b(10,2),ux=b(1,0)-b(0,0),uy=b(1,1)-b(0,1),uz=b(1,2)-b(0,2);hxhFrm(Q,0,hx,hy,hz,ux,uy,uz);/* 기준: 옆 (1,0,0), 위 (0,1,0) → 회전 그대로 */
 let mx=(b(9,0)+b(10,0))/2,my=(b(9,1)+b(10,1))/2,mz=(b(9,2)+b(10,2))/2;hxhRot(V,0,Q,0,0,J[1]-J[43],J[2]-J[44]);hp[0]=mx+V[0];hp[1]=my+V[1];hp[2]=mz+V[2];
 let sx_=b(3,0)-b(4,0),sy=b(3,1)-b(4,1),sz_=b(3,2)-b(4,2),nx=(b(3,0)+b(4,0))/2,ny=(b(3,1)+b(4,1))/2,nz=(b(3,2)+b(4,2))/2;hxhFrm(R,8,sx_,sy,sz_,nx-b(0,0),ny-b(0,1),nz-b(0,2));hxhSl(Q,4,Q,0,R,8,.3);hxhSl(Q,8,Q,0,R,8,.65);for(let k=0;k<4;k++)Q[12+k]=R[8+k];
 /* 머리: 가슴 틀에서 머리 점을 향한다 */let dx=b(2,0)-nx,dy=b(2,1)-ny,dz=b(2,2)-nz;hxhRot(V,0,Q,12,0,J[4]+.63-1.405,.045);let vx=V[0],vy=V[1],vz=V[2],l=Math.hypot(vx,vy,vz)*Math.hypot(dx,dy,dz)||1;R[12]=(vy*dz-vz*dy)/l;R[13]=(vz*dx-vx*dz)/l;R[14]=(vx*dy-vy*dx)/l;R[15]=1+(vx*dx+vy*dy+vz*dz)/l;let n=1/(Math.hypot(R[12],R[13],R[14],R[15])||1);for(let k=12;k<16;k++)R[k]*=n;hxhMul(Q,20,R,12,Q,12);hxhSl(Q,16,Q,12,Q,20,.5);for(let k=0;k<4;k++)Q[24+k]=Q[40+k]=Q[12+k];
 for(let s=0;s<2;s++){let e=G.arm[s],i=3+s,m=5+s,h=7+s,a=e.a*4,u=b(m,0)-b(i,0),v=b(m,1)-b(i,1),w=b(m,2)-b(i,2),p=b(h,0)-b(m,0),q=b(h,1)-b(m,1),r=b(h,2)-b(m,2),cx=v*r-w*q,cy=w*p-u*r,cz=u*q-v*p,cn=Math.hypot(cx,cy,cz);hxhRot(V,3,Q,12,-1,0,0);let k=.03;cx+=V[3]*k*.6;cy+=V[4]*k*.6;cz+=V[5]*k*.6;if(cn<.002){cx=V[3];cy=V[4];cz=V[5]}hxhFrm(R,0,u,v,w,cx,cy,cz);hxhMul(Q,a,R,0,e.qu,0);hxhFrm(R,0,p,q,r,cx,cy,cz);hxhMul(Q,a+4,R,0,e.qw,0);hxhAx(R,56,0,0,1,(s?1:-1)*.12);hxhMul(Q,a+8,Q,a+4,R,56);
  e=G.leg[s];i=9+s;m=11+s;h=13+s;a=e.a*4;u=b(m,0)-b(i,0);v=b(m,1)-b(i,1);w=b(m,2)-b(i,2);p=b(h,0)-b(m,0);q=b(h,1)-b(m,1);r=b(h,2)-b(m,2);cx=v*r-w*q;cy=w*p-u*r;cz=u*q-v*p;hxhRot(V,3,Q,0,1,0,0);k=.05;cx+=V[3]*k;cy+=V[4]*k;cz+=V[5]*k;hxhFrm(R,0,u,v,w,cx,cy,cz);hxhMul(Q,a,R,0,e.qu,0);hxhFrm(R,0,p,q,r,cx,cy,cz);hxhMul(Q,a+4,R,0,e.qw,0);
  /* 발: 힘이 빠져 늘어지고 바닥을 뚫지 않는다 */hxhAx(R,56,1,0,0,.55);hxhMul(Q,a+8,Q,a+4,R,56);hxhPre(Q,a+8,1,0);let D=G.D,t=(e.a+3)*3;for(let n=0;n<3;n++){hxhRot(V,6,Q,a+8,D[t],D[t+1]-.02,D[t+2]+.05);let ty=b(h,1)+V[7]-(sx*(b(h,0)+V[6])+sz*(b(h,2)+V[8]));if(ty<.02){hxhRot(V,9,Q,a+8,1,0,0);hxhRot(V,12,Q,a+8,0,0,1);/* 발목에서 발끝을 드는 쪽(굽힘축) 으로 돌린다 */let up=V[8+0]*0,ang=Math.min(.6,(.02-ty)/.17);hxhRot(V,15,Q,a+8,0,1,0);let sgn=V[16]>=0?-1:1;if(Math.abs(V[16])<.35){/* 옆으로 누운 발 */hxhAx(R,56,V[12],V[13],V[14],(V[10]>0?1:-1)*0);sgn=V[13]<0?-1:1}hxhAx(R,56,V[9],V[10],V[11],ang*sgn);hxhMul(Q,a+8,R,56,Q,a+8)}}}
 for(let i=0;i<22;i++){if(i===17||i===21){T[i*4]=T[i*4+1]=T[i*4+2]=0;T[i*4+3]=1;continue}if(i===0){for(let k=0;k<4;k++)T[k]=Q[k];continue}hxhMcj(T,i*4,Q,hxhPar[i]*4,Q,i*4)}}
/* 누운 자세를 적어 두고 일어나는 동작의 첫머리에 맞춘다 */
function hxhKeep(R,G){let x=R.x;R.hx=x[0];R.hz=x[2];let ux=x[3]-x[0],uz=x[5]-x[2];R.yw=Math.atan2(ux,uz);R.bq=new Float64Array(88);R.bh=new Float64Array(3);hxhBon(G,x,0,0,R.bq,R.bh)}
function hxhRise(st,I,G,R,v,u){let N=v===0||v===4?"gu":v===2?"gs":"gf",A=hxhA.c[N],e=u*u*(3-2*u),f=(A.n-1)*hxhL(.04,1,Math.min(1,e*.75+u*.25)),T=hxhT,hp=hxhHp,S=hxhS;hxhSm(T,A,f);hp[0]=hxhV[0];hp[1]=hxhV[1];hp[2]=hxhV[2];/* 첫 장의 골반 자리·방향과 지금 누운 자리의 차이를 갈수록 줄인다 */
 let h=hxhA.h,o=A.o*3+3*Math.round((A.n-1)*.04),w=1-S(.05,.85,u);hp[0]+=(R.hx-h[o])*w;hp[2]+=(R.hz-h[o+2])*w;
 let b=1-S(0,.42,u);if(b>0){hxhMix(T,R.bq,b,0,22);hp[0]=hxhL(hp[0],R.bh[0],b);hp[1]=hxhL(hp[1],R.bh[1],b);hp[2]=hxhL(hp[2],R.bh[2],b)}}
