from base import *
with P() as p:
    start(p)
    print(p.ev("""async()=>{const x=HW.x_;const m=x('rc').mats;const U=x('Jn').uMat.value.image.data;const g=x('Ws')('w_k2');const s={};for(const a of g.attributes.aM.array)s[a]=(s[a]||0)+1;return JSON.stringify([m.slice(0,4),Array.from(U.slice(0,24)).map(v=>+v.toFixed(3)),s,x('Bu("black")'),x('Bu("paint")'),x('Xn("#ff8800")')])}"""))
