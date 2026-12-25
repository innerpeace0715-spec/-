from base import *
import json
with P() as p:
    start(p)
    r=p.ev("""async()=>{const x=HW.x_,Kc=x('Kc'),Ws=x('Ws'),T=x('hwxPlT'),o={};for(const t in T){const m=Kc[t],g=Ws(t),P=g.attributes.position,I=g.index,n=I?I.count:P.count,k=i=>I?I.getX(i):i,a=m.col[m.col.length-1],H=[];const tr=[];for(let i=0;i<n;i+=3){const q=[k(i),k(i+1),k(i+2)],y=q.map(j=>P.getY(j));if(Math.max(...y)-Math.min(...y)>.02||y[0]>.7||y[0]<-.6)continue;tr.push([...q.flatMap(j=>[P.getX(j),P.getZ(j)]),y[0]])}
    const W=Math.max(...m.col.map(c=>c[0]+c[2])),D=Math.max(...m.col.map(c=>c[1]+c[3]));let c={};for(let s=0;s<900;s++){const X=(Math.random()*2-1)*W,Z=(Math.random()*2-1)*D;if(m.col.some(c=>c[4]<1&&c[5]>1&&Math.abs(X-c[0])<c[2]+.1&&Math.abs(Z-c[1])<c[3]+.1))continue;let b=-9;for(const q of tr){const d=(ax,az,bx,bz)=>(bx-ax)*(Z-az)-(bz-az)*(X-ax),A=d(q[0],q[1],q[2],q[3]),B=d(q[2],q[3],q[4],q[5]),C=d(q[4],q[5],q[0],q[1]);if((A>=0&&B>=0&&C>=0)||(A<=0&&B<=0&&C<=0))b=Math.max(b,q[6])}const K=b.toFixed(2);c[K]=(c[K]||0)+1}o[t]=c}return o}""")
    for k,v in r.items(): print(k,sorted(v.items(),key=lambda a:-a[1])[:5])
