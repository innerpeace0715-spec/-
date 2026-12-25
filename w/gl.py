from base import *
import sys
with P() as p:
  start(p,1500,900)
  print(p.ev("""async()=>{const x=HW.x_,ee=x('ee');const L=Object.keys(ee).filter(k=>ee[k].gun);const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;background:#dfe5ea;z-index:99999;display:grid;grid-template-columns:repeat(5,1fr);gap:4px;font:12px sans-serif;color:#000';for(const k of L){const c=x('UX')(k);const b=document.createElement('div');b.textContent=k+' '+ee[k].n+' '+c.width+'x'+c.height;const i=new Image();i.src=c.toDataURL();i.style.cssText='width:100%;max-height:120px;object-fit:contain;display:block';b.append(i);d.append(b)}document.body.append(d);await sl(300);return L.map(k=>k+':'+ee[k].n+':'+ee[k].c+(ee[k].two?2:1)+JSON.stringify((x('hwxAn')(k)))).join('\\n')}"""));p.shot('gl')
