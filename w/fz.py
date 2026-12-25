from base import *
import sys,json
D="""window.errs=[];window.addEventListener('error',e=>errs.push(e.message+' '+(e.error&&e.error.stack||'').slice(0,300)));window.addEventListener('unhandledrejection',e=>errs.push('rej '+(e.reason&&e.reason.stack||e.reason+'').slice(0,300)));
window.its=()=>[...document.querySelectorAll('#mn [data-i]')];window.ttl=()=>(document.querySelector('#mn h2')||document.querySelector('#mn')).innerText.slice(0,40);
window.fz=async(open,depth=2,max=90)=>{const h=HW,x=h.x_,log=[];let n=0;const T0=performance.now();
 const go2=async(d,path)=>{const c=Math.min(its().length,max);for(let i=0;i<c;i++){if(performance.now()-T0>45000)return;const L=its();if(!L[i])break;const t=L[i].innerText.split('\\n')[0],a=ttl(),k0=its().length;if(/불러|나가기|판매|팔기|닫기/.test(t))continue;const e0=errs.length;try{L[i].click()}catch(e){errs.push('click '+e.message)}n++;await R(1);if(errs.length>e0)log.push(path+'>'+t+': '+errs[e0]);if(!h.G.ui){await open();await R(2);for(const p of path.split('>').slice(1)){const b=its().find(b=>b.innerText.startsWith(p));b&&b.click();await R(1)}continue}const b=ttl();if(b!==a&&d>1){await go2(d-1,path+'>'+t);x('on')();await R(1)}else if(b!==a){x('on')();await R(1)}}};
 await open();await R(3);log.push('OPEN '+ttl()+' '+its().length);await go2(depth,'');x('qt')();await R(3);return [n,log.slice(0,14)]}"""
S="async()=>{await shot()}"
with P() as p:
    start(p); p.ev("()=>{"+D+"}")
    N="const h=HW,x=h.x_,Nn=x('Nn')"
    for a in sys.argv[1:]:
        k,js=a.split('::'); print(k, json.dumps(p.ev("async()=>{"+N+";"+js+"}"),ensure_ascii=False)[:2500]); p.ev(S); p.shot('z_'+k)
    print(p.ev("()=>[errs.slice(0,5),HW.G.errN]"))
