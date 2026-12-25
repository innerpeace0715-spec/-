//@a1
await X.at(4300,5900,40,430,{cl:.55,nocar:0});await X.cam(260,-420,120,-500,700,-10,52)
//@a2
const J=x('se').jian;await X.at(J.x+Math.sin(J.h)*3.2,J.z+Math.cos(J.h)*3.2,J.y,1090,{h:J.h});X.kart(0,.4,1.2,'#d8412f','#f1f1ee',0);X.ped('jian',.2,-.75,.2,5,{fph:.3});X.ped('doyun',1.45,.2,-1.5,3,{ph:1});await X.cam(1.6,4.1,1.35,.45,-.2,.85,40)
//@a3
const ap=x('En')[0];await X.at(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1,880,{cl:.2});for(let i=-14;i<30;i++)X.box(1,.14,.5,i%2?'#c8281e':'#f4f4f0',-4.6,i*1,.05,Math.PI/2);for(let i=-6;i<16;i++)for(let j=0;j<2;j++)X.cyl(.34,.3,j?'#f4f4f0':'#15171a',-6.4,i*.9,.2+j*.32);X.kart(-1.1,0,.03,'#d8412f','#fff','doyun');X.kart(1.0,.9,-.04,'#2257c4','#ffd23a','harin');X.kart(.2,-6,.0,'#2b9a5a','#fff',77);await X.cam(.4,4.3,.72,-.05,-.6,.7,46,.05)
//@a4
const ap=x('En')[0];await X.at(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1,880,{cl:.2});for(let i=-6;i<16;i++)for(let j=0;j<3;j++)X.cyl(.34,.3,j%2?'#f4f4f0':'#c8281e',-4.4,i*.9-6,.2+j*.32);X.kart(0,0,0,'#d8412f','#fff','doyun');await X.cam(.95,1.5,1.12,-.05,-.1,.98,30,-.10)
//@a5
const ap=x('En')[0];await X.at(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1,880,{cl:.2});for(let i=-9;i<12;i++)for(let j=0;j<3;j++){const r=Math.abs(i)<3?.9*Math.random():0;X.cyl(.36,.32,(i+j)%2?'#f4f4f0':'#c8281e',-3.6-r,i*.86+(r?Math.random():0),.2+j*.34+r*.9,r?{rx:Math.random()*2,rz:Math.random()}:{})}const g=X.kart(-2.7,0,-1.25,'#d8412f','#fff',0);g.rotation.z=.42;g.position.y+=.35;const q=X.ped('doyun',-1.2,.5,-1.2,31,{ph:.22});X.kart(2.6,2.6,.5,'#2257c4','#ffd23a','harin');for(let i=0;i<26;i++)X.box(.12+Math.random()*.3,.05,.1+Math.random()*.2,['#d8412f','#fff','#22262b'][i%3],-2.6+Math.random()*3.4,-1.6+Math.random()*3.6,.2+Math.random()*1.7,Math.random()*3);for(let i=0;i<14;i++){const m=X.cyl(.5+Math.random()*.6,.5,'#cfc8ba',-3+Math.random()*2.2,-1.5+Math.random()*3,.3+Math.random()*1.3,{m:{transparent:true,opacity:.28}})}await X.cam(3.4,4.2,1.7,-1.8,-.1,.7,44,.09)
//@b1
const ap=x('En')[0];await X.at(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1,1088,{cl:.4});X.ped('harin',0,0,.4,7,{});X.D[0].p.y-=.42;X.D[0]._y=X.D[0].p.y;X.ped('doyun',-1.5,-1.5,2.4,0,{});X.kart(2.2,-1.6,1.9,'#2257c4','#ffd23a',0);for(let i=-4;i<6;i++)for(let j=0;j<2;j++)X.cyl(.34,.3,(i+j)%2?'#f4f4f0':'#c8281e',i*.9-2,-4.4,.2+j*.32);await X.cam(1.2,2.7,.95,-.3,-.5,.75,42)
//@b2
const m=x('se').minseok;await X.at(m.x+Math.sin(m.h)*1.5,m.z+Math.cos(m.h)*1.5,m.y,1230,{h:m.h});X.ped('minseok',0,0,.25,6,{});await X.cam(.9,1.7,1.6,0,-.1,1.34,38,.04)
//@b3
const t=x('se').taesik;await X.at(t.x+Math.sin(t.h)*7,t.z+Math.cos(t.h)*7,t.y,1172,{h:t.h});X.car('car_trk',-2.6,-1,.15,'#eceae2');for(let i=0;i<7;i++)X.box(.62,.5,.5,'#d9d4c4',.2+(i%3)*.68,-.7-((i/3)|0)*.1,.26+((i/3)|0)*.52,.05*i);X.ped('taesik',1.15,.75,-.2,1,{});X.ped(41,2.6,.2,-1.2,4,{});await X.cam(2.2,3.9,1.5,.5,-.7,1.0,42)
//@b4
await X.at(1980,4480,8,395,{cl:.6,h:.6});X.ped('doyun',0,0,Math.PI+.1,0,{ph:1.2,am:.45});X.box(.40,.56,.24,'#2b3a40',.42,.02,.36);X.box(.03,.42,.03,'#8b9298',.42,.02,.82);await X.cam(.9,3.3,1.5,-.2,-3,1.35,46)
//@c1
const e=x('yi').filter(e=>e.c===0&&!e.el&&Math.hypot(e.P[0]-875,e.P[2]-1125)<1600).sort((a,b)=>b.len-a.len)[0],q=x('te')(e,e.len*.5,-3,{});await X.at(q.x,q.z,q.y,1168,{rain:.9,cl:.95,h:q.h});const c=X.car('car_mcu',0,0,0,'#c8432e');c.lit=1;const w=X.ped('doyun',0,-.12,0,26,{});w.p.y+=-.02;w._y=w.p.y;X.box(.46,.42,.42,'#e9e4d6',0,-.62,1.02);await X.cam(1.7,2.9,1.15,0,0,.9,42,-.05)
//@c2
const s=x('se').sunja;await X.at(s.x+Math.sin(s.h)*1.7,s.z+Math.cos(s.h)*1.7,s.y,740,{h:s.h});X.ped('sunja',0,0,.2,4,{});await X.cam(.7,1.75,1.5,.1,0,1.3,40)
//@c3
await X.at(1980,4480,8,1100,{cl:.4,h:.6});X.ped('doyun',0,0,.35,6,{});await X.cam(.75,1.35,1.6,.05,0,1.42,34)
//@c4
const e=x('yi')[4791],q=x('te')(e,e.len*.4,-10,{});await X.at(q.x,q.z,q.y,360,{h:q.h,cl:.5,nocar:0});const c=X.car('car_van',0,0,0,'#2f6a86');await X.cam(-5.5,-9,2.6,3,26,2.4,50)
//@d1
await X.at(875,1125,8,470,{cl:.25,nocar:0,crowd:.5});X.ped('doyun',0,0,Math.PI-.2,0,{ph:.4,am:.3});X.box(.40,.56,.24,'#2b3a40',.45,.05,.36);X.box(.03,.42,.03,'#8b9298',.45,.05,.82);await X.cam(1.0,3.6,1.2,-.8,-10,3.4,52)
//@d2
const J=x('se').jian;await X.at(J.x+Math.sin(J.h)*3.6,J.z+Math.cos(J.h)*3.6,J.y,560,{h:J.h});const c=X.car('car_hat',-.9,-.3,.9,'#3f6b8a');X.ped('jian',1.25,.6,-1.3,5,{fph:.6});await X.cam(2.6,4.6,1.5,-.1,0,.8,42)
//@d3
const ap=x('En')[0];await X.at(ap.x,(ap.z0+ap.z1)/2-1200,ap.h+1,1050,{cl:.35});['sunja','sera','jian','haneul','harin','mujin'].forEach((k,i)=>X.ped(k,(i-2.5)*.66,-Math.abs(i-2.5)*.16,-(i-2.5)*.08,[0,3,0,3,0,0][i],{ph:i}));await X.cam(0,4.4,1.45,0,0,1.18,33)
//@d4
await X.at(1980,4480,8,415,{cl:.3,h:.6});const c=X.car('car_hat',1.5,-1.2,2.6,'#3f6b8a');X.ped('doyun',-.5,.1,.5,3,{ph:.6});await X.cam(-1.3,3.0,1.45,.4,-.4,1.15,42)
