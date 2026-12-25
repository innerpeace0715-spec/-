(`{ vec3 c=vC; gR=vP.x; gMt=vP.y; gEm=vec3(0.); gAl=1.; int ty=int(vP.w+.5); float nz=texture2D(uNoise,vL.xz*.23+vL.y*.17).r;
#if !defined(PED) && !defined(CAR)
if(vT.x>-.5){ vec3 an=abs(vNl); vec2 w=an.y>.6?vL.xz:an.x>an.z?vec2(vL.z,vL.y):vL.xy; if(vT.x>15.5)w=vec2(atan(vNl.x,vNl.z)*.32,vL.y*.6); vec2 n; float tk=vT.z;
 #ifdef INR
 if(vT.x>4.5&&vT.x<5.5){ tk*=.16; float fw=fwidth(w.x)*90.; c*=1.+.035*sin(w.x*90.)*sin(w.y*70.+sin(w.x*22.))*(1.-smoothstep(.5,2.,fw)); }
 #endif
 vec4 t=txd(w,int(vT.x+.5),tk,n); c*=t.rgb; gR=mix(gR,t.a,tk); gUv=w; gNn=n; gBk=1.;
 #ifdef BLD
 if(ty==0)c*=mix(vec3(1.),v1*2.,.35)*(.86+.26*texture2D(uNoise,w*.03).r);
 #endif
} else
#endif
if(ty==0){ c*=.90+.2*nz; gEm=c*vP.z; }
#ifdef CAR
else if(ty==22){ c=vC; gR=.45; if(abs(vNl.z)>.6&&vU.y<=1.){ float cd=72.+mod(floor(v3.y+.5),8.); vec4 s=sgn(cd,clamp(vU,.01,.99)); c=s.rgb*.82; float ed=min(min(vU.x,1.-vU.x)*4.7,min(vU.y,1.-vU.y)); c*=mix(.25,1.,smoothstep(.02,.05,ed)); gEm=c*uNight*vD.x*.25; } }
else if(ty==1){ c=min(v1,vec3(.54)); int f=int(vB.x+.5), w=int(vB.y+.5); vec3 L=vL; float ax=abs(L.x),m=0.;
 if(w==1)m=step(abs(ax-.17),.10); else if(w==2){float s=L.y-(.62+.10*sin(L.z*1.6));m=step(abs(s),.07+.05*sin(L.z*1.6+1.))*step(.55,ax);} else if(w==3){float q=texture2D(uNoise,L.zy*.22+ax*.08).g;m=smoothstep(.50,.515,q);c=mix(c,c*.55,smoothstep(.40,.41,q)*(1.-m));} else if(w==4){vec2 q=vec2(L.z,L.y-.62);m=step(length(q*vec2(1.,1.15)),.27)*step(.6,ax);float r=step(abs(fract((L.z+L.y*.8)*.55)-.5),.10)*step(L.z,-.5);m=max(m,r);} else if(w==5)m=smoothstep(.25,-.35,L.z+.25*sin(L.y*4.)); else if(w==6){vec2 q=floor(L.zy*38.);m=.35+.35*mod(q.x+q.y,2.);gR=.25;} else if(w==7){float q=sin(L.z*9.+4.*texture2D(uNoise,L.zy*.35).g*6.+L.y*3.);m=smoothstep(.55,.62,q)*smoothstep(.1,.5,texture2D(uNoise,L.zy*.4).r+.2);} else if(w==8){vec2 q=L.zy*4.6;q.x+=mod(floor(q.y),2.)*.5;vec2 k=abs(fract(q)-.5);m=smoothstep(.40,.44,max(k.x,k.y))*smoothstep(1.4,-1.6,L.z);} else if(w==9){vec2 q=floor(vec2(L.z,L.y)*7.);m=mod(q.x+q.y,2.)*smoothstep(-.3,-1.1,L.z);} else if(w==10){m=step(.90,L.y+.12*sin(L.z));}  else if(w==11){float a=L.z*.9+L.y*1.4;m=step(.0,sin(a*3.1))*step(sin(a*3.1),.45)*step(.5,ax)+step(.8,sin(a*3.1+1.2))*step(.5,ax);}
 vec4 wX=vec4(0.);float wM=0.,wR=-1.;vec3 wE=vec3(0.);
 if(w>11){vec3 aN=abs(vNl);vec2 p=aN.y>.72?vec2(L.z,L.x):vec2(L.z,L.y);m=0.;
 if(w==12){vec2 q=p*5.2;q.y+=.45*sin(p.x*2.6);m=mod(floor(q.x)+floor(q.y),2.)*smoothstep(1.3,-1.5,L.z);}
 else if(w==13){float r=floor(p.y*30.),a=h11(r+3.),b=h11(r+71.);m=step(.42,a)*step(p.x,-2.2+4.*b)*step(-2.6+b,p.x);wX=vec4(mix(v2,v2*.45+vec3(.3,.12,.02),b),m*.95);m=0.;}
 else if(w==14){vec2 q=p*3.4,i=floor(q),f=fract(q)-.5;float r=h21(i+7.);f-=(vec2(h11(r*91.),h11(r*37.))-.5)*.45;float a=atan(f.y,f.x)+r*6.,s=length(f)/(.13+.17*r);m=step(s,.38+.62*pow(.5+.5*cos(a*5.),1.7))*step(.34,r)*smoothstep(1.9,.2,L.z);}
 else if(w==15){vec2 q=p*vec2(3.,5.2);float d=9.,k=0.;for(int j=0;j<3;j++){float rw=floor(q.y)-float(j)+1.;vec2 c=vec2(floor(q.x-mod(rw,2.)*.5)+.5+mod(rw,2.)*.5,rw);float e=length((q-c)*vec2(1.,.62));if(e<.52){d=e;break;}}k=floor(d*10.);vec3 z=k<1.?vec3(.55,.05,.04):k<2.?vec3(.75,.72,.62):k<3.?vec3(.02,.22,.18):k<4.?vec3(.75,.72,.62):vec3(.03,.10,.30);wX=vec4(z,step(d,.52)*smoothstep(1.02,.94,L.y));}
 else if(w==16){vec2 q=p*3.6;q.x+=.3*step(.5,fract(floor(q.y)*.5));vec2 i=floor(q),f=fract(q);float r=h21(i+2.);if(r>.55&&f.x>f.y)i+=41.;r=h21(i+5.);vec3 z=r<.17?vec3(.50,.08,.10):r<.34?vec3(.05,.18,.34):r<.5?vec3(.62,.42,.08):r<.67?vec3(.08,.28,.17):r<.83?vec3(.66,.60,.50):vec3(.42,.20,.36);float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y));wX=vec4(z*mix(.45,1.,smoothstep(.0,.05,e)),1.);wR=.5;}
 else if(w==17){float q=0.;for(int j=0;j<3;j++){float y0=.42+float(j)*.26,x=p.x*(1.5+float(j)*.3)+float(j)*1.7;float d=abs(p.y-y0-.07*abs(sin(x*2.2))-.03*sin(x*5.));q=max(q,step(d,.018)+step(abs(length(vec2(fract(x*.7)-.5,(p.y-y0-.05)*2.2))-.16),.03));}m=clamp(q,0.,1.);}
 else if(w==18){vec2 q=p*2.1,i=floor(q);float d1=9.,d2=9.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 c=i+vec2(float(a),float(b));vec2 o=c+vec2(h21(c),h21(c+31.));float d=length(q-o);if(d<d1){d2=d1;d1=d;}else d2=min(d2,d);}float g=1.-smoothstep(.02,.05,(d2-d1)+.03*(nz-.5));wX=vec4(mix(c*.35+vec3(.30,.30,.28),vec3(.62,.36,.07),g),1.);wM=g;wR=mix(.16,.24,g);}
 else if(w==19){float n=texture2D(uNoise,p*.16).r+.35*texture2D(uNoise,p*.5).g,s=sin(n*62.+p.x*2.);wX=vec4(mix(vec3(.10,.105,.12),vec3(.50,.52,.55),smoothstep(-.35,.45,s)),1.);wM=.9;wR=mix(.34,.18,step(0.,s));}
 else if(w==20){vec2 q=p*vec2(1.7,2.6);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q),e=min(f,1.-f);float sm=step(min(e.x/1.7,e.y/2.6),.010);vec2 g=vec2(min(e.x/1.7,.0+e.x/1.7),e.y/2.6);float rv=step(length(vec2(abs(g.x-.045),abs(mod(p.y*14.,1.)-.5)*.07)),.011)+step(length(vec2(abs(g.y-.04),abs(mod(p.x*14.,1.)-.5)*.07)),.011);vec3 z=c*(.62+.22*h21(floor(q)));wX=vec4(sm>.5?z*.18:mix(z,vec3(.45),clamp(rv,0.,1.)*.8),1.);wM=.55;wR=.42;}
 else if(w==21){vec2 q=p*1.9,i=floor(q),f=fract(q)-.5;float a=atan(f.y,f.x),d=length(f),t=.40+.05*sign(sin(a*14.+mod(i.x+i.y,2.)*3.14));m=step(d,t)*step(.20,d)+step(d,.11);m*=1.-step(.27,d)*step(d,.31);wX=vec4(v2*(.8+.4*step(.3,d)),m*smoothstep(1.7,.6,abs(L.z)));wM=m*.7;wR=.3;m=0.;}
 else if(w==22){vec2 q=p*7.,i=floor(q),f=fract(q)-.5;float r=h21(i);float ln=r<.4?step(abs(f.y),.06):r<.7?step(abs(f.x),.06):step(abs(f.x+f.y),.08);float nd=step(length(f),.17)*step(.62,h21(i+9.));float ch=step(.95,h21(floor(q*.34)+4.));ln=max(ln*(1.-ch),nd);wX=vec4(mix(vec3(.012,.055,.035),v2*.8+vec3(.02,.25,.12),ln),1.);wE=(v2*.4+vec3(.02,.55,.28))*ln*(.10+uNight*1.1)*(.55+.45*sin(uT*2.+i.x*.8+i.y));wR=.3;}
 else if(w==23){float g=0.;for(int j=0;j<3;j++){float y0=.45+.23*float(j);float z=0.,a=.13,x=p.x*2.+float(j)*13.;for(int k=0;k<4;k++){float ix=floor(x),fx=fract(x);z+=a*(mix(h11(ix+float(j)*7.),h11(ix+1.+float(j)*7.),fx)-.5)*2.;x*=2.3;a*=.55;}float d=abs(p.y-y0-z);g+=.010/(d+.006)*smoothstep(-2.6,-1.2,p.x);}g=clamp(g*.62,0.,1.6);wX=vec4(mix(c*.45,vec3(.55,.80,1.),clamp(g,0.,1.)),1.);wE=vec3(.18,.45,1.)*g*g*(.08+uNight*.7);}
 else if(w==24){float i=floor(p.x*5.5),h=.42+.52*h11(i+20.)*smoothstep(2.6,.4,abs(p.x));float b=step(L.y,h);vec2 q=vec2(fract(p.x*5.5)*5.,L.y*26.);vec2 id=vec2(floor(q.x)+i*7.,floor(q.y));float wn=step(.45,h21(id))*step(.2,fract(q.x))*step(.3,fract(q.y))*b*step(.24,L.y);wX=vec4(mix(mix(vec3(.10,.05,.18),vec3(.42,.16,.10),smoothstep(1.1,.5,L.y)),vec3(.012,.014,.025),b),1.);wX.rgb=mix(wX.rgb,vec3(.85,.62,.25),wn);wE=vec3(1.,.66,.25)*wn*(.05+uNight*.8);}
 else if(w==25){vec2 i=floor(p*9.);float r=texture2D(uNoise,i*.021).g*.6+h21(i)*.4;wX=vec4(r<.40?c*.45:r<.52?mix(c,v2,.5):r<.62?v2:c,1.);wR=.6;}
 else if(w==26){float s=step(.5,fract((p.x+p.y)*2.1));float b=step(L.y,.62)*step(.22,L.y);wX=vec4(mix(vec3(.02),vec3(.72,.46,.02),s),b);}
 else if(w==27){float y=abs(fract(p.y*1.25+.1)-.5),b=step(y,.27);vec2 q=vec2(p.x*11.+abs(y-.13)*16.,y*9.);float t=step(.36,fract(q.x))*step(.10,abs(fract(q.y)-.5));m=b*t*smoothstep(.30,.42,texture2D(uNoise,p*.6).r+.10);}
 else if(w==28){float y=p.y+.10*sin(p.x*1.6)+.05*sin(p.x*3.7+1.);float k=floor(y*9.),f=fract(y*9.);wX=vec4(mix(vec3(.60,.38,.18),vec3(.30,.13,.06),clamp(k/9.,0.,1.))*(.72+.4*f),1.);wR=.55;}
 else if(w==29){float n=texture2D(uNoise,p*.55).r*.6+texture2D(uNoise,p*1.9).g*.4;float t=smoothstep(.02,.06,n-.30-.42*L.y+.10*smoothstep(1.5,.2,abs(abs(L.z)-1.35)));wX=vec4(vec3(.17,.105,.055)*(.7+.6*n),t);wR=mix(.42,.95,t);}
 else if(w==30){float g=0.,hl=0.;for(int j=0;j<2;j++){vec2 q=p*(4.6+4.2*float(j)),i=floor(q),f=fract(q)-.5;float r=h21(i+float(j)*17.);f-=(vec2(h11(r*77.),h11(r*31.))-.5)*.5;float d=length(f*vec2(1.,.82))/(.10+.17*r);g=max(g,step(d,1.)*step(.35,r));hl=max(hl,step(length(f+vec2(.04,-.05)),.03+.02*r)*step(.35,r));}wX=vec4(mix(c*.62,mix(v2,vec3(.75),.35),hl),g);wR=mix(.42,.05,g);}
 else if(w==31){float v=dot(normalize(vNormal),normalize(vViewPosition));float a=v*5.+texture2D(uNoise,p*.12).r*6.;vec3 z=.5+.5*cos(a+vec3(0.,2.1,4.2));vec2 q=p*2.6,i=floor(q),f=fract(q)-.5;float r=h21(i);float d=length(f)-(.18+.26*r);wX=vec4(mix(c,z*.75,.62)+vec3(.35)*step(abs(d),.018),1.);wM=.35;wR=.12;}
 else if(w==32){float g=0.,r0=0.;for(int j=0;j<2;j++){vec2 q=p*(3.1+2.3*float(j)),i=floor(q),f=fract(q)-.5;float r=h21(i+float(j)*13.);f-=(vec2(h11(r*51.),h11(r*23.))-.5)*.5;float a=atan(f.y,f.x)+r*6.28;float d=length(f)/(.26*(.55+.45*r));float pe=.62+.38*abs(cos(a*2.5));pe-=.12*smoothstep(.9,1.,abs(cos(a*2.5)));if(d<pe&&r>.38){g=1.;r0=d;}}wX=vec4(mix(vec3(.80,.36,.44),vec3(.84,.68,.72),smoothstep(.05,.7,r0)),g);}
 else if(w==33){vec2 q=p*vec2(4.,4.);float hz=smoothstep(.62,.60,L.y);vec2 f=abs(fract(vec2(q.x/(1.+.0*q.y),q.y*1.6))-.5);float ln=max(smoothstep(.45,.49,f.x),smoothstep(.45,.49,f.y));float su=step(length(vec2(L.z+.4,(L.y-.86)*1.1)),.24)*step(.28,fract(L.y*17.));vec3 nn=mix(vec3(.85,.05,.55),vec3(.05,.65,.85),smoothstep(-2.,2.,L.z));wX=vec4(mix(vec3(.016,.010,.045),nn,ln*.8),1.);wX.rgb=mix(wX.rgb,vec3(.85,.30,.10),su*step(.5,ax));wE=(nn*ln+vec3(1.,.35,.12)*su*step(.5,ax))*(.12+uNight*1.2);}
 else if(w==34){vec2 q=p*3.3;vec2 s=vec2(q.x+q.y*.577,q.y*1.155),i=floor(s),f=fract(s);float t=step(1.,f.x+f.y);float r=h21(i+t*51.);float v=dot(normalize(vNormal),normalize(vViewPosition));vec3 z=.52+.48*cos(6.28*(r+v*1.3)+vec3(0.,2.1,4.2));float e=min(min(f.x,f.y),abs(1.-f.x-f.y));wX=vec4(z*mix(.35,.85,smoothstep(.0,.05,e))*(.6+.5*r),1.);wM=.7;wR=.16;}
 else if(w==35){float n=texture2D(uNoise,p*.11).r,n2=texture2D(uNoise,p*.31+.4).g;float b=exp(-pow((p.y-.62-.18*sin(p.x*.9)+(n-.5)*.5)*2.6,2.));vec3 z=vec3(.008,.008,.03)+b*n2*mix(vec3(.26,.07,.42),vec3(.06,.22,.50),n);vec2 q=p*24.,i=floor(q);float r=h21(i),s=step(.93-.05*b,r)*step(length(fract(q)-.5),.10+.22*h11(r*99.));z+=s*vec3(.85,.88,1.);wX=vec4(z,1.);wE=(z*.6+s)*(.05+uNight*.6);wR=.2;}
 else if(w==36){float n=.30*sin(p.y*9.+sin(p.y*21.)*.6)+.55*texture2D(uNoise,vec2(p.y*.9,p.x*.08)).r+.10*sin(p.y*33.);float f=L.z-(1.15-n*2.6);vec3 z=mix(vec3(.80,.56,.05),vec3(.62,.05,.01),smoothstep(.9,.0,f));z=mix(vec3(.02),z,step(.035,f));wX=vec4(z,step(0.,f)*step(L.y,1.02));}
 else if(w==37){vec2 q=p*vec2(6.,8.5);float rw=floor(q.y);vec2 best=vec2(0.);float d=9.;for(int j=1;j>=0;j--){float k=rw+float(j);float cx=floor(q.x-mod(k,2.)*.5)+.5+mod(k,2.)*.5;float e=length((q-vec2(cx,k+.05))*vec2(1.,.8));if(e<.62){d=e;best=vec2(cx,k);break;}}float r=h21(best);vec3 z=mix(c,v2,.25+.35*r);wX=vec4(z*mix(1.25,.28,smoothstep(.15,.62,d)),1.);wM=.55;wR=.26;}
 else if(w==38){float g=0.;for(int j=0;j<4;j++){float x=L.z+.55-float(j)*.23+(L.y-.6)*.75+.025*sin(L.y*17.+float(j)*3.);float t=.055*smoothstep(.55,.0,abs(L.y-.62-.03*float(j)));g=max(g,step(abs(x),t));}g*=step(.45,ax);wX=vec4(mix(vec3(.015),v2,.35*texture2D(uNoise,p*1.2).r),g);wR=mix(.42,.8,g);}
 }
 c=mix(c,v2,clamp(m,0.,1.)); c=mix(c,max(wX.rgb,vec3(0.)),clamp(wX.a,0.,1.)); gR=wR>=0.?wR:.42;gMt=wM;gCc=1.;gEm+=wE; { float vn_=abs(dot(normalize(vNormal),normalize(vViewPosition))); c*=.80*mix(.70,1.,smoothstep(.12,.80,L.y))*(.74+.26*vn_); } if(f==1){float s=texture2D(uNoise,L.xz*9.+L.y*7.).b;gMt=.55;gR=.30;c*=.8+.45*s;} else if(f==2){gR=.72;gCc=0.;} else if(f==3){float q=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.5);c=mix(c,c.gbr*.9+.1,q*.75);gMt=.35;} else if(f==4){gMt=1.;gR=.07;c=mix(vec3(.8),c,.35);}
 float dr=vB.z*smoothstep(1.1,.2,L.y)*(.4+.9*nz); c=mix(c,vec3(.20,.16,.12),clamp(dr,0.,.85)); gR=mix(gR,.9,clamp(dr,0.,1.)); float sc=smoothstep(.085,.02,abs(fract(L.y*8.+texture2D(uNoise,vec2(L.z*.16,L.y*.45+ax*.2)).g*6.)-.5))*smoothstep(.74-.26*vB.w,.80-.24*vB.w,texture2D(uNoise,vec2(L.z*.3+ax*.2,L.y*.9)).r)*step(.05,vB.w); c=mix(c,vec3(.30,.30,.31),sc*.7); gR=mix(gR,.7,sc); gCc*=(1.-clamp(dr*1.4,0.,1.))*(1.-sc); if(!gl_FrontFacing){c=vec3(.10,.098,.095);gR=.95;gMt=0.;} }
else if(ty==2){ gR=.05; c=vec3(.012,.015,.018); gAl=mix(.30,.94,vD.z); if(vB.w>.55){float k=texture2D(uNoise,vL.xy*.9+vL.z*.6).b; vec2 q=vL.xy*3.+vL.z*2.; float cr=smoothstep(.02,.0,abs(fract(texture2D(uNoise,q*.12).g*6.)-.5)-.0); c+=cr*.35;gAl=max(gAl,cr*.8);} }
else if(ty==5){ float r=length(fract(vL.xy*vec2(13.,15.))-.5); float g=.5+.5*sin(vL.y*150.); if(vP.z>.5){gEm=vC*(vD.x*2.4+.10);c=vC*.75;} else {gEm=vC*vD.x*3.2;c=vC*mix(.16,.62,smoothstep(.46,.30,r))*(.8+.35*g);gMt=.55;} gR=.07; }
else if(ty==6){ float b=smoothstep(.10,.22,abs(fract(vL.y*26.)-.5)); float q=smoothstep(.06,.14,abs(fract(vL.x*30.)-.5)); c=vec3(.23,.006,.008)*(.45+.55*b)*(.75+.25*q); gEm=vec3(.75,.012,.010)*(vD.x*.45*(.25+.75*uNight)+vD.y*1.0)*(.35+.65*b); gR=.10; }
else if(ty==13){ c=v1; gR=.30; gMt=.75; }
else if(ty==9){ gEm=vC*vD.w*3.; c=vec3(.03); }
#else
else if(ty==1){ c=v1;
 #ifdef PED
 int w=int(vB.y+.5); float y=vL.y; if(w==1)c=mix(c,v2*.6+.25,step(.5,fract(y*13.))); else if(w==2){float a=step(.5,fract(vL.x*11.)),b=step(.5,fract(y*11.));c*=.62+.38*(a+b)*.5+.15*a*b;} else if(w==3)c=mix(c,vec3(.85),step(length(vec2(vL.x-.078,(y-1.285)*1.1)),.017)*step(0.,vL.z)); else if(w==4)c=mix(c,c*.45,step(1.24,y)); else if(w==5)c=mix(c,vec3(.75,.72,.68),step(abs(y-1.18),.035)); { vec2 wv=vec2(vL.x+vL.z,y)*420.; float fw=fwidth(wv.x)+fwidth(wv.y); float wq=(sin(wv.x)*sin(wv.y))*(1.-smoothstep(.6,2.,fw)); c*=(.88+.20*nz)*(1.+.10*wq); gR=.86; }
 #else
 c*=.82+.3*nz;
 #ifndef BLD
 if(vB.y>49.5&&vB.y<59.5){ int k=int(vB.y+.5); vec2 p=vL.zy*vec2(1.,1.)+vec2(0.,vL.x*.6); float m=0.; gR=.38;
  if(k==51){float n=texture2D(uNoise,p*1.6).r*.6+texture2D(uNoise,p*3.7).g*.4;m=smoothstep(.47,.49,n);c=mix(c,c*.55+vec3(.03,.02,0.),smoothstep(.40,.42,n)*(1.-m));}
  else if(k==52){vec2 i=floor(p*110.);float r=texture2D(uNoise,i*.017).g*.55+h21(i)*.45;m=step(.56,r);c=mix(c,c*.6,step(.44,r)*(1.-m));}
  else if(k==53){m=smoothstep(.45,.55,sin(p.x*62.+9.*texture2D(uNoise,p*1.4).g*5.+p.y*30.));}
  else if(k==54){float d=abs(fract(p.y*14.+.35*sin(p.x*26.)+.5)-.5);m=step(d,.10)+step(.90,h21(floor(p*130.)))*step(d,.24);}
  else if(k==55){vec2 q=p*26.,i=floor(q),f=fract(q)-.5;float r=h21(i);f-=(vec2(h11(r*51.),h11(r*23.))-.5)*.5;float a=atan(f.y,f.x)+r*6.;m=step(length(f)/.3,.6+.4*abs(cos(a*2.5)))*step(.45,r);}
  else if(k==56){float a=sin(p.x*70.+3.*sin(p.y*90.))*sin(p.y*95.+3.*sin(p.x*60.));m=smoothstep(.06,.0,abs(a)-.05)*.75;gMt=1.;gR=.20;c*=1.25;}
  else if(k==57){vec2 q=p*46.,i=floor(q),f=fract(q)-.5;float r=h21(i);float l=r<.45?step(abs(f.y),.09):r<.8?step(abs(f.x),.09):step(length(f),.24);m=l;gEm=v2*l*(.5+.5*sin(uT*3.+i.x*.4))*1.1;}
  else if(k==58){float n=texture2D(uNoise,p*1.3).r,n2=texture2D(uNoise,p*4.1).g;c=mix(c*.5,v2,smoothstep(.45,.75,n*n2*1.9));float s=step(.95,h21(floor(p*230.)));gEm=vec3(.8,.85,1.)*s*.7;c+=s;}
  c=mix(c,v2,clamp(m,0.,1.)); }
 #endif
 #endif
}
else if(ty==2){ gR=.06; gMt=.3; c=vec3(.045,.06,.07);
 #ifdef BLD
 if(vL.y<5.2&&abs(vNl.y)<.5&&vU.y<3.95){ vec2 u=vec2((vU.x+floor(v3.x*813.)*4.)/16.,vU.y/4.); vec4 t=texture(uFA,vec3(u,6.)); vec2 n=texture(uFN,vec3(u,6.)).rg*2.-1.; float g=1.-smoothstep(.05,.15,t.a); float op=step(h11(floor(vU.x/4.+v3.x*51.)),mix(.93,.55,uNight)); c=mix(t.rgb,mix(t.rgb*.42,vec3(.20,.24,.26),.20),g); gEm=t.rgb*g*(.10+uNight*.85*op); gR=mix(t.a,.05,g); gMt=mix(0.,.28,g); gUv=vU; gNn=n; gBk=1.; }
 else if(vL.y>5.2){ float ps=smoothstep(.03,.015,abs(fract(vU.x/1.2)-.5)*1.2); c=mix(vec3(.10,.135,.145),vec3(.5),ps); gMt=.25; gR=mix(.08,.4,ps); }
 #endif
 }
else if(ty==5||ty==6){ c=vC*.8; gEm=vC*.3*uNight; }
else if(ty==9){ gEm=vC*vD.w*6.; c=vec3(.04); }
else if(ty==13){ gMt=.8; gR=.3; }
#endif

#ifdef BLD
else if(ty==3){ float sd=fract(v3.x*917.13); vec2 cs; float ly; if(vV<.5){cs=vec2(1.55,3.9);ly=sd<.55?0.:5.;} else if(vV<1.5){cs=vec2(3.2,3.6);ly=1.;} else if(vV<2.5){cs=vec2(2.9,3.3);ly=sd<.42?4.:2.;} else {cs=vec2(3.5,2.85);ly=3.;}
 vec2 fs=vV<.5?vec2(8.,4.):vec2(4.),w=vU+cs*floor(vec2(sd*7.,sd*13.)); vec2 u=w/(cs*fs); vec4 t=texture(uFA,vec3(u,ly)); vec2 n=texture(uFN,vec3(u,ly)).rg*2.-1.; float g=1.-smoothstep(.05,.15,t.a); vec2 id=floor(vU/cs); float r=h21(id+sd*91.),fw=max(fwidth(vU.x/cs.x),fwidth(vU.y/cs.y));
 vec3 tint=ly>3.5&&ly<4.5?mix(vec3(1.),v1*2.,.25):mix(vec3(1.),v1*2.,.9); vec3 wall=t.rgb*tint*(.90+.18*texture2D(uNoise,vU*.021).r); float curt=vV<.5?1.:0.;
 float lit=step(1.-(curt>.5?.30:.40)*smoothstep(.15,.8,uNight),h21(id*2.3+sd*77.+floor(uT*.004))); vec3 lc=mix(vec3(1.,.76,.48),vec3(.88,.94,1.),step(curt>.5?.30:.75,h21(id+sd*31.))); gEm=t.rgb*lc*lit*g*uNight*(.75+.75*r);
 vec3 inn=t.rgb*(.30+.10*r); c=mix(wall,mix(inn,vec3(.26,.31,.35),curt>.5?.42:.24),g); gR=mix(t.a,.05,g); gMt=mix(curt*.25*smoothstep(.5,.2,t.a),curt>.5?.62:.34,g); gUv=w; gNn=n+g*(vec2(h21(id+7.),h21(id+13.))-.5)*.035*(1.-smoothstep(.3,1.5,fw)); gBk=1.; }
#else
else if(ty==3){ c=vec3(.3); }
#endif
else if(ty==4){ float cd=floor(vU.x*.5+.001); vec2 u=vec2(vU.x-cd*2.-.5,vU.y); if(vV>.5){c=vec3(.02);gEm=vec3(.022,.045,.058)+vec3(.03,.11,.13)*step(.86,fract(vL.y*46.))*step(.35,h11(floor(vL.y*46.)));gR=.2;} else if(cd>399.5){ float k=mod(cd-400.,8.),n=texture2D(uNoise,u*.6+cd*.137).r,n2=texture2D(uNoise,u*vec2(1.7,2.6)+cd*.31).g; vec3 p; if(k<.5){ p=mix(vec3(.93,.80,.62),vec3(.55,.68,.76),u.y); for(int i=0;i<4;i++){float f=float(i);float hh=.66-f*.15+.12*(texture2D(uNoise,vec2(u.x*.35+f*.23+cd*.07,.3+f*.11)).r-.5)*3.; p=mix(p,mix(vec3(.60,.70,.73),vec3(.12,.24,.24),f/3.),smoothstep(hh+.006,hh-.006,u.y));} p=mix(p,vec3(1.,.93,.78),smoothstep(.066,.06,length((u-vec2(.72,.78))*vec2(1.7,1.)))); } else if(k<1.5){ float hz=.45; p=mix(vec3(.96,.70,.45),vec3(.33,.45,.60),smoothstep(hz,1.,u.y)); vec3 se=mix(vec3(.10,.24,.32),vec3(.36,.46,.50),u.y/hz); float gl=smoothstep(.16,.0,abs(u.x-.5)/(1.2-u.y*1.4))*step(.45,texture2D(uNoise,vec2(u.x*.7,u.y*4.)).r); se=mix(se,vec3(1.,.78,.50),gl*.8); p=mix(se,p,smoothstep(hz-.003,hz+.003,u.y)); p=mix(p,vec3(1.,.90,.68),smoothstep(.085,.075,length((u-vec2(.5,hz+.05))*vec2(1.7,1.)))*step(hz,u.y)); } else if(k<2.5){ p=vec3(.92,.89,.82); p=mix(p,vec3(.75,.33,.22),step(length((u-vec2(.34,.6))*vec2(1.6,1.)),.24)); p=mix(p,vec3(.16,.27,.33),step(.52,u.x)*step(u.x,.86)*step(.16,u.y)*step(u.y,.62)); p=mix(p,vec3(.86,.67,.32),step(length((u-vec2(.62,.3))*vec2(1.6,1.)),.16)*step(u.y,.3)); p=mix(p,vec3(.16,.15,.14),step(abs(u.y-.5-(u.x-.5)*.35),.004)); } else if(k<3.5){ float f=sin((u.y+n*.5)*18.+sin(u.x*5.+cd)*2.); p=mix(vec3(.14,.26,.30),vec3(.82,.79,.70),smoothstep(-.2,.9,f)); p=mix(p,vec3(.78,.50,.28),smoothstep(.93,1.,f)); } else if(k<4.5){ p=vec3(.94,.92,.86); for(int i=0;i<7;i++){float f=float(i);vec2 q=u-vec2(.5,.12);q.x*=1.5;float a=(f-3.)*.30;q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));float w=.055*sin(clamp((q.y-.12)/.55,0.,1.)*3.14);p=mix(p,mix(vec3(.22,.38,.28),vec3(.42,.55,.36),fract(f*.37)),step(abs(q.x),w)*step(.12,q.y)*step(q.y,.67));p=mix(p,vec3(.25,.33,.24),step(abs(q.x),.0025)*step(0.,q.y)*step(q.y,.6));} } else if(k<5.5){ p=mix(vec3(.07,.10,.17),vec3(.17,.22,.31),1.-u.y); p=mix(p,vec3(.95,.92,.80),smoothstep(.15,.14,length((u-vec2(.66,.68))*vec2(1.6,1.)))); p=mix(p,vec3(.03,.05,.07),step(u.y,.20+.10*(texture2D(uNoise,vec2(u.x*.5,.2)).r-.3)*2.)); p+=step(.992,h21(floor(u*vec2(90.,60.))))*step(.4,u.y)*.6; } else if(k<6.5){ vec2 q=floor(u*vec2(6.,4.)),fq=fract(u*vec2(6.,4.)); float r=h21(q+cd); p=r<.3?vec3(.86,.80,.68):r<.55?vec3(.30,.45,.45):r<.75?vec3(.76,.45,.30):vec3(.20,.24,.28); if(h21(q+3.7)>.5)p=mix(p,vec3(.92,.87,.76),step(length(fq-step(.5,h21(q+9.))),.8)*.85); } else { p=mix(vec3(.80,.86,.86),vec3(.35,.55,.60),smoothstep(.2,.9,u.y+n*.3)); p=mix(p,vec3(.93,.72,.66),smoothstep(.52,.70,n2)*step(.25,u.y)); p=mix(p,vec3(.34,.26,.22),smoothstep(.012,.0,abs(u.x-.42-.10*sin(u.y*5.))-.006)*step(u.y,.85)); } p*=.90+.16*texture2D(uNoise,u*3.5).b; c=p*.82; gEm=vec3(0.); gR=.75; } else if(cd<.5&&u.x<-.2){c=vec3(.85,.7,.2);gEm=c*(.15+uNight*.9);} else { if(cd>199.5&&cd<200.5){cd=max(200.,floor(vB.z+.5));if(cd>367.)cd=200.+mod(cd,${Dg.length}.);} else if(cd>=100.&&cd<140.)cd=100.+mod(cd-100.+floor(v3.x*997.),40.); else if(cd>=150.&&cd<200.)cd=150.+mod(cd-150.+floor(v3.x*997.),20.); vec4 s=sgn(cd,clamp(u,0.01,.99)); c=s.rgb*.85; gEm=s.rgb*(uNight*.42+.02); gR=.45; } }
else if(ty==7){ float i=floor(vU.x+.01); float st=vB.x; float on=(st<.5&&i>1.5&&i<2.5)?1.:(st>.5&&st<1.5&&i>.5&&i<1.5)?1.:(st>1.5&&st<2.5&&i<.5)?1.:(i>2.5&&i<3.5&&vB.y>1.5&&vB.y<2.5)?1.:(i>3.5&&(vB.y<.5||(vB.y<1.5&&fract(uT*1.4)<.6)))?1.:0.; if(i>1.5&&i<2.5&&st>.5)on=0.; vec3 k=i<.5||(i>2.5&&i<3.5)?vec3(1.,.06,.03):i<1.5?vec3(1.,.55,.03):vec3(.05,1.,.35); c=k*.10; gEm=k*on*3.; }
else if(ty==8){ gEm=vC*.95; }
else if(ty==18){ gEm=vC*uNight*2.6; c=vC*.5; }
else if(ty==10){ c=v2*(.85+.25*nz);
 #ifdef PED
 { float tw=texture2D(uNoise,vL.xy*vec2(9.,1.6)+vL.z*3.).g; float bl=step(v2.r*1.25,v2.b); c*=1.+bl*((tw-.5)*.5+.28*smoothstep(.08,.0,abs(vL.y-.62))-.10); c*=1.-.30*smoothstep(.0035,.0015,abs(abs(vL.x)-.012-.0))*smoothstep(.80,.84,vL.y)*step(.0,vL.z)*0.; }
 #endif
}
else if(ty==11){ c=v3*(.94+.12*nz);
 #ifdef PED
 vec4 fm=vU.x<-.0005?vec4(vec3(.625),1.):texture2D(uFace,vU); float s0=smoothstep(.36,.56,dot(v3,vec3(.33))); vec3 sk=pow(v3,mix(vec3(1.,1.04,1.10),vec3(1.,1.11,1.30),s0))*mix(.96,.93,s0); sk*=1.-.16*smoothstep(.55,.95,dot(v3,vec3(.33))); sk*=1.-.30*exp(-pow((vL.y-1.527)/.026,2.))*smoothstep(.055,.02,abs(vL.x))*smoothstep(-.02,.05,vL.z)*smoothstep(.104,.066,vL.z); vec3 rt=fm.rgb*1.6; rt*=rt; float lum=dot(v3,vec3(.33)); c=sk*mix(vec3(1.),rt,vec3(1.)); vec3 hc=up(vB.x); c=mix(c,hc*.62+c*.05,(1.-fm.a)); float lp=clamp((rt.r-rt.g)*1.6,0.,1.); c=max(mix(vec3(dot(c,vec3(.3,.59,.11))),c,mix(1.0,1.08,s0)),0.); gR=mix(.46,.27,lp); float rm=1.-abs(dot(normalize(vViewPosition),normalize(vNormal))); gEm=c*vec3(.075,.026,.017)*rm*rm*(1.-uNight)*vAo;
 #endif
}
else if(ty==12){ c=vC.x<0.?vC:up(vB.x);
 #ifdef PED
 { vec4 h=texture2D(uHair,vU); vec2 dx=dFdx(vU)*2048.,dy=dFdy(vU)*2048.; float ml=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); float al=h.a*(1.+ml*.30); gAl=smoothstep(.22,.72,al); if(gAl<.06)discard; float l=h.r*2.; l*=l; vec3 hc=up(vB.x); l=min(l,2.2); hc*=vec3(1.06,1.,.88); { float lg=step(.5,vU.x)*step(vU.x,.75)*step(.3334,vU.y)*step(vU.y,.6666); vec3 an=abs(vNl); float sc=an.z>max(an.x,an.y*.8)?vL.x:vL.z; float st=texture2D(uNoise,vec2(sc*9.,vL.y*.35)).r*.6+texture2D(uNoise,vec2(sc*31.,vL.y*.8+.3)).r*.4; float fd=1.-smoothstep(.0006,.0030,fwidth(sc)); l=mix(l,l*clamp((st-.5)*2.6+1.,.35,1.9),lg*fd); } c=hc*(.42+.62*l); c+=(hc*.55+vec3(.012,.010,.009))*exp(-pow((vNl.y-.52)/.17,2.))*smoothstep(.5,1.6,l)*.75; vec3 Vv=normalize(cameraPosition-vWp),Hh=normalize(uSun+Vv); float nh=max(dot(normalize(vNl*vec3(1.,.55,1.)),Hh),0.); gEm=(hc*.45+vec3(.014))*pow(nh,14.)*smoothstep(.5,2.2,l)*(1.-uNight)*vAo; gR=.88; }
 #endif
}
else if(ty==14){ vec4 lf=texture2D(uLeaf,vU); vec2 dx=dFdx(vU)*2048.,dy=dFdy(vU)*2048.; float ml=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); float al=lf.a*(1.+ml*.28); al=clamp((al-.42)/max(fwidth(al),.02)+.5,0.,1.); if(al<.06)discard; gAl=al; c=lf.rgb*mix(vec3(1.),v1/vec3(.18,.262,.062),.65)*(.86+.28*nz); gR=.72; float bk=pow(max(dot(normalize(vWp-cameraPosition),uSun),0.),3.)*(1.-uNight); gEm=c*vec3(1.1,1.25,.5)*bk*.55; c=mix(c,vec3(.80,.84,.90),v3.y*smoothstep(.25,.7,vNl.y*.5+.35+lf.g*.3)); }
else if(ty==21){ gR=.07;
 #ifdef PED
 float fs=vD.z; vec4 fr=vec4(h11(fs*5.3+1.),h11(fs*9.1+2.),h11(fs*2.7+3.),h11(fs*17.3+4.)); float tk=floor(uT*.55+fs); vec2 g=vU-vec2((h11(tk)-.5)*.16,(h11(tk+7.)-.5)*.07); float l=length(g),px=fwidth(l)+.004; c=vec3(.52,.49,.47); c=mix(c,vec3(.44,.26,.23),smoothstep(.55,1.,abs(vU.x))*.5); vec3 lt=fs>350.&&fr.w>.45?(fr.y>.5?vec3(.10,.17,.23):vec3(.12,.15,.07)):mix(vec3(.150,.070,.030),vec3(.062,.030,.016),fr.x); float an=atan(g.y,g.x); lt*=.75+.5*texture2D(uNoise,vec2(an*.8,l*.5)).r; lt*=1.+.9*smoothstep(.15,-.35,g.y); c=mix(c,lt,1.-smoothstep(.50-px,.50+px,l)); c=mix(c,c*.25,(1.-smoothstep(.0,.07,abs(l-.49)))*.8); c=mix(c,vec3(.004),1.-smoothstep(.185-px,.185+px,l)); c*=mix(1.,.40,smoothstep(.10,.50,vU.y))*mix(1.,.72,smoothstep(-.30,-.55,vU.y)); c=mix(c,vec3(1.),max(1.-smoothstep(.075,.075+px,length(vU-vec2(.17,.21))),.55*(1.-smoothstep(.035,.035+px,length(vU-vec2(-.17,-.16)))))*.90*(1.-.92*smoothstep(.06,.30,px))*(1.-uNight*.7)); c*=1.-.34*smoothstep(.10,.45,px); gR=mix(.07,.62,smoothstep(.05,.35,px));
 #endif
}
else if(ty==15&&vT.x<-.5){ vec2 q=vL.xz*1.6; vec2 k=abs(fract(q)-.5); float ln=smoothstep(.485,.5,max(k.x,k.y))*(1.-smoothstep(.2,.8,fwidth(q.x))); c=mix(c*(.94+.10*h21(floor(q))),c*.72,ln); }
else if(ty==16&&vT.x<-.5){ vec2 q=vU*vec2(4.6,13.); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float fa=1.-smoothstep(.3,1.,fwidth(q.y)); float mo=1.-step(.05,f.x)*step(.13,f.y); c=mix(c*(.78+.44*h21(floor(q))),vec3(.50,.47,.43),mo*.75*fa); c*=.85+.25*nz; }
else if(ty==17&&vT.x<-.5){ float a=abs(vNl.y)>.6?vL.x:vL.y; float ln=abs(vNl.y)>.6?vL.z:(abs(vNl.x)>.6?vL.z:vL.x); float pl=floor(a*7.); float gr=texture2D(uNoise,vec2(ln*.12+pl*.37,a*2.3)).r; c*=(.72+.5*gr)*(.88+.24*h11(pl+3.)); c*=1.-.4*smoothstep(.04,.0,fract(a*7.))*(1.-smoothstep(.2,.8,fwidth(a*7.))); gR=.5; }
else if(ty==19){ c=vec3(.5,.6,.62); gR=.03; gAl=.16; }
else if(ty==20){ vec2 q=vV<.5?vU*vec2(8.5,3.6):vU*vec2(9.,3.2); vec2 id=floor(q),f=fract(q); float r=h21(id+floor(vL.xz.x*3.)); float pr=h21(vec2(floor(id.x*.34)+floor(vL.xz.x*3.),id.y)+3.); vec3 k=pr<.16?vec3(.50,.06,.05):pr<.30?vec3(.66,.42,.10):pr<.44?vec3(.12,.27,.13):pr<.56?vec3(.10,.17,.34):pr<.70?vec3(.66,.62,.54):pr<.82?vec3(.60,.25,.08):pr<.92?vec3(.25,.13,.07):vec3(.60,.40,.40); k*=.72+.4*h21(id+5.); float bt=step(.5,fract(pr*7.)),wx=abs(f.x-.5),tp=.72+.16*fract(pr*13.); float hw=mix(.44,mix(.34,.13,smoothstep(tp-.22,tp-.12,f.y)),bt); float ed=smoothstep(hw+.03,hw-.02,wx)*step(f.y,tp)*step(.04,f.y); vec3 lb=mix(k,vec3(.74,.72,.66),step(abs(f.y-.36),.12)*step(.35,fract(pr*5.))); lb=mix(lb,k*.45,step(abs(f.y-.36),.03)*step(.35,fract(pr*5.))*step(wx,.24)); lb=mix(lb,vec3(.7),bt*step(tp-.06,f.y)); lb*=.70+.42*sqrt(max(0.,1.-wx*wx*5.)); c=mix(vec3(.045),lb,ed); c=mix(c,vec3(.55),step(f.y,.04)); if(vV>.5){gEm=c*.55+vec3(.03,.035,.04);gR=.12;} }
#ifdef BLD
if(vNl.y>.9&&vL.y>5.&&(ty==0||ty==16)){ float g=texture2D(uNoise,vL.xz*.05).r*.6+texture2D(uNoise,vL.xz*.4).g*.4; c=mix(c,vec3(.27,.27,.26),.55)*(.62+.5*g); }
if(uSnow>0.||v3.y>0.){float s=max(uSnow,v3.y)*smoothstep(.55,.85,vNl.y);c=mix(c,vec3(.88,.91,.95),s);gR=mix(gR,.9,s);} 
#endif
#ifdef PED
c*=mix(.40,1.,vAo);
#endif
#ifdef CAR
if(ty!=2)c*=mix(.16,1.,vAo)*mix(.62,1.,smoothstep(-.75,.35,vNl.y));
if(!gl_FrontFacing&&ty!=2){c=vec3(.075,.073,.07);gR=.95;gMt=0.;gEm=vec3(0.);}
#endif
gR=mix(gR,gR*.55,uWet*step(.3,vNl.y)); c*=1.-.25*uWet*step(.3,vNl.y);
diffuseColor.rgb=c; diffuseColor.a=gAl; }`)