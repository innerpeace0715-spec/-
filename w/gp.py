from base import *
S="async()=>{await shot()}"
with P() as p:
    start(p)
    print(p.ev("""async()=>{const h=HW,x=h.x_;window.kd=(c,d)=>window.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}));x('Mi')({t:'t',race:1,async run(){x('hL')(0,{laps:3,grid:5});await new Promise(()=>{})},quit(){}});await R(30);const d=x('di');const o=[!!h.G.track,d&&Object.keys(d).slice(0,60).join()];kd('KeyW',1);await R(200);o.push([d.pen,d.t]);await R(400);o.push([d.lap,d.s|0,d.pen,d.pos,h.G.car.s*3.6|0,h.G.errN]);kd('KeyW',0);return o}""")); p.ev(S); p.shot('u0')
    print(p.ev("""async()=>{const h=HW,x=h.x_,d=x('di');for(let i=0;i<20;i++){await R(60)}return [d.pos,d.t,d.pen,h.HUD.sub,document.body.innerText.match(/위원회[^\\n]*/g),h.G.errN]}""")); p.ev(S); p.shot('u1')
