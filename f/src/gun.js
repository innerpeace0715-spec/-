/* ===== 총: 가늠자 너머로 보는 조준, 망원 조준경, 잡는 자세 ===== */
var hwsGS={},hwsA={rl:0,on:0};
/* 눈과 맞춰야 하는 높이(총 원점에서 m) */
function hwsSy(e){let f=hwxFl(e),t=hwxAn(e);if(f.dot||f.holo)return t.top+(ee[e].two?.048:.030);return hwsGS[e]?hwsGS[e]/1000:t.top+.03}
var hwsAds=()=>S.aim&&!!S.zm&&!S.scope&&M.opt.ads!==0&&!!ee[ri()]?.gun;
/* 망원 조준경: 경통 안쪽, 눈금, 거리, 숨 고르기 */
var hwsBr=1,hwsRg=0,hwsRt=0;
NX=(e,t,n)=>{let k=Math.min(t,n),sw=(S.bk||0)*k*1.4,am=F(Math.hypot(S.v.x,S.v.z)/3,0,1),i=t/2+Math.sin(g.t*7)*k*.012*am,s=n/2+sw+Math.cos(g.t*14)*k*.008*am,o=k*.44,x8=vl(ri()).x8||ee[ri()].zoom,off=k*.02+sw*.6;
 e.save();let v=e.createRadialGradient(i,s,o*.80,i,s,o*1.01);v.addColorStop(0,"rgba(0,0,0,0)");v.addColorStop(.72,"rgba(2,4,5,.28)");v.addColorStop(1,"rgba(0,0,0,.97)");e.fillStyle=v;e.beginPath();e.arc(i,s,o*1.01,0,7);e.fill();
 /* 눈이 렌즈 축에서 벗어나 생기는 초승달 그림자 */
 let mx=Math.sin(g.t*7)*am*k*.03,my=sw*.5;if(Math.abs(mx)+Math.abs(my)>1){e.save();e.beginPath();e.arc(i,s,o,0,7);e.clip();e.fillStyle="rgba(0,0,0,.8)";e.beginPath();e.rect(0,0,t,n);e.arc(i+mx*2,s-my*2,o*.99,0,6.2832,!0);e.fill();e.restore()}
 /* 바깥 화면 흐림과 경통 */
 e.fillStyle="rgba(5,7,9,.90)";e.beginPath();e.rect(0,0,t,n);e.moveTo(i+o*1.30,s);e.arc(i,s,o*1.30,0,6.2832);e.closePath();e.fill("evenodd");
 let G_=e.createRadialGradient(i,s,o,i,s,o*1.32);G_.addColorStop(0,"#000");G_.addColorStop(.18,"#0c0e10");G_.addColorStop(.30,"#2c3135");G_.addColorStop(.42,"#111417");G_.addColorStop(.86,"#1b1f22");G_.addColorStop(1,"#050607");e.fillStyle=G_;e.beginPath();e.arc(i,s,o*1.32,0,6.2832);e.closePath();e.moveTo(i+o,s);e.arc(i,s,o,0,6.2832);e.closePath();e.fill("evenodd");
 e.lineWidth=o*.02;e.strokeStyle="rgba(200,215,225,.22)";e.beginPath();e.arc(i,s,o*1.16,3.5,5.5);e.stroke();e.fillStyle="#15181b";for(let[a,b,w,h]of[[0,-1,.34,.16],[1,0,.16,.34]]){e.fillRect(i+a*o*1.30-(a?0:w*o/2),s+b*o*1.30-(b?h*o:h*o/2),w*o,h*o);e.fillStyle="#2a2f33";for(let q=0;q<7;q++)a?e.fillRect(i+o*1.30+w*o*.86,s-h*o/2+(q+.3)*h*o/7,w*o*.14,h*o*.07):e.fillRect(i-w*o/2+(q+.3)*w*o/7,s-o*1.30-h*o,w*o*.07,h*o*.14);e.fillStyle="#15181b"}
 /* 렌즈 색 */
 let L=e.createLinearGradient(i-o,s-o,i+o,s+o);L.addColorStop(0,"rgba(120,150,220,.10)");L.addColorStop(.45,"rgba(255,255,255,0)");L.addColorStop(1,"rgba(200,120,170,.07)");e.fillStyle=L;e.beginPath();e.arc(i,s,o*.98,0,7);e.fill();
 /* 눈금 */
 e.beginPath();e.arc(i,s,o*.97,0,7);e.clip();e.strokeStyle="rgba(4,6,8,.96)";e.fillStyle="rgba(4,6,8,.96)";let u=o/(x8?9.5:7);e.lineWidth=Math.max(1,o*.0045);e.beginPath();e.moveTo(i-o,s);e.lineTo(i-u*.25,s);e.moveTo(i+u*.25,s);e.lineTo(i+o,s);e.moveTo(i,s-o);e.lineTo(i,s-u*.25);e.moveTo(i,s+u*.25);e.lineTo(i,s+o);for(let q=1;q<=6;q++){let h=q%2?u*.16:u*.26;for(let d of[-1,1]){e.moveTo(i+d*q*u,s-h);e.lineTo(i+d*q*u,s+h)}e.moveTo(i-h,s+q*u);e.lineTo(i+h,s+q*u);q<4&&(e.moveTo(i-h*.7,s-q*u),e.lineTo(i+h*.7,s-q*u))}e.stroke();let th=o*.022;e.fillRect(i-o,s-th/2,o-u*6.4,th);e.fillRect(i+u*6.4,s-th/2,o-u*6.4,th);e.fillRect(i-th/2,s+u*6.4,th,o-u*6.4);e.font=`700 ${Math.max(9,o*.035)}px sans-serif`;e.textAlign="left";for(let q=2;q<=6;q+=2)e.fillText(q,i+u*.36,s+q*u+o*.012);e.fillStyle="#ff3b28";e.beginPath();e.arc(i,s,Math.max(1.4,o*.0055),0,7);e.fill();
 hwsRt-=g.dt||.016;if(hwsRt<0){hwsRt=.2;hwsRg=hwsDst()}e.fillStyle="rgba(255,120,60,.95)";e.font=`800 ${Math.max(11,o*.05)}px sans-serif`;e.textAlign="right";e.fillText(hwsRg?`${hwsRg}m`:"---",i+o*.62,s+o*.60);e.restore()};
function hwsDst(){let c=g.cam,d=c.getWorldDirection(tt()),p=c.position,b=0;for(let q=6;q<520;q+=q<60?1.5:4){let x=p.x+d.x*q,y=p.y+d.y*q,z=p.z+d.z*q;if(Un(x,y,z,.1)||y<Le(x,z)){b=q;break}}for(let w of Wt){if(w.dead||w.D>520)continue;let x=w.p.x-p.x,y=w.p.y+1.1-p.y,z=w.p.z-p.z,q=x*d.x+y*d.y+z*d.z;if(q>2&&(!b||q<b)&&Math.hypot(x-d.x*q,z-d.z*q)<.5&&Math.abs(y-d.y*q)<.9)b=q}return Math.round(b)}
/* 도트·홀로그램: 화면을 가리지 않고 진짜 조준기 유리 위에 점만 찍는다 */
var hwsFX=FX;FX=(e,t,n)=>{if(!hwsAds()){if(S.hide)return hwsFX(e,t,n);let[i,s]=hwxXY(t,n);e.fillStyle='#ff4530';e.strokeStyle='rgba(255,69,48,.8)';e.lineWidth=2;e.beginPath();e.arc(i,s,11,0,7);e.stroke();e.beginPath();e.arc(i,s,2.6,0,7);e.fill();return}let[i,s]=hwxXY(t,n),h=vl(ri()).holo,k=Math.min(t,n);e.save();e.shadowColor="rgba(255,50,30,.9)";e.shadowBlur=k*.012;e.strokeStyle=e.fillStyle="#ff4530";if(h){let r=k*.030;e.lineWidth=Math.max(1.6,k*.0028);e.beginPath();e.arc(i,s,r,0,7);for(let a=0;a<4;a++){let c=Math.cos(a*1.5708),d=Math.sin(a*1.5708);e.moveTo(i+c*r,s+d*r);e.lineTo(i+c*r*1.4,s+d*r*1.4)}e.stroke()}e.beginPath();e.arc(i,s,Math.max(2,k*.0042),0,7);e.fill();e.restore()};
/* 가늠쇠가 있으니 조준 중에는 십자선을 그리지 않는다 */
var hwsNoX=()=>hwsAds()&&hwxP.ads>.6;

/* 1인칭 손: 손가락이 손잡이와 총열 덮개를 감싼다. 장전할 때는 왼손이 탄창을 뽑아 새로 끼운다 */
var hwsLC={};
function hwsLh(e){if(hwsLC[e])return hwsLC[e];let R=hwxGR(e),a=hwxAn(e),z0=ee[e].c==="r"||ee[e].c==="g"||ee[e].c==="l"?F(a.mz*.42,.16,.30):F(a.mz*.55,.10,.2);if(/^(uzi|pdw|mac10)$/.test(e))z0=.05;let y=9;if(R){let P=R.p,I=R.i;for(let i=0;i<I.length;i+=3)for(let k=0;k<3;k++){let p=I[i+k]*3,q=I[i+(k+1)%3]*3,za=P[p+2]-z0,zb=P[q+2]-z0;if(za*zb<=0&&Math.abs(za-zb)>1e-6&&Math.abs(P[p])<.035){let t=za/(za-zb);y=Math.min(y,P[p+1]+(P[q+1]-P[p+1])*t)}}}return hwsLC[e]=[z0,y>1?0:Math.max(y,-.075)]}
var hwsM=new N.Matrix4,hwsM2=new N.Matrix4,hwsM3=new N.Matrix4,hwsLn=()=>!/^(m1|m5|w1|w2)$/.test(S.look?.m||"m1");
function hwsArm(e,t,two,a,rl){if(!Ws("fp_hr"))return;let k=[S.look?.a?.[2]||Yi(.7,.5,.4),0,0,0],s=[S.look?.a?.[0]||Yi(.3,.3,.3),0,0,0],L=hwsLn(),z=[0,0,0,0],o=[0,0,0,1],put=(h,m)=>{Ai("fp_h"+h,4,"PROP",{shadow:!0}).add(m,k,z,o);L&&Ai("fp_s"+h,4,"PROP",{shadow:!0}).add(m,s,z,o)};put("r",hwxM);
 if(t.gun){let q=S.rl>0?1-S.rl/S.rlD:-1;if(two){let[z0,y0]=hwsLh(e),x=0,y=y0+.022,zz=z0,ro=0;if(q>=0){/* 0~.25 탄창으로, .25~.5 아래로 뽑기, .5~.75 새 탄창 올리기, .75~1 덮개로 */let my=hwxMg(e)+.05,mz=hwxMg(e,1),f=(p,a_,b_)=>{let v=F((p-a_)/(b_-a_),0,1);return v*v*(3-2*v)},g1=f(q,0,.2),dn=f(q,.24,.42)-f(q,.56,.74),bk=f(q,.80,1);let u=g1*(1-bk);x=.0;y=Cn(y,my-dn*.22,u);zz=Cn(z0,mz-dn*.05,u);ro=u*.35}hwsM.copy(hwxM).multiply(hwsM2.makeTranslation(x,y,zz)).multiply(hwsM3.makeRotationX(ro));put("l",hwsM)}else if(a>.35||q>=0){let d=q>=0?Math.sin(q*Math.PI):0;hwsM.copy(hwxM).multiply(hwsM2.makeTranslation(.010,-.018-d*.16,-.004-d*.03));put("l",hwsM)}}}
