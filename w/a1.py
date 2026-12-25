from t import *
with P() as p:
    p.load()
    print(p.ev('()=>{const h=HW;return [h.G.state,h.G.errN,h.G.pp,Object.keys(h.CARS).length]}'))
    p.shot('title')
