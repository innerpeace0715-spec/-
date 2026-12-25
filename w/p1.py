from t import *
with P() as p:
    p.dpr(1280,720,1); p.load(); print(p.ev(open('boot.js').read()))
    print(p.ev('''()=>{const h=HW;const v={};for(const e of h.W.edges||h.W.E||[]){const k=e.c+':'+e.v+':'+e.hw+':'+e.sw;v[k]=(v[k]||0)+1}
    const T={};for(const b of h.W.blds)T[b.t]=(T[b.t]||0)+1;
    return JSON.stringify([Object.keys(h),Object.keys(h.W),v,T,h.W.shops&&h.W.shops.filter(s=>/bank|wearc|guns/.test(s.t)).map(s=>[s.t,s.nm,s.x|0,s.z|0])])}'''))
