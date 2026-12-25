from t import *
with P() as p:
    p.dpr(800,450,1); t=time.time(); p.pg.goto('http://127.0.0.1:8123/index.html')
    for i in range(12):
        time.sleep(5); r=p.pg.evaluate("()=>[!!window.HW,document.body.innerText.slice(0,120)]"); print(round(time.time()-t),r,p.err[-4:],flush=True)
        if r[0]:break
