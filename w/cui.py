from base import *
import sys,time
W,H,M=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
with P() as p:
    p.cd=p.c.new_cdp_session(p.pg);p.cd.send("Emulation.setDeviceMetricsOverride",dict(width=W,height=H,deviceScaleFactor=1,mobile=False))
    p.load();time.sleep(1.5);p.shot(f'cu{M}0')
    print(p.ev("""async()=>{const s=ms=>new Promise(r=>setTimeout(r,ms));const click=t=>{const b=[...document.querySelectorAll('#mn [data-i]')].find(b=>b.textContent.includes(t));if(b)b.click();return !!b};
     const L=[[...document.querySelectorAll('#mn [data-i]')].map(b=>b.innerText)];click('새로 시작');await s(200);click('보통');await s(200);click('기록 1');await s(300);click('새로 시작');for(let i=0;i<100&&!document.querySelector('#cmc');i++)await s(100);await s(700);L.push(!!document.querySelector('#cmc'),document.querySelector('.sk')?.className);return L}"""))
    for k in range(4):
        n=p.ev("""async(k)=>{const s=ms=>new Promise(r=>setTimeout(r,ms));const c=document.querySelector('#cmc');let pg=c.querySelector('.hd span').textContent,n=0;for(;n<30;n++){const x=HW.x_('hxcS'),x2=HW.x_('hxcP');const L=x2[x.p][1],q=L[x.c];if(x.c===L.length-1&&x.b>=q.length-2)break;c.click();await s(60)}await s(900);return [pg,n,c.querySelector('.sk').className]}""",k);print(n)
        p.shot(f'cu{M}{k+1}');p.ev("()=>{document.querySelector('#cmc').click()}");time.sleep(.3)
