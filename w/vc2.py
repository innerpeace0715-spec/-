from base import *
import sys
# 게임 안에서 보기: vc.py 출력 "차,차" 시각 비 시점(rad) 거리
def go(out,ids,mn,rain,yaw,D,H,fov=42,w=1280,h=720):
  with P() as p:
    start(p,w,h); p.ev("()=>{document.body.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){opacity:0!important}</style>')}")
    p.ev('()=>{window.DO=1}');print(p.ev("""async()=>{const h=HW,x=h.x_;h.S.min=%d;const W=x('Se');W.next=[0,1,2,3,4][%f];W.t=600;W.cl=[.28,.62,.95,.95,.8][W.next];W.rain=W.next===2?1:0;W.fog=W.next===4?1:0;x('Jn').uWet.value=W.rain;const q=x('bi')(875,1125);await go(q.x,q.z,q.y);const L='%s'.split(',');h.G.car=null;const cs=[];const f=x('fe'),e=x('xi')(q.x,q.z);for(let i=0;i<L.length;i++){x('te')(e.e,Math.min(e.e.len-20,Math.max(20,e.s))+(i>>1)*-7.5,(i%%2?-1:1)*2.2,f);const c=new h.Car(L[i],f.x,f.y+.1,f.z,f.h+(i%%2?Math.PI:0)*0);c.p.y+=c.sp.cg;c.col=['#8a1f1c','#dfe2e4','#1f3a5c','#17191c','#b8b9b4','#37503c'][i%%6];c.on=true;c.light=1;h.phys.push(c);window.DO&&(window.DOf=window.DOf||[]).push(c);cs.push(c)}window.vc=cs[0];await R(40);const c=vc,o={x:(cs[0].p.x+cs[cs.length-1].p.x)/2,z:(cs[0].p.z+cs[cs.length-1].p.z)/2,y:c.p.y-c.sp.cg};h.G.cine=(e,k)=>{k.position.set(o.x+Math.sin(c.h+%f)*%f,o.y+%f,o.z+Math.cos(c.h+%f)*%f);k.up.set(0,1,0);k.fov=%f;k.updateProjectionMatrix();k.lookAt(o.x,o.y+.7,o.z)};await R(120);if(window.DO){for(const c of cs){c.door=[1,1];c.hood=1;}const rs=h.step;for(const c of cs){Object.defineProperty(c,'hood',{get:()=>1,set(){}});c.door=new Proxy([1,1],{set:()=>true,get:(t,k)=>k==='0'||k==='1'?.95:t[k]})}cs[1].u.wrap=1;cs[1].pol=1;cs[1].siren=1}await shot();return [h.G.errN||0,h.G.R.info.render.triangles]}"""%(mn,rain,ids,yaw,D,H,yaw,D,fov))); p.shot(out)
if __name__=='__main__':
  a=sys.argv; go(a[1],a[2],int(a[3]),float(a[4]),float(a[5]),float(a[6]),float(a[7]))
