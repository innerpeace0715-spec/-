from base import *
import json
JS="""async()=>{const x=HW.x_,Kc=x('Kc'),Ws=x('Ws'),out={},info=[];
for(const t of ['tw_ell','tw_step','tw_slab','tw_round','terminal','factory','villa','house','apt_tower','of_sign','of_mid','row2','shop3','mansion']){const m=Kc[t],g=Ws(t);const P=g.attributes.position,I=g.index,n=I?I.count:P.count;const c=.25,W=Math.ceil((m.w+6)/c),D=Math.ceil((m.d+6)/c),ox=-W*c/2,oz=-D*c/2;
 const v=i=>{const k=I?I.getX(i):i;return[P.getX(k),P.getY(k),P.getZ(k)]};
 const ras=(ys)=>{const G=new Uint8Array(W*D);for(let i=0;i<n;i+=3){const A=v(i),B=v(i+1),C=v(i+2),lo=Math.min(A[1],B[1],C[1]),hi=Math.max(A[1],B[1],C[1]);for(const y of ys){if(lo>y||hi<y)continue;const q=[];for(const[a,b]of[[A,B],[B,C],[C,A]]){if((a[1]-y)*(b[1]-y)>0||a[1]===b[1])continue;const s=(y-a[1])/(b[1]-a[1]);q.push([a[0]+(b[0]-a[0])*s,a[2]+(b[2]-a[2])*s])}if(q.length<2)continue;const L=Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1]),k=Math.ceil(L/(c*.4))+1;for(let j=0;j<=k;j++){const X=Math.floor((q[0][0]+(q[1][0]-q[0][0])*j/k-ox)/c),Z=Math.floor((q[0][1]+(q[1][1]-q[0][1])*j/k-oz)/c);if(X>=0&&Z>=0&&X<W&&Z<D)G[Z*W+X]=1}}}
  const F=new Uint8Array(W*D),st=[0];F[0]=1;while(st.length){const k=st.pop(),X=k%W,Z=(k/W)|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=X+a,w=Z+b;if(u<0||w<0||u>=W||w>=D)continue;const l=w*W+u;if(F[l]||G[l])continue;F[l]=1;st.push(l)}}return F};
 const a0=m.col[0],F=ras([.5,.8,1.1,1.4,1.7,1.95]),ins=k=>{const X=ox+(k%W+.5)*c,Z=oz+(((k/W)|0)+.5)*c;return Math.abs(X-a0[0])<a0[2]&&Math.abs(Z-a0[1])<a0[3]};
 let bad=0;for(let k=0;k<W*D;k++)if(ins(k)&&F[k])bad++;const hs=[];let top=0;for(let y=2.1;y<14;y+=.2){const f=ras([y]);let b=0;for(let k=0;k<W*D;k++)if(ins(k)&&F[k]&&f[k])b++;hs.push(b/bad);if(b<bad*.45){top=y-.1;break}}
 const S=new Uint8Array(W*D);for(let k=0;k<W*D;k++)S[k]=ins(k)&&!F[k]?1:0;const R=[];
 for(;;){let best=0,br=null;const H=new Int32Array(W);for(let z=0;z<D;z++){for(let X=0;X<W;X++)H[X]=S[z*W+X]?H[X]+1:0;const st=[];for(let X=0;X<=W;X++){const h=X<W?H[X]:0;let s=X;while(st.length&&st[st.length-1][1]>=h){const[p,q]=st.pop();const A=q*(X-p);if(A>best){best=A;br=[p,z-q+1,X-p,q]}s=p}st.push([s,h])}}if(best<2)break;for(let z=0;z<br[3];z++)for(let X=0;X<br[2];X++)S[(br[1]+z)*W+br[0]+X]=0;R.push([+(ox+(br[0]+br[2]/2)*c).toFixed(3),+(oz+(br[1]+br[3]/2)*c).toFixed(3),br[2]*c/2,br[3]*c/2]);if(R.length>70)break}
 info.push([t,bad*c*c|0,'top'+top.toFixed(1),R.length,JSON.stringify(a0.map(q=>+q.toFixed(1)))].join(' '));out[t]=[+top.toFixed(1),R]}
return [info,out]}"""
with P() as p:
    start(p); r=p.ev(JS); print('\n'.join(r[0])); json.dump(r[1],open('pil.json','w'),separators=(',',':'))
