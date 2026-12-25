from base import *
import json
with P() as p:
  start(p,960,540)
  r=p.ev("""()=>{const x=HW.x_,rc=x('rc');const E=x('yi').map(e=>({i:e.i,a:e.a,b:e.b,c:e.c,n:e.n,P:Array.from(e.P).map(v=>+v.toFixed(2)),hw:e.hw,sw:e.sw,ow:e.ow,ln:e.ln,hi:e.hi,br:e.br,t0:e.t0,t1:e.t1,k:Object.keys(e).join()}));const Nn=x('pn').map(n=>({i:n.i,x:n.x,z:n.z,y:n.y,deg:n.deg,sig:n.sig,k:Object.keys(n).join()}));return JSON.stringify({E,N:Nn,rk:Object.keys(rc).join(),towns:x('li').towns})}""")
  open('roads.json','w').write(r)
