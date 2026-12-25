async()=>{const h=HW,s=ms=>new Promise(r=>setTimeout(r,ms));
 const click=t=>{const b=[...document.querySelectorAll('#mn [data-i]')].find(b=>b.textContent.includes(t));if(b)b.click();return !!b};
 if(h.G.state!=='play'){click('새로 시작');await s(200);click('보통');await s(200);click('기록 1');await s(300);click('새로 시작');}
 for(let i=0;i<200&&h.G.state!=='play';i++){try{h.x_&&h.x_('hxcS')&&!window.KEEPC&&h.x_('hxcEnd')()}catch(e){}await s(100)}
 for(let i=0;i<60&&!click('이 모습으로 시작');i++)await s(100);for(let i=0;i<30&&!click('바로 시작하기');i++)await s(60);
 if(!h.st0){h.st0=h.step;h.step=(a,b)=>{h.G.t+=a;h.G.dt=a;h.st0(a,b)}} await s(1500);h.G.hold=true;h.S.cheat=true;h.S.flags.god=1;h.S.flags.nocop=1;h.S.flags.easy=1;h.S.story.t=1e9;h.G.noR=true;
 return [h.G.state,h.G.mode,h.Q.on&&h.Q.on.t,!!h.G.inside,h.G.ui];}
