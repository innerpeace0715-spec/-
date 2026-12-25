from t import *
import sys
with P() as p:
    p.dpr(1280,720,1)
    p.load(f'http://127.0.0.1:{sys.argv[1]}/index.html'); p.ev(open('boot2.js').read()); 
    p.ev("()=>{HW.G.hold=false;HW.G.noR=false}")
    for i in range(5):
        p.pg.wait_for_timeout(3000)
        print(p.ev("()=>{const G=HW.G;return [G.t,G.mode,!!G.inside,!!G.cine,!!G.seq,!!G.talk,G.busy,G.ui,document.querySelector('#dl').className,document.querySelector('#dl').innerText.slice(0,80),document.querySelector('#fade').className,HW.P.p.x,HW.CAM&&Object.keys(HW.CAM).join(' ').slice(0,100)]}"))
    p.shot('m2')
