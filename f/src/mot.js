/* ===== 몸의 움직임: 무게, 비탈, 착지, 쓰러짐 ===== */
var hwmS={l:0,r:0,cr:0,cv:0,wb:0,vx:0,vz:0,gr:!0,vy:0,h:0},hwmQ=new N.Quaternion,hwmZ=new N.Vector3(0,0,1),hwmNf=nf;
nf=function(e,t,n,i,s,o,r,a=0,c=1,l=0,f){let sl=e.sl;if(!sl||c>1||Math.abs(sl[0])+Math.abs(sl[1])<.015)return hwmNf(e,t,n,i,s,o,r,a,c,l,f);
 HC(e,a,o,r);!f&&a!==1&&a!==7&&a!==17&&a!==21&&(l||a>=30?I3(t,n,i,s,.55,.95,.35):I3(t,n,i,s,.4,.34,.52));ZS.setFromAxisAngle(kG,s).multiply(CG.setFromAxisAngle(LG,l||0));f&&ZS.multiply(f);UC.compose(PG.set(t,n,i),ZS,zG);let m=UC.elements;for(let k=0;k<16;k+=4)m[k+1]+=sl[0]*m[k]+sl[1]*m[k+2];m[13]-=sl[0]*t+sl[1]*i;JS(e,c,h=>h.add(UC,e.a,t0,e0))};
function hwmSlp(L,p,k=1){let s=L.sl||=[0,0],y=p.y,d=.32,q=(x,z)=>{let v=Ue(p.x+x,p.z+z,y,.55);return Math.abs(v-y)>.42?y:v},a=F((q(d,0)-q(-d,0))/(2*d),-.75,.75),b=F((q(0,d)-q(0,-d))/(2*d),-.75,.75);s[0]+=(a-s[0])*k;s[1]+=(b-s[1])*k;return s}
/* 어느 쪽에서 맞았는지에 따라 쓰러지는 모양을 고른다: 0 뒤로 1 앞으로 2 옆으로 무너짐 3 무릎 꿇고 엎어짐 4 주저앉아 뒤로 */
function hwmK(vx,vz,h,sd){let v=Math.hypot(vx,vz),f=v>.05?(vx*Math.sin(h)+vz*Math.cos(h))/v:-1,r=Et(sd,Math.floor(g.t*3)%97+5);if(v>4.2)return f<0?0:1;return f<-.45?(r<.5?0:r<.72?4:r<.88?3:2):f>.45?(r<.55?1:r<.85?3:2):r<.6?2:r<.8?3:4}
function hwmDn(d,e,x){if(d.tilt===0||d.dk===void 0){d.dk=hwmK(d.v3.x,d.v3.z,d.h,d.id||1);d.dT=0;d.tilt=1e-4;d.thud=0}d.dT+=e;let T=d.hurt>1?d.dT:Math.min(d.dT,Math.max(0,d.t*1.25));d.pose=30+d.dk;d.ph=Math.min(T,6);d.am=0;if(!d.thud&&d.dT>[.7,.42,.6,.5,.55][d.dk]){d.thud=1;x<30&&V("thud",d.p,.5)}if(x<40&&d.dT<2.5)hwmSlp(d.L,d.p,.5)}
function hwmPd(e,d){/* 주인공 */let L=S.look,dn=S.down>0||g.dead&&M.hp<=0;if(dn){if(!S.dOn){S.dOn=1;S.dT=0;S.dk=hwmK(S.v.x,S.v.z,S.h,g.t*7|0)}S.dT+=d;let T=g.dead?S.dT:Math.min(S.dT,Math.max(0,S.down*1.25));hwmSlp(L,S.p,.4);return[30+S.dk,Math.min(T,6)]}S.dOn=0;return null}
function hwmTick(e){if(!(e>0))return;let m=hwmS,L=S.look;if(!L||g.mode!=="foot")return;let sh=Math.sin(S.h),ch=Math.cos(S.h),ax=(S.v.x-m.vx)/e,az=(S.v.z-m.vz)/e,sp=Math.hypot(S.v.x,S.v.z),af=ax*sh+az*ch,k=1-Math.exp(-9*e);m.vx=S.v.x;m.vz=S.v.z;
 let s=S.gr&&!S.swim&&!g.act&&!S.fly?hwmSlp(L,S.p,1-Math.exp(-11*e)):(L.sl&&(L.sl[0]*=.85,L.sl[1]*=.85),L.sl||[0,0]),up=s[0]*sh+s[1]*ch,dh=ke(S.h-m.h);m.h=S.h;let tr=F(dh/e,-9,9);
 let busy=S.aim||S.fireT>0||S.hold||S.pose&&S.pose!==6||S.swim||g.ui,tl=busy?0:F(af*.011,-.15,.17)+F(up*.42*Math.min(1,.35+sp*.2),-.2,.3)+(S.tired?(sp<.3?.24:.12):0),rl=busy?0:F(-tr*sp*.0085,-.17,.17);m.l+=(tl-m.l)*k*.8;m.r+=(rl-m.r)*k*.8;
 if(S.gr&&!m.gr){let q=F(-m.vy/8.5,0,1);if(q>.22){m.cv=q*9;q>.45&&V("thud",S.p,.35)}}m.gr=S.gr;m.vy=S.v.y;let ct=S.gr?(S.tired&&sp<.3?.18:F(up*.35,0,.2)+F(-up*.5,0,.28)+(af<-9&&sp>1.5?.2:0)):.30;m.cv+=((ct-m.cr)*95-m.cv*13)*e;m.cr=F(m.cr+m.cv*e,0,1);
 /* 비탈을 뛰어 내려가거나 급히 돌아서면 팔을 벌려 균형을 잡는다 */
 let ng=sp>4&&(up<-.30||Math.abs(tr)>6.5)&&S.gr;if(ng&&!busy)m.wb=Math.min(1,m.wb+e*5);else m.wb=Math.max(0,m.wb-e*1.5);let rq=S.rl>0&&S.pose===15?Math.sin(Math.PI*F(1-S.rl/S.rlD,0,1))**.6:0,w=rq?rq:busy?0:Math.max(m.wb,S.gr||S.swim?0:.55);
 L.xc=Math.round(F(busy?0:m.cr,0,1)*15)+16*Math.round(F(w,0,1)*15)}
function hwmSp(){let kk=(hwtKk||0)>g.t&&!g.inside?1.9:1,s=S.look?.sl;if(!s||g.inside||S.swim)return kk;let f=S.mv??S.h,up=s[0]*Math.sin(f)+s[1]*Math.cos(f);return(up>0?1-Math.min(.45,up*.62):1+Math.min(.06,-up*.12))*(1-.25*hwmS.wb)*kk}
var hwmDir=()=>S.v.x*Math.sin(S.h)+S.v.z*Math.cos(S.h)<-.25?-1:1,hwmHC=HC;
HC=(e,t,n,i)=>{hwmHC(e,t,n,i);e.xc&&(e0[1]=e.fat+4*e.xc)};
