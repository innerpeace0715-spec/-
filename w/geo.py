from base import *
with P() as p:
    start(p)
    r=p.ev("""()=>{const x=HW.x_,ju=x('ju');const o=[];for(const k of Object.keys(ju)){const g=ju[k];const a=g.attributes||g.a;let n=0;try{n=g.index?g.index.count/3:(g.i?g.i.length/3:0)}catch(e){}o.push([k,n|0])}return o.sort((a,b)=>b[1]-a[1])}""")
    print(len(r)); print(' '.join(f'{k}:{n}' for k,n in r)[:6000])
