from t import *
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot2.js').read())
    drive='''async(maxs)=>{const h=HW,t=h.f1,T=h.G.track,C=h.G.car;let la=t.la||0;const sl=ms=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<maxs*60&&t.on&&!t.fin;i++){const C=h.G.car;if(t.t>0){const L=T.L,s=t.s,i0=Math.floor(s/T.st)%T.n;let v=T.v[(i0+3)%T.n]*.95;if(t.t<8)v=Math.min(v,t.t*11);la+=Math.max(-7,Math.min(7,(T.off[i0]-la)*1.4))/60;const[X,Z,H]=T.at(s,la);C.h=H;C.q.setFromAxisAngle(new h.V3(0,1,0),H);C.p.set(X,T.hf(X,Z)+C.sp.cg+.02,Z);C.v.set(Math.sin(H)*v,0,Math.cos(H)*v);C.w.set(0,0,0)}h.step(1/60,1/60);if(i%300==0)await sl(0)}
      for(let i=0;i<260;i++)h.step(1/60,1/60);await sl(200);return [t.fin,t.times,t.best]}'''
    print(p.ev('''async()=>{const h=HW;h.S.cheat=false;h.G.sp=30;h.S.flags.f1=1;h.emit('tp',{x:700,z:900});h.close();h.G.inside=null;window.IG=null;h.start({t:'그랑프리',race:1,run:async()=>{IG=await h.x_('ig')()},quit(){}});await new Promise(r=>setTimeout(r,1500));return [h.f1.on,h.f1.sol,h.f1.laps,h.f1.cars.length]}'''))
    print(p.ev(drive,300))
    print(p.ev('''async()=>{await new Promise(r=>setTimeout(r,2500));return [HW.f1.on,HW.f1.sol,HW.f1.gp,HW.f1.laps,HW.f1.cars.length,HW.f1.pos,HW.f1.cmp]}'''))
    p.ev('()=>{for(let i=0;i<60*4;i++)HW.step(1/60,1/60);HW.G.noR=false;for(let i=0;i<4;i++)HW.st0(1/60,1/60);HW.G.noR=true}'); p.shot('f1a')
    print(p.ev(drive,45)); 
    p.ev('''()=>{const t=HW.f1;t.vsc={t:9,d:.7,g:0,a:[]};HW.G.noR=false;for(let i=0;i<4;i++)HW.st0(1/60,1/60);HW.G.noR=true}'''); p.shot('f1b')
    print(p.ev(drive,420)); print(p.ev('''async()=>{for(let i=0;i<10;i++){HW.G.t+=1;await new Promise(r=>setTimeout(r,400));HW.st0(1/60,1/60)}return [IG,HW.S.money,HW.S.f1,HW.U.opened(),document.querySelector('#mn').innerText.slice(0,300)]}'''))
    p.ev('()=>{HW.G.noR=false;for(let i=0;i<4;i++)HW.st0(1/60,1/60);HW.G.noR=true}'); p.shot('f1c')
