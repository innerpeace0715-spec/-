from t import *
with P() as p:
    p.load(); print(p.ev(open('boot.js').read()))
    p.shot('b')
