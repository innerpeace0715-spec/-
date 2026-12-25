from base import *
import sys,json
# 일하는 모습 사진: jv.py 종류 시간들
k=sys.argv[1]
src=open('jb.py').read()
ns={}
exec(src[src.index('BOT={'):src.index('import json\nwith')],ns)
with P() as p:
    start(p,960,540)
    if k in ns['BOT']:p.ev("()=>{%s}"%ns['BOT'][k])
    p.ev("""async()=>{const h=HW,x=h.x_;x("Ce=async(w,t,o)=>{const m=/합계 ([\\\\d,]+)원, 받은 돈 ([\\\\d,]+)원/.exec(t);if(m){const a=(+m[2].replace(/,/g,''))-(+m[1].replace(/,/g,''));return o.findIndex(q=>q.replace(/,/g,'')===a+'원')}return 0}");h.S.min=690;h.S.energy=100;h.S.jobs['%s']={n:12,best:0};x('Ks')['%s'].go();await R(20);window.stp=async(until)=>{const G=h.G,S=h.P,HT=x('ht');for(let i=0;i<1500;i++){if(until(i))return i;const q=G.qact,T=HT.task;S.hp=100;if(q&&!/누르고/.test(q.label)){q.f();window.lab=q.label;await R(8);continue}if(q){x('ks').KeyE=1;for(let k=0;k<900;k++){if(until(i))return i;const m=/([\\d.]+) \\/ ([\\d.]+)/.exec(HT.sub||'');if(m&&+m[1]>=+m[2]-.1)break;await R(1)}x('ks').KeyE=0;await R(30);continue}if(T&&G.mode==='foot'&&!G.inside){const y=x('fh')(T.x,T.z,(T.y??S.p.y)+2,1);S.p.set(T.x+.6,(y>-1e3?y:T.y)+.05,T.z+.6);await R(6)}const MK=HT.marks.filter(m=>Math.hypot(m.x-S.p.x,m.z-S.p.z)<40);if(MK[0]&&G.mode==='foot'){const ms=MK.sort((a,b)=>Math.hypot(a.x-S.p.x,a.z-S.p.z)-Math.hypot(b.x-S.p.x,b.z-S.p.z))[0];const a=Math.atan2(ms.x-S.p.x,ms.z-S.p.z);S.p.x=ms.x+.35;S.p.z=ms.z+.35;await R(3);continue}if(window.bot)await window.bot(i);await R(6)}return -1}}"""%(k,k))
    for i,(c,cam) in enumerate(json.loads(sys.argv[2])):
        print(p.ev("async()=>{const h=HW,x=h.x_,S=h.P,G=h.G,HT=x('ht');window.lab='';const r=await window.stp(i=>%s);if('%s'){const [a,d,H]='%s'.split(',').map(Number);G.cine=(e,k)=>{k.position.set(S.p.x+Math.sin(S.h+a)*d,S.p.y+H,S.p.z+Math.cos(S.h+a)*d);k.up.set(0,1,0);k.fov=62;k.updateProjectionMatrix();k.lookAt(S.p.x,S.p.y+1,S.p.z)}}await shot();G.cine=null;return [r,HT.ob,HT.sub,window.lab,G.errN||0]}"%(c,cam,cam))); p.shot('w%d'%i)
