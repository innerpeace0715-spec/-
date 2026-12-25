from base import *
import sys
JS="""async()=>{const h=HW,x=h.x_,G=h.G,S=h.P,out=[];window.jl=[];window.jend=null;x("Ce=async(w,t,o)=>{window.cq=[t,o];const m=/합계 ([\\\\d,]+)원, 받은 돈 ([\\\\d,]+)원/.exec(t);if(m){const a=(+m[2].replace(/,/g,''))-(+m[1].replace(/,/g,''));return o.findIndex(q=>q.replace(/,/g,'')===a+'원')}return 0}");
h.S.min=600;h.S.energy=100;const K='%s';h.S.jobs[K]={n:%d,best:0};const Lt0=x('Lt');x("Lt=(o)=>{window.jend=[o.title,o.sub,o.pane&&o.pane().replace(/<[^>]+>/g,'|')]}");x('Ks')[K].go();await R(20);
const shots=%s;let ns=0,last='',st=0,t0=G.t;const HT=x('ht');
for(let i=0;i<%d&&!window.jend;i++){
 if(G.t-t0>shots[ns]){ns++;await shot();window.need=1;return [i,HT.obj,out]}
 S.hp=100;const q=G.qact;const T=HT.task;
 if(q&&!/누르고/.test(q.label)){out.push(q.label);q.f();await R(8);continue}
 if(q){x('ks').KeyE=1;for(let k=0;k<900;k++){const m=/([\\d.]+) \\/ ([\\d.]+)/.exec(HT.sub||'');if(m&&+m[1]>=+m[2]-.1)break;await R(1)}x('ks').KeyE=0;await R(30);continue}
 if(T&&G.mode==='foot'&&!G.inside){const y=x('fh')(T.x,T.z,(T.y??S.p.y)+2,1);S.p.set(T.x+.6,(y>-1e3?y:T.y)+.05,T.z+.6);await R(6);}
 const MK=HT.marks.filter(m=>Math.hypot(m.x-S.p.x,m.z-S.p.z)<40);const mk=MK[0];if(mk&&G.mode==='foot'){const ms=MK.sort((a,b)=>Math.hypot(a.x-S.p.x,a.z-S.p.z)-Math.hypot(b.x-S.p.x,b.z-S.p.z))[0];S.p.x=ms.x+.35;S.p.z=ms.z+.35;await R(3);continue}
 if(window.bot)await window.bot(i);
 await R(6)}
return [window.jend,out.length,out.slice(0,40),HT.sub,G.errN||0,G.t-t0|0,HT.obj||HT.ob,[S.p.x-x('kM')('conv').x,S.p.z-x('kM')('conv').z],HT.marks.map(m=>[m.x-S.p.x|0,m.z-S.p.z|0,m.c]).slice(0,5).join('/'),G.mode,!!G.qact,G.ui,G.work,S.hwo]}"""
BOT={'h_cafe':"""window.bot=async()=>{const x=HW.x_,S=HW.P,c=x('hwoC'),st=S.hwst;if(!st||!c)return;const t=[...document.querySelectorAll('*')].map(e=>e.childElementCount?'':e.textContent).find(t=>/ → |^(시럽|초코|샷|얼음)/.test(t)&&/지금/.test(t));if(!t)return;const need=t.split(' · ')[0].split(' → ')[c.r.length];const q=st.find(q=>q.n===need);if(q){S.p.x=q.x;S.p.z=q.z;await R(3)}}""",
'h_ware':"""window.bot=async()=>{const x=HW.x_,S=HW.P;if(x('hwoC'))return;const m=x('hwxPS').filter(m=>m.zn!==undefined&&m.st===0).sort((a,b)=>b.u-a.u)[0];if(m){S.p.x=m.position.x;S.p.z=m.position.z+.0;await R(2)}}""",
'h_conv':"""window.bot=async()=>{const x=HW.x_,S=HW.P;const o=x('kM')('conv');if(Math.hypot(S.p.x-o.x,S.p.z-o.z)>5){const d=x('me')(o,o.m.dr[0],o.m.dr[1]-1.2);S.p.set(d[0],o.y+.1,d[1])}}""",
}
BOT['h_cafe']=BOT['h_cafe'].replace("if(!st||!c)return;","if(!st){const o=x('kM')('cafe');const d=x('me')(o,o.m.dr[0],o.m.dr[1]-1.2);S.p.set(d[0],o.y+.1,d[1]);return}if(!c)return;")
import json
with P() as p:
    k=sys.argv[1];lv=int(sys.argv[2]);sh=json.loads(sys.argv[3]) if len(sys.argv)>3 else []
    start(p,960,540)
    if k in BOT:p.ev("()=>{%s}"%BOT[k])
    n=0
    r=p.ev(JS%(k,lv,json.dumps(sh+[1e9]),int(sys.argv[4]) if len(sys.argv)>4 else 2500));print(r)
    while isinstance(r,list) and len(r)==3 and p.ev("()=>window.need"):
        p.ev("()=>{window.need=0}");p.shot('w%d'%n);n+=1
        r=p.ev("async()=>{const f=window.jcont;return 0}") or None;break
