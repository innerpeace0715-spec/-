from base import *
import sys
port=sys.argv[1]
JS="""async()=>{const x=HW.x_,Kc=x('Kc'),Ws=x('Ws'),is=x('is'),types=[...new Set(is.map(b=>b.t))],out=[];
for(const t of types){const m=Kc[t];if(!m||!m.col)continue;let g;try{g=Ws(t)}catch(e){out.push(t+' nogeo');continue}if(!g||!g.attributes)continue;const P=g.attributes.position,I=g.index,n=I?I.count:P.count;const c=.25,W=Math.ceil((m.w+8)/c),D=Math.ceil((m.d+8)/c),G=new Uint8Array(W*D),ox=-W*c/2,oz=-D*c/2;
 const v=i=>{const k=I?I.getX(i):i;return[P.getX(k),P.getY(k),P.getZ(k)]};
 for(const y of [.5,.9,1.3,1.6])for(let i=0;i<n;i+=3){const A=v(i),B=v(i+1),C=v(i+2);if(Math.min(A[1],B[1],C[1])>y||Math.max(A[1],B[1],C[1])<y)continue;const q=[];for(const[a,b]of[[A,B],[B,C],[C,A]]){if((a[1]-y)*(b[1]-y)>0||a[1]===b[1])continue;const s=(y-a[1])/(b[1]-a[1]);q.push([a[0]+(b[0]-a[0])*s,a[2]+(b[2]-a[2])*s])}if(q.length<2)continue;const L=Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1]),k=Math.ceil(L/(c*.4))+1;for(let j=0;j<=k;j++){const X=Math.floor((q[0][0]+(q[1][0]-q[0][0])*j/k-ox)/c),Z=Math.floor((q[0][1]+(q[1][1]-q[0][1])*j/k-oz)/c);if(X>=0&&Z>=0&&X<W&&Z<D)G[Z*W+X]=1}}
 const F=new Uint8Array(W*D),st=[0];F[0]=1;while(st.length){const k=st.pop(),X=k%W,Z=(k/W)|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=X+a,w=Z+b;if(u<0||w<0||u>=W||w>=D)continue;const l=w*W+u;if(F[l]||G[l])continue;F[l]=1;st.push(l)}}
 let bad=0,tot=0;const sol=(X,Z)=>m.col.some(a=>{if(1.2<a[4]||1.2>a[5])return 0;let p=X-a[0],q=Z-a[1];if(a[6]){const f=Math.cos(a[6]),h=Math.sin(a[6]),u=p*f-q*h;q=p*h+q*f;p=u}return Math.abs(p)<a[2]-.3&&Math.abs(q)<a[3]-.3});let bx=[];
 for(let k=0;k<W*D;k++){const X=ox+(k%W+.5)*c,Z=oz+(((k/W)|0)+.5)*c;if(sol(X,Z)){tot++;if(F[k]){bad++;bx.push([X,Z])}}}
 if(/hangar|mansion|school|farmhouse|hut/.test(t))out.push(t+' x'+' 9999 '+JSON.stringify(m.col.map(c=>c.map(v=>+v.toFixed(1))))+' 나쁜칸 '+[Math.min(...bx.map(b=>b[0])),Math.max(...bx.map(b=>b[0])),Math.min(...bx.map(b=>b[1])),Math.max(...bx.map(b=>b[1]))]);out.push([t,is.filter(b=>b.t===t).length,(bad*c*c).toFixed(0)+'/'+(tot*c*c).toFixed(0),m.w.toFixed(0)+'x'+m.d.toFixed(0),'col'+m.col.length].join(' '))}
return out.sort((a,b)=>parseFloat(b.split(' ')[2])-parseFloat(a.split(' ')[2]))}"""
with P() as p:
    start(p,u='http://127.0.0.1:%s/index.html'%port)
    print('\n'.join(p.ev(JS)[:26]))
