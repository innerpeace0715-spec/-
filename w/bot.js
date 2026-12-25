()=>{const h=HW,x=h.x_,S=h.P,G=h.G;window.kd=(c,d)=>window.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}));
window.tap=async c=>{kd(c,1);await R(3);kd(c,0);await R(2)};
window.mi=t=>{const b=[...document.querySelectorAll('#mn [data-i]')].find(b=>b.textContent.includes(t));if(b)b.click();return !!b};
window.tt_=()=>{const d=x('dc');const t=d[d.length-1];return t?(typeof t.title==='function'?t.title():t.title):null};
window.say=[];window.dlg=async()=>{let n=0;while(document.body.classList.contains('dlg')&&n++<200){const e=document.querySelector('#dl');const s=e.innerText.slice(0,80);if(say[say.length-1]!==s)say.push(s);const c=[...e.querySelectorAll('.ch button,.ch [data-c],.ch>*')];if(c.length)c[0].click();else (e.querySelector('.bx')||e).click();await R(2);await sl(5)}return n};
window.put=async(q,r=0)=>{const o=x('hxtO')();if(G.mode==='car'&&G.car){const c=G.car;const y=x('Ue')(q.x,q.z,q.y+3);c.p.set(q.x,y+c.sp.cg+.15,q.z-r);c.v.multiplyScalar(.2);c.w.set(0,0,0)}else{const y=x('Ue')(q.x,q.z,(q.y??o.y)+3);S.p.set(q.x,y+.05,q.z-r);S.v.set(0,0,0)}await R(4)};}
