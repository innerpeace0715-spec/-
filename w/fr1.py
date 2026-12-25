from t import *
with P() as p:
    p.dpr(1280,720,1)
    p.load('http://127.0.0.1:8126/index.html'); print(p.ev("()=>Object.keys(HW).join(' ')")); print(p.ev(open('boot2.js').read())); p.shot('F1')
