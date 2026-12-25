from t import *
with P() as p:
    # new game through menus
    print(p.ev('''async()=>{const h=HW,s=ms=>new Promise(r=>setTimeout(r,ms));
      const click=t=>{const b=[...document.querySelectorAll('#mn [data-i]')].find(b=>b.textContent.includes(t));if(!b)return 'no '+t;b.click();return t};
      const o=[];o.push(click('새로 시작'));await s(300);o.push(click('보통')||0);await s(300);o.push(document.querySelector('#mn').innerText.slice(0,200));
      return o}'''))
    p.shot('m')
