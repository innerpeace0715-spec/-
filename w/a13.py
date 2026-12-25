from t import *
for u in (8124,8123):
    with P() as p:
        p.load(f'http://127.0.0.1:{u}/index.html'); p.ev(open('boot.js').read()); p.ev('()=>{HW.emit("tp",{x:1200,z:1200});HW.close();}'); print(p.ev(open('walk.js').read()))
