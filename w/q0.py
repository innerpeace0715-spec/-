from base import *
import sys
with P() as p:
  start(p,640,360,out=0)
  print(p.ev("""()=>{const x=HW.x_,r=x('rc');const o={};for(const k in r.geo)if(/^(b[mw]\\d|h[mw])/.test(k))o[k]=r.geo[k].n;const XA=x('XA');const X={};for(const k in XA)X[k]=[XA[k].m,XA[k].hd,XA[k].H,XA[k].fat,XA[k].face,XA[k].pat,XA[k].a.map(v=>typeof v),XA[k].old];return JSON.stringify([o,r.mats.map((m,i)=>i+m[0]).slice(0,60),r.mats.slice(0,4),X,Object.keys(r)])}"""))
