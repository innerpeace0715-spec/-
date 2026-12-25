Hk=`vec3 rx(vec3 p,vec3 o,float a){
vec3 d=p-o;
float c=cos(a),s=sin(a);
return o+vec3(d.x,c*d.y+s*d.z,-s*d.y+c*d.z);
} vec3 rz(vec3 p,vec3 o,float a){
vec3 d=p-o;
float c=cos(a),s=sin(a);
return o+vec3(c*d.x-s*d.y,s*d.x+c*d.y,d.z);
}
void ped(inout vec3 p,inout vec3 n){
 float k=iC.w, ph=iB.z, am=iB.w, po=iC.x, fs=iC.z;
 float fat=iC.y*.75;
 float kd=floor(aE.x*12.75+.5);
 float sd=mod(kd,2.);
 kd=floor(kd*.5);
 float sg=sd*2.-1.;
 float y=p.y;
 float still=1.-step(.05,am);
 float qf=0.;
 if((po>4.5&&po<5.5)||(po>8.5&&po<11.5)||(po>12.5&&po<13.5)||(po>14.5&&po<16.5)||(po>16.5&&po<23.5)){
 qf=mod(ph,8.)-3.;
 ph=floor(ph*.125)*.0245437;
 }
 if(y<1.50){
 float b=smoothstep(.78,1.02,y)*(1.-smoothstep(1.28,1.44,y));
 float br=smoothstep(1.05,1.25,y)*(1.-smoothstep(1.35,1.46,y))*(.006+.004*am)*sin(uT*(1.5+am*2.)+fs*9.);
 if(kd!=1.){
 float w=fat*b;
 p.x*=1.+w*.13;
 p.z=(p.z-.02)*(1.+w*(p.z>.02?.30:.13)+br)+.02;
 float lg=(1.-smoothstep(.86,.98,y))*step(.06,y)*fat;
 p.x+=sign(p.x)*(abs(p.x)-.10)*lg*.12;
 p.z*=1.+lg*.10;
 } else p.x+=sg*max(fat,0.)*b*.030;
 }
 if(kd!=1.&&kd!=2.)p.x*=1.-.13*smoothstep(1.40,1.47,y)*(1.-smoothstep(1.52,1.57,y))*smoothstep(.13,.07,abs(p.x));

 {
 float hw=smoothstep(1.505,1.56,y)*(kd==1.||kd==2.?0.:1.);
 vec3 c=vec3(0.,1.640,.055);
 p=mix(p,vec3(0.,1.53,.03)+(p-vec3(0.,1.53,.03))*.975,hw);
 vec3 q=p-c;
 vec4 f=vec4(h11(fs*7.1),h11(fs*13.7+1.),h11(fs*3.3+2.),h11(fs*23.1+3.))-.5;
 float low=smoothstep(-.01,-.09,q.y);

 q.x*=1.+(f.x*.045+low*f.y*.05)*hw;
 q.y*=1.+f.z*.04*hw;
 q.z*=1.+f.w*.03*hw;
 float ns=exp(-(q.x*q.x)/.00035)*smoothstep(.055,.085,q.z)*smoothstep(-.065,-.045,q.y)*(1.-smoothstep(-.02,.0,q.y));
 q.z+=ns*f.w*.005*hw;
 q.y+=ns*f.x*.002*hw;
 float ch=smoothstep(-.075,-.10,q.y)*smoothstep(.03,.07,q.z);
 q.z+=ch*f.y*.006*hw;
 q.y+=ch*f.w*.004*hw;

 if(kd==3.){
 float bl=smoothstep(.975,.992,sin(uT*(.6+f.x*.3)+fs*7.));
 q.y-=aE.y*bl*.0098;
 q.z+=aE.y*bl*.0015;
 } if(kd==4.&&po>2.5&&po<3.5)q.y-=aE.y*max(0.,sin(uT*11.+fs*5.)*.6+sin(uT*7.3+fs)*.5)*.0085;

 p=c+q;
 float ya=(still*(sin(uT*.31+fs)*.22+sin(uT*.83+fs*3.)*.06)+am*sin(ph)*.03)*hw, pa=still*sin(uT*.47+fs*2.)*.05*hw;
 vec3 nk=vec3(0.,1.53,.02);
 vec3 d=p-nk;
 float cy=cos(ya),sy=sin(ya);
 d=vec3(cy*d.x+sy*d.z,d.y,-sy*d.x+cy*d.z);
 n=vec3(cy*n.x+sy*n.z,n.y,-sy*n.x+cy*n.z);
 p=rx(nk+d,nk,-pa);
 }
 float arm=0.,elb=0.,leg=0.,kne=0.,aut=0.,fy=0.,cu=.24;
 float s0=sin(ph+(sd>.5?0.:3.14159)), c0=cos(ph+(sd>.5?0.:3.14159));

 float gR_=smoothstep(.62,.95,am), gA=.80*pow(max(am,.0001),.62)*step(.02,am), gv=.8+.45*h11(fs*3.7+1.), swk=max(0.,cos(ph+(sd>.5?0.:3.14159)+.62)), wk=step(.02,am)*smoothstep(.0,.16,am);

  leg=s0*gA+gR_*.10;
 kne=-wk*(mix(.09,.30,gR_)+mix(.98,1.45,gR_)*swk*min(1.,am*3.2)+.13*max(0.,s0)*max(0.,-c0)*2.);
 arm=-s0*gA*mix(.62,.85,gR_)*gv+gR_*.12;
 elb=.13+.10*h11(fs*5.1)+wk*(mix(.12,1.25,gR_)+max(0.,-s0)*mix(.28,.35,gR_));
 float ank=wk*(mix(.30,.12,gR_)*smoothstep(.55,1.,s0)*step(-.35,c0)-mix(.62,.75,gR_)*smoothstep(-.45,-1.,s0)-.30*swk);

  float shf=smoothstep(-.35,.35,sin(uT*.19+fs*9.))*2.-1., std=still*step(abs(po-3.),3.4)*(1.-step(abs(po-1.),.5))*(1.-step(abs(po-5.),.5));
 if(std>.5&&sg*shf>0.){
leg=.10;
kne=-.20;
} if(std>.5){
arm+=.03*sin(uT*.8+fs*5.+sg);
}
 if(po>.5&&po<1.5){
leg=1.45;
kne=-1.35;
arm=.95;
elb=.45;
} else if(po>1.5&&po<2.5){
arm=2.6;
elb=.5;
aut=.25;
leg=0.;
kne=0.;
} else if(po>2.5&&po<3.5){
if(sd>.5){
arm=.55+.18*sin(uT*4.+fs*9.);
elb=1.1+.2*sin(uT*5.1+fs);
}} else if(po>3.5&&po<4.5){
if(sd>.5){
arm=1.25;
elb=1.0;
}} else if(po>4.5&&po<5.5){
float q5=sd>.5?(qf<1.5?qf:0.):(qf>1.5?qf-2.:0.);
q5=clamp(q5,0.,1.);
arm=mix(.7,1.5,q5);
elb=mix(1.7,.1,q5);
float w5=1.-smoothstep(.05,.3,am);
leg=mix(leg,sg*.18,w5);
kne=mix(kne,-.14,w5);
} else if(po>5.5&&po<6.5){
if(sd>.5){
arm=.75;
elb=1.75;
}} else if(po>6.5&&po<7.5){
leg=1.45;
kne=-1.45;
arm=.55;
elb=.7;
} else if(po>16.5){
 float q=clamp(qf,0.,1.3);
 if(po<17.5){
leg=1.45;
kne=-1.45;
if(sd<.5){
arm=mix(.62,1.12,q);
elb=mix(.95,2.02,q);
}else{
arm=.62;
elb=.95;
aut=-.12;
}} else if(po<18.5){
if(sd<.5){
arm=mix(arm,1.45,q);
elb=mix(elb,.30,q);
}else{
arm=.12;
elb=.75;
}} else if(po<19.5){
arm=.05;
elb=sd<.5?mix(.15,2.2,q):mix(2.2,.15,q);
} else if(po<20.5){
arm=.62;
elb=2.35;
leg=1.1*q;
kne=-1.9*q;
} else if(po<21.5){
arm=1.5-q*.95;
elb=.05+q*1.55;
aut=q*.35;
leg=.1;
kne=-1.5;
} else if(po<22.5){
arm=.1;
elb=.12;
aut=mix(.15,2.75,q);
leg=.32*(1.-q)*.6;
kne=-leg*1.7;
} else if(po<23.5){
leg=1.25;
kne=-2.15;
arm=1.75;
elb=2.3;
aut=-.15;
} else if(po>24.5){
leg=1.25;
kne=-2.15;
arm=1.05;
elb=sd<.5?.5:.62;
fy=sd<.5?0.:.3;
cu=1.;
} else {
arm=sd<.5?.42:.34;
elb=sd<.5?1.42:1.50;
fy=1.12;
cu=.6;
} } else if(po>8.5&&po<9.5){
if(sd<.5){
arm=1.5+qf;
elb=.04;
}else{
arm=1.38+qf;
elb=.22;
aut=-.42;
}} else if(po>9.5&&po<10.5){
float q=clamp(qf,0.,1.);
if(sd<.5){
arm=mix(.95,1.25,q);
elb=mix(1.85,.12,q);
}else{
arm=mix(.80,.35,q);
elb=mix(1.85,1.25,q);
fy=.35;
}float w5=1.-smoothstep(.05,.3,am);
leg=mix(leg,sg*.18,w5);
kne=mix(kne,-.14,w5);
} else if(po>10.5&&po<11.5){
float q=clamp(qf,0.,1.);
arm=.7;
elb=1.5;
aut=.18;
if(sd>.5){
leg=mix(.75,1.5,q);
kne=mix(-1.75,-.06,q);
}else{
leg=-.10;
kne=-.16;
}} else if(po>11.5&&po<12.5){
float b=.5+.5*sin(uT*7.+fs*5.);
arm=1.12;
elb=1.28;
aut=mix(-.30,.02,b);
} else if(po>12.5&&po<13.5){
arm=1.1;
elb=2.;
} else if(po>14.5&&po<15.5){
if(sd<.5){
arm=.74+qf;
elb=1.32;
}else{
arm=1.10+qf;
elb=.42;
aut=-.10;
}} else if(po>15.5&&po<16.5){
float q=clamp(qf,0.,1.);
if(sd<.5){
arm=mix(2.9,.9,q);
elb=mix(1.1,.1,q);
}else{
arm=mix(1.35,.25,q);
elb=mix(.25,.6,q);
}} else if(po>13.5&&po<14.5){
if(sd<.5){
arm=.95;
elb=2.05;
}else{
arm=.7+.45*sin(uT*1.4+fs);
elb=.7+.3*sin(uT*2.1+fs);
aut=.25;
}leg=sg*.07*sin(uT*2.2);
kne=-.06-.06*sin(uT*4.4);
} else if(po>7.5){
arm=.4+.3*sin(ph*1.3);
aut=1.0+.3*sin(ph*2.);
leg=.35*s0;
kne=-.5;
}
 if(po>4.5&&po<5.5||po>12.5&&po<13.5||po>8.5&&po<10.5||po>14.5&&po<15.5||po>18.5&&po<21.5)cu=1.;
 else if(po>15.5&&po<17.5)cu=sd<.5?.95:.45;
 else if(po>17.5&&po<18.5)cu=sd>.5?1.:.6;
 else if(po>10.5&&po<11.5)cu=.9;
 else if(po>1.5&&po<2.5)cu=.06;

 if(kd==1.&&p.y<.80){
 float th=1.-smoothstep(.070,.088,p.z),w1=smoothstep(.795,.765,p.y)*th,w2=smoothstep(.738,.716,p.y)*th,a2=-sg*1.55*cu*w2,a1=-sg*1.50*cu*w1;
 vec3 K=vec3(sg*.226,.780,0.),K2=vec3(sg*.222,.728,0.);
 p=rz(p,K2,a2);
n=rz(n,vec3(0.),a2);
p=rz(p,K,a1);
n=rz(n,vec3(0.),a1);
 }
 if(kd==1.){
 vec3 S=vec3(sg*.180,1.385,0.),E=vec3(sg*.215,1.130,-.004);
 float e=elb*aE.z,a=arm*aE.y,o=aut*aE.y*sg;
 p=rx(p,E,e);
n=rx(n,vec3(0.),e);
 if(fy!=0.){
 float w=fy*aE.z*sg,c=cos(w),s=sin(w);
 vec3 d=p-E;
 p=E+vec3(d.x*c-d.z*s,d.y,d.x*s+d.z*c);
 n=vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c);
 } p=rx(p,S,a);
n=rx(n,vec3(0.),a);
 p=rz(p,S,o);
n=rz(n,vec3(0.),o);
 if(sg>0.&&(po>14.5&&po<15.5||po>8.5&&po<9.5)){
 float w=(po>12.?.62:.70)*aE.y,c=cos(w),s=sin(w);
 vec3 d=p-S;
 p=S+vec3(d.x*c-d.z*s,d.y,d.x*s+d.z*c);
 n=vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c);
 }} else if(kd==2.){
 vec3 K=vec3(0.,.49,.005),Hp=vec3(0.,.91,-.01);
 float e=kne*aE.z,a=leg*aE.y;
 if(wk>0.&&po<4.4&&p.y<.16){
 vec3 An=vec3(p.x,.085,-.03);
 float ft=smoothstep(.135,.075,p.y),fa=(ank-(leg+kne)*(1.-swk*.55))*ft;
 p=rx(p,An,fa);
 n=rx(n,vec3(0.),fa);
 } p=rx(p,K,e);
n=rx(n,vec3(0.),e);
 p=rx(p,Hp,a);
n=rx(n,vec3(0.),a);
} {
 float gt=step(po,4.4)*(1.-step(abs(po-1.),.5))+step(abs(po-9.),.5)+step(abs(po-15.),.5)+step(abs(po-18.),.5);
 gt=min(gt,1.)*wk;
 float lo=.80*(1.-cos(gA*s0));
 p.y+=gt*mix(-lo,.055*abs(s0)-.045,gR_);
 float tw=sin(ph)*gt, yy=kd==1.?1.38:p.y, w=mix(-.10,.13,smoothstep(.92,1.36,yy))*(kd==1.?1.:1.-smoothstep(1.44,1.52,yy))*smoothstep(.1,.85,yy)*mix(1.,1.5,gR_)*tw, c=cos(w),s=sin(w);
 p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);
 n=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
 p.x-=cos(ph)*.020*gt*(1.-gR_*.6)*smoothstep(0.,.9,p.y);
 p.z+=gt*(mix(.012,.10,gR_)+.03*(h11(fs*8.3)-.35))*smoothstep(.85,1.6,p.y);
 p.x+=std*shf*.028*smoothstep(0.,.95,p.y);
 } if(po>6.5&&po<7.5||po>16.5&&po<17.5)p.y-=.36;
 else if(po>19.5&&po<20.5||po>22.5&&po<23.5||po>24.5){
float q=po<21.?clamp(qf,0.,1.):1.,l=po<21.?1.1*q:1.25,m=po<21.?-.8*q:-.9;
p.y-=.42*(1.-cos(l))+.49*(1.-cos(m));
} else if(po>21.5&&po<22.5)p.y+=.07*sin(clamp(qf,0.,1.)*3.1416);
 p*=k;
 }