from base import *
with P() as p:
    start(p,480,270)
    print(p.ev("""()=>{const x=HW.x_,ie=x('ie'),Kc=x('Kc'),ng=x('hwxNG')||{};return Object.keys(ie).filter(k=>/^(car|bk|bike|moto)/.test(k)).map(k=>{const m=Kc[k]||{};return [k,ie[k].n,ng[k]?'N':'old',m.L,m.W,m.H,m.bike?1:0,JSON.stringify(m.wh||0)].join('|')}).join('\\n')}"""))
