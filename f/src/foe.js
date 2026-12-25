/* ===== 맞서는 사람들: 한꺼번에 겹쳐 오지 않고 둘러싸고, 주먹을 보고 피하고, 밀리면 물러난다 ===== */
var hxz={L:[],t:0};
/* 상대를 보면서 옆이나 뒤로 옮긴다 */
var hxzMv=(e,x,z,v,t)=>{let dx=x-e.p.x,dz=z-e.p.z,d=Math.hypot(dx,dz);if(d<.05)return;let k=Math.min(1,v*t/d),X=e.p.x+dx*k,Z=e.p.z+dz*k,Y=Ue(X,Z,e.p.y+.7,.7);if(Math.abs(Y-e.p.y)>.5||Un(X,Y+.9,Z,.28))return;e.p.x=X;e.p.z=Z;e.p.y=Y;e.ph=(e.ph||0)+v*t*2.2;e.am=.45};
{let f=g.fightAI;g.fightAI=(e,t,n)=>{if(e.foe!=="me"||e.inn||g.inside||g.mode!=="foot"||e.jk||e.bang||e.stag>0||g.talk||g.dead)return f(e,t,n);
 let dx=S.p.x-e.p.x,dz=S.p.z-e.p.z,d=Math.hypot(dx,dz)||1,a=Math.atan2(dx,dz),K=vn("foe",[.3,.6,1,1.3,1.6,2]);
 /* 내지르는 순간 비켜선다 */
 if(d<2.3&&S.atk&&S.atk!==e.dgS&&!S.atk.h&&S.atk.t>.08&&S.atk.k!=="throw"){e.dgS=S.atk;if(!e.sw&&Math.random()<(.05+e.bold*.2)*K*(e.cop?1.2:1)*(e.L.old?.2:1)){e.dg=.34;e.dgA=a+Math.PI+(Math.random()<.5?.75:-.75);V("swish",e.p,.4)}}
 if(e.dg>0){e.dg-=t;e.pose=24;e.sw=null;e.cd=Math.max(e.cd,.12);e.h+=ke(a-e.h)*.3;hxzMv(e,e.p.x+Math.sin(e.dgA)*3,e.p.z+Math.cos(e.dgA)*3,3.6,t);return null}
 if(e.gunner||d>7)return f(e,t,n);
 /* 맨손·몽둥이 상대가 여럿이면 둘씩만 붙고 나머지는 빈 쪽으로 돌아 들어온다 */
 if(g.t>hxz.t){hxz.t=g.t+.35;hxz.L=Wt.filter(p=>p.st==="fight"&&p.foe==="me"&&!p.gunner&&!p.dead&&Math.hypot(p.p.x-S.p.x,p.p.z-S.p.z)<7);let mx=K>1.2?3:2;hxz.L.sort((p,q)=>(q.hz_?1.2:0)-(p.hz_?1.2:0)+Math.hypot(p.p.x-S.p.x,p.p.z-S.p.z)-Math.hypot(q.p.x-S.p.x,q.p.z-S.p.z));hxz.L.forEach((p,i)=>p.hz_=i<mx)}
 let i=hxz.L.indexOf(e),n_=hxz.L.length;if(n_<3||i<0||e.hz_||e.sw)return f(e,t,n);
 if(d<2){e.h+=ke(a-e.h)*.3;e.cd=Math.max(e.cd-t,.3);e.pose=24;hxzMv(e,e.p.x-dx/d*3,e.p.z-dz/d*3,2.8,t);return null}
 /* 지금 선 자리에서 등 뒤쪽으로 조금씩 돌아간다 */
 let b=Math.atan2(-dx,-dz),bk=ke(S.h+Math.PI+(i%2?1:-1)*(.3+((i-2)>>1)*.6)-b),r=2.5+(i%3)*.4,w=b+F(bk,-.6,.6),x=S.p.x+Math.sin(w)*r,z=S.p.z+Math.cos(w)*r;e.h+=ke(a-e.h)*(1-Math.exp(-9*t));e.cd=Math.max(e.cd-t,.3);if(Math.hypot(x-e.p.x,z-e.p.z)<.35){e.pose=24;return null}e.pose=e.wp?10:24;e.fph=0;hxzMv(e,x,z,2.2,t);return null}}
