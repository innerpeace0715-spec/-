from t import *
import sys
u=sys.argv[1]
with P() as p:
    p.dpr(1280,720,1); p.load(u); p.ev(open('boot2.js').read())
    print(p.ev('''async()=>{const h=HW,o=[];h.emit('tp',{x:700,z:900});h.close();h.G.inside=null;const sl=ms=>new Promise(r=>setTimeout(r,ms));
     const S0=h.STORY;h.S.flags.f1=1;
     // 연습 주행 메뉴로 들어간다
     for(const k in h.Sh)if(0)o.push(k);
     h.start({t:'x',race:1,run:async()=>{await (h.Sh.race||h.go)(0,{laps:3,grid:11})},quit(){}});for(let i=0;i<120&&!h.race.on;i++)await sl(50);await sl(600);
     const t=h.race;if(!t.on)return JSON.stringify(Object.keys(h.Sh));const a=[];const T=h.G.track;h.G.car.p.y+=0;
     for(let i=0;i<60*130;i++){h.step(1/60,1/60);if(i%300===0){const m=t.cars[0],l=t.cars[9];a.push([t.t.toFixed(0),m.lap,m.s.toFixed(0),m.v.toFixed(0),T.v[Math.floor(m.s/T.st)%T.n].toFixed(0),m.la.toFixed(1),'|',l.lap,l.s.toFixed(0),l.v.toFixed(0)].join(' '))}}
     return T.L.toFixed(0)+' rain'+h.G.rain+'\\n'+a.join('\\n')}'''))
