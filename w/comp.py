exec(open('t.py').read())
with P() as p:
    print(p.ev('''()=>{const g=HW.W.geo,r=[];for(const id of ['car_sed','car_por','car_gwg','car_mus','car_lam']){for(const s of ['','_dl','_hd']){const G=g(id+s),P=G.attributes.position.array,I=G.index.array,M=G.attributes.aM.data.array,n=P.length/3;
     const key=new Map(),rep=new Int32Array(n);for(let i=0;i<n;i++){const k=Math.round(P[i*3]*2e3)+','+Math.round(P[i*3+1]*2e3)+','+Math.round(P[i*3+2]*2e3);if(!key.has(k))key.set(k,i);rep[i]=key.get(k)}
     const f=new Int32Array(n).map((_,i)=>i),fd=a=>{while(f[a]!==a)a=f[a]=f[f[a]];return a};for(let i=0;i<I.length;i+=3){const a=fd(rep[I[i]]),b=fd(rep[I[i+1]]);f[a]=b;const c=fd(rep[I[i+2]]);f[fd(b)]=c}
     const C={};for(let i=0;i<n;i++){const c=fd(rep[i]);const o=C[c]??={n:0,b:[9,-9,9,-9,9,-9],m:{}};o.n++;o.m[M[i*4]]=(o.m[M[i*4]]||0)+1;for(let k=0;k<3;k++){o.b[k*2]=Math.min(o.b[k*2],P[i*3+k]);o.b[k*2+1]=Math.max(o.b[k*2+1],P[i*3+k])}}
     r.push(id+s+' tris '+I.length/3+' uniq '+key.size+' comps '+Object.keys(C).length);
     Object.values(C).sort((a,b)=>b.n-a.n).slice(0,s?4:14).forEach(o=>r.push('   '+o.n+' '+o.b.map(v=>v.toFixed(2)).join(',')+' '+JSON.stringify(o.m)))}}return r.join('\\n')}'''))
