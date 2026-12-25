function f9(e){if(S.fly&&!g.ui)return g.flyMe(e);if(S.auto){let m=S.auto,b=m.L[0];m.t+=e;let v=()=>{m.L.shift(),m.t=0,m.L.length||(S.auto===m&&(S.auto=null),m.done?.())};if(S.v.set(0,0,0),typeof b=="function"){b(),v();return}if(typeof b=="number"){S.am=Vt(S.am,0,9,e),m.t>b&&v();return}let w=b[0]-S.p.x,T=b[1]-S.p.z,A=Math.hypot(w,T),P=Math.min(b[2]||2.1,9);if(A<.07||m.t>3)return v();let k=Math.min(A,P*e);S.h+=ke(Math.atan2(w,T)-S.h)*(1-Math.exp(-12*e)),S.p.x+=w/A*k,S.p.z+=T/A*k,m.air||(S.p.y=Vt(S.p.y,Ue(S.p.x,S.p.z,S.p.y,.7),20,e)),S.ph+=P*e*ly(P),S.am=Vt(S.am,F(P/4.2,0,1),9,e),m.yaw&&(S.yaw+=ke(S.h-S.yaw)*(1-Math.exp(-4*e)));return}if(S.hold===7&&S.sitF!==void 0)if(Math.hypot(B.lx,B.ly)>.3)g.rise?.();else{S.v.set(0,0,0),S.am=0,S.h=S.sitF;return}let t=(S.slow||1)*hwxSpd(ri())*(S.aim?hwxAimS(ri()):S.block?.35:S.fireT>0?.7:1),n=S.aim||S.fireT>0||S.atk||S.block,i=B.b.sprint||B.src==="touch"&&B.run||B.src==="pad"&&(B.b.a||B.b.l3||Math.hypot(B.lx,B.ly)>.97),s=F(Math.hypot(B.lx,B.ly),0,1),o=0;S.poseT=Math.max(0,S.poseT-e),!S.poseT&&!S.hold&&(S.pose=0,g.lowGun?.()&&(S.pose=15,S.aph=-.5)),S.hold&&(S.pose=S.hold);let r=M.food<12||M.water<12||M.energy<10?.72:1;if(S.down>0)S.down-=e;else if(s>.08&&!g.ui){let m=Math.atan2(-B.lx,-B.ly)+S.yaw;S.tired=S.stam<.05||S.tired&&S.stam<.3;let b=S.tired;i&&!b?(o=B.src==="touch"?Math.max(3.4,6.1*s):6.1,S.stam=Math.max(0,S.stam-e*.045)):o=s<.6?1.7:3.1,o*=r*(g.inside?.72:1)*t,M.flags.fast&&i&&(o*=4.5),S.stag>0&&(o*=.3),S.mv=m,n?S.block&&!S.atk&&(S.h+=ke(S.yaw-S.h)*(1-Math.exp(-11*e))):hwxTurn(
@@<<< m-S.h)*(1-Math.exp(-11*
@@||| y-S.h)*(1-Math.exp(-11*
@@=== y,
@@>>> e),S.hold===7&&(S.hold=0)}else S.hv=(S.hv||0)*Math.exp(-14*e);(!i||!s||S.tired)&&(S.stam=Math.min(1,S.stam+e*.07));let a=$g(S.p.x,S.p.z),c=a&&S.p.y<a.y+.95?a.y+1.2:0,l=a?!!c:!g.inside&&!g.track&&Le(S.p.x,S.p.z)<-1.1&&S.p.y<.3;l&&!S.swim&&V("water",S.p),c&&(M.clean=Math.min(100,M.clean+e*.8),M.mood=Math.min(100,M.mood+e*.35)),S.swim=l,l&&(o*=.45);let f=S.mv!==void 0?S.mv:S.h,h=Math.sin(f)*o,u=Math.cos(f)*
@@<<< o,p=S.gr?10:1.4
@@||| r,u=S.gr?10:1.4
@@=== r
@@>>> ;hwxVel(
@@<<< S.v.x,h
@@||| S.v.x,l
@@=== l
@@>>> ,
@@<<< p,e),S.v.z=Vt(S.v.z,u,p,
@@||| u,e),S.v.z=Vt(S.v.z,f,u,
@@=== f,
@@>>> e);let d=Math.hypot(S.v.x,S.v.z);B.hit.x,S.gr&&!g.ui&&S.down<=0&&(B.src==="key"?B.hit.a:B.hit.rb)&&!g.act&&(S.v.y=M.flags.jump?13:4.3,S.gr=!1),S.hk=hwxPar(e),S.v.y-=9.81*e*S.hk,l&&(S.v.y=Vt(S.v.y,(c-1.35-S.p.y)*3,6,e)),S.p.addScaledVector(S.v,e);let x=ty(S.p,.24,1.7);S.touch=x;let y=Ue(S.p.x,S.p.z,S.p.y,.45);if(S.gk=ve.k,l||(S.p.y<=y+.02||S.gr&&S.p.y-y<.35&&S.v.y<=0?(!S.gr&&S.v.y<-8.5&&!M.flags.jump&&(nl((-S.v.y-8)*7,"\uCD94\uB77D"),S.down=.9,Ro(.7,.4,200)),S.p.y=S.gr?Vt(S.p.y,y,22,e):y,S.p.y<y&&(S.p.y=y),S.v.y=0,S.gr=!0):S.gr=!1),S.ph+=d*e*ly(d),S.am=Vt(S.am,F(d/4.2,0,1.25),9,e),d>.4&&S.gr){let m=Math.floor(S.ph/Math.PI);m!==S.st&&(S.st=m,rt("step",ve.k,d))}Ke("walk",d*e)}