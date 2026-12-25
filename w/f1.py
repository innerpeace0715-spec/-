from t import *
import json
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot2.js').read())
    js='''async([opt,plan])=>{const h=HW,o=[],log=[];h.S.cheat=false;h.emit('tp',{x:700,z:900});h.close();h.G.inside=null;h.G.sp=60;
      let res=null,err=null;const sl=ms=>new Promise(r=>setTimeout(r,ms));
      h.x_('Gt').dead=null;h.go(opt.e,opt).then(r=>res=r,e=>err=String(e));
      for(let i=0;i<200&&!(h.f1.on&&h.G.track);i++)await sl(50);await sl(300);
      const t=h.f1,T=h.G.track,c=()=>h.G.car;let ph=[],seen={};const mark=(k,v)=>{if(!seen[k]){seen[k]=1;o.push([k,t.t.toFixed(1),v])}};
      let la=t.la||0,off=0,n=0,lastH=null;
      for(let i=0;i<60*600&&!res&&!err;i++){const C=c();if(!C)break;
        if(t.lights!==undefined&&t.t<0)mark('light'+t.lights,'');
        if(t.t<0&&plan.jump&&t.lights>=3){C.thr=1;C.v.set(Math.sin(C.h)*3,0,Math.cos(C.h)*3)}
        if(t.t>0){let s=t.s,i0=Math.floor(s/T.st)%T.n,v=T.v[(i0+3)%T.n]*(plan.v||.93);if(t.t<8)v=Math.min(v,t.t*11);if(t.vsc)v*=plan.vs||.6;
          let tl=T.off[(i0+3)%T.n];const L=T.L;
          const pit=plan.pit!==undefined&&t.lap===plan.pit&&s>L-130||t.inPit&&plan.pit!==undefined&&(s<205||s>L-130)&&!seen.pout;
          if(pit){tl=-15;const pv=plan.pv||21.5;if(s>L-130)v=Math.min(v,Math.sqrt(pv*pv+2*30*Math.max(0,L-62-s)));if(t.inPit){v=Math.min(v,pv);if(t.pv&&!t.pv.st&&s>40&&s<200)v=0;mark('pitin',(C.v.length()*3.6).toFixed(0))}}
          if(t.inPit&&s>200&&s<260){seen.pout=1;mark('pitout',[t.cmp,t.used.join('')])}
          if(plan.off&&t.lap>=0&&t.t>15&&(i%600)<70)tl=9.6;
          const dl=Math.max(-7,Math.min(7,(tl-la)*1.4));la+=dl/60*Math.min(1,v/12);
          const s2=s,[X,Z,H]=T.at(s2,la);const sp=v;C.h=H;C.q.setFromAxisAngle(new h.V3(0,1,0),H);C.p.set(X,T.hf(X,Z)+C.sp.cg+.02,Z);C.v.set(Math.sin(H)*sp,0,Math.cos(H)*sp);C.w.set(0,0,0);}
        h.step(1/60,1/60);
        if(t.vsc)mark('vsc',t.vsc.t.toFixed(1));if(t.ovt)mark('ovt',t.lap);if(t.drsOk)mark('straight',(C.s*3.6).toFixed(0));if(t.bf)mark('blue',t.lap);
        if(t.pl_.length>n){n=t.pl_.length;o.push(['pen',t.t.toFixed(1),t.pl_[n-1].join(' ')])}
        if(t.stk&&!seen['stk'+t.stk])mark('stk'+t.stk,'');
        if(plan.shot&&t.t>plan.shot&&!seen.sh){seen.sh=1;return JSON.stringify(['shot',o])}
        if(i%400===0)await sl(0)}
      await sl(100);return JSON.stringify([o,err,t.laps,t.times.map(x=>+x.toFixed(1)),res&&{pl:res.pl,dq:res.dq,pen:res.pen,rows:res.rows&&res.rows.map(r=>[r.n,+r.tm.toFixed(1),r.pen,r.dq||r.ret||0].join(' ')),best:res.best},t.cars.map(m=>[m.pd?1:0,m.pp,m.lap])])}'''
    for opt,plan in [({'e':0,'gp':1,'laps':4,'grid':5,'cmp':'S'},{'pit':1,'v':.93}),({'e':1,'gp':1,'laps':4,'grid':5},{'jump':1,'off':1,'v':.9}),({'e':0,'gp':1,'laps':4,'grid':5},{'pit':1,'pv':25.5,'v':.93}),({'e':0,'solo':1,'laps':3,'grid':0,'cmp':'S'},{'v':.97})]:
        r=p.ev(js,[opt,plan]); print(json.dumps(opt),json.dumps(plan)); print(r.replace('],[','],\n [')[:2600]); print()
        p.ev('async()=>{HW.x_("Ld")();HW.G.mode="foot";HW.close();await new Promise(r=>setTimeout(r,200))}')
