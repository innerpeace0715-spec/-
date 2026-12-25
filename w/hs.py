from base import *
with P() as p:
    start(p); p.ev(open('bot.js').read())
    print(p.ev("""async()=>{const h=HW,x=h.x_,S=h.P,G=h.G;const p=S.p;const L=x('hwxGd')(p.x+6,p.y,p.z+6,3,{});const o=[];for(const q of L)o.push(x('Oa')(q,30,1,0,'me',{gun:1}),q.hp|0);return o}"""))
