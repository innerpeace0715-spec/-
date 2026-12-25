from base import *
S="async()=>{await shot()}"
with P() as p:
    start(p)
    p.ev("""async()=>{const h=HW,x=h.x_,o=x('Nn').find(n=>/guns/.test(n.t));await go(o.x+Math.sin(o.h)*22,o.z+Math.cos(o.h)*22);h.P.yaw=o.h+Math.PI;await R(30)}"""); p.ev("()=>{HW.x_('yt').h=HW.P.yaw}"); p.ev(S); p.shot('g1')
    p.ev("""async()=>{const h=HW,x=h.x_,o=x('Nn').find(n=>/guns/.test(n.t));x('yD')(o);await R(5);const e=[...document.querySelectorAll('#mn [data-i]')].find(b=>/HK|FN SCAR|AK-47/.test(b.innerText));e.scrollIntoView({block:'center'});e.dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));e.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}));e.dispatchEvent(new PointerEvent('pointermove',{bubbles:true}));await R(20)}"""); p.ev(S); p.shot('g2')
    print(p.ev("""async()=>{const h=HW,x=h.x_;x('on')();await R(3);x('qt')();h.G.cine=null;h.G.gun3=null;const P=x('Pe')();for(const k of Object.keys(x('ee')))if(x('ee')[k].gun)P[k]=30;P.k2=30;P.m16=90;await R(3);h.S.cheat=false;await R(3);const a=[P.k2,P.m16,P.rifle];P.k2-=5;await R(2);a.push(P.m16);h.S.cheat=true;return a}"""))
    r=p.ev("""async()=>{const h=HW,x=h.x_,o=[];const q=x('bi')(875,1125);for(const k of Object.keys(x('ee')))if(x('ee')[k].gun){h.P.wep=k;x('S').w=k;await R(2);o.push(x('ri')()===k?1:k)}return o}"""); print(r)
    p.ev("async()=>{const h=HW,x=h.x_;window.eq=x('ri')();}")
    print(p.ev("()=>Object.keys(HW.x_('S')).filter(k=>/w|gun/.test(k)).map(k=>k+'='+JSON.stringify(HW.x_('S')[k])).join(' ').slice(0,300)"))
