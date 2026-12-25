from base import *
import re,sys
src=open('cmc.py').read();PRE=re.search(r'PRE="""(.*?)"""',src,re.S)[1]
ids=sys.argv[2].split(',');out=sys.argv[1];full=len(sys.argv)>3
with P() as p:
  start(p,1500,760,out=1);p.ev(PRE)
  p.ev("""async([ids,full])=>{const PP=(L,u,v,a,pose,o={})=>{const w=X.w(u,v);const q=HW.x_('vs')(w.x,w.y,w.z,a+X.h,{L,stay:!0,st:'idle',t:9999});q._s=[a+X.h,pose,o.ph||0,0,0,0];X.D.push(q);q.pose=pose;return q};const h=HW,x=h.x_,S=h.P,N=x('N');const o=x('hxtO')();await X.at(o.x-40,o.z+60,o.y,620,{cl:.25,h:.0});for(let i=0;i<ids.length;i++){const d=ids[i],L=JSON.parse(JSON.stringify(x('dr')(i*37+11)));L.hd=d;L.m=(d[1]==='w'?['w0','w4','w6','w1','w3']:['m1','m0','m4','m3','m2'])[i%5];if(d[1]==='w'&&L.H>1.05)L.H=1;L.old=0;L.a[2]=x('Yi')(...x('hh')[[0,1,7,2,0][i%5]]);L.a[3]=x('Yi')(...x('j3')[i%3]);PP(L,(i-(ids.length-1)/2)*(full?.9:.36),0,full?(i%2?.5:0):[0,.5,-.6,.2,0][i%5],0,{ph:i})}
  if(full)await X.cam(.1,4.2,1.25,0,0,.95,32);else await X.cam(0,2.0,1.63,0,0,1.60,ids.length*9);}""",[ids,full])
  p.shot(out)
