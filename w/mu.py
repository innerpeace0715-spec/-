from base import *
import sys
W,H,M=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
with P() as p:
    start(p,W,H); p.ev(open('bot.js').read())
    p.ev("async()=>{HW.x_('hxgOpen')();await sl(300);const i=document.querySelector('#gd input');if(i){i.value='총 어디서 사';i.dispatchEvent(new Event('input',{bubbles:true}))}await sl(300)}");p.shot('mu'+M+'1')
    print(p.ev("async()=>{const i=document.querySelector('#gd input');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));await sl(200);const e=document.querySelector('#gd');return [e.innerText.length,e.scrollWidth,innerWidth]}"));p.shot('mu'+M+'2')
    p.ev("async()=>{const b=[...document.querySelectorAll('#gd button')].find(b=>/닫기|×/.test(b.textContent));b&&b.click();await sl(200);HW.x_('Mi')(HW.x_('hxtQ')(-1));for(let i=0;i<40&&tt_()!=='공터 연습장';i++)await R(10);await shot()}");p.shot('mu'+M+'3')
    p.ev("async()=>{mi('지도와 느낌표');await R(30);await shot()}");p.shot('mu'+M+'4')
