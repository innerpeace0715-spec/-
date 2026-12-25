from t import *
with P() as p:
    p.dpr(1280,720,1); p.load(); p.ev(open('boot2.js').read()); p.ev(open('car.js').read(),['car_sed',700,900])
    print(p.ev('''()=>{const h=HW;h.S.flags.nocop=0;const o=[];for(let i=0;i<300;i++){h.I.src='key';h.I.kb=true;h.I.kw=true;h.step(1/60,1/60);if(i%60===0)o.push([h.G.t.toFixed(1),h.G.ui,h.G.inside&&1,K.s.toFixed(1),h.law.e&&h.law.e.lm,h.law.A.toFixed(0),document.querySelector('#sp').innerText])}return JSON.stringify([o,h.G.errN,E0=window.E0])}'''))
