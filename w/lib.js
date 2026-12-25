()=>{const h=HW;window.sl=ms=>new Promise(r=>setTimeout(r,ms));window.R=async(n,f)=>{for(let i=0;i<n;i++){if(f&&f(i))return i;h.step(1/60,1/60);if(i%30===29)await sl(0)}await sl(0);return -1};
 window.go=async(x,z,y)=>{const Y=h.x_('fh')(x,z,(y??h.W.ground(x,z))+2,2);if(h.G.mode==='car'){const c=h.G.car;c.p.set(x,Y+c.sp.cg+.1,z);c.v.set(0,0,0);c.w.set(0,0,0);c.q.setFromAxisAngle(new h.V3(0,1,0),c.h)}h.P.p.set(x,Y+.05,z);h.P.v.set(0,0,0);h.W.stream(x,Y,z,true);await R(12)};
 window.car=async(m='car_sed')=>{const c=new h.Car(m,h.P.p.x,h.P.p.y,h.P.p.z,0);c.p.y+=c.sp.cg;h.phys.push(c);h.G.car=c;h.G.mode='car';await R(5);return c};
 window.foot=async()=>{h.G.car=null;h.G.mode='foot';await R(5)};
 window.act=async(n=200)=>{for(let i=0;i<n;i++){if(h.G.qact){const q=h.G.qact;q.f();return q.label}await R(3)}return null};
 window.win=async(v=1)=>{for(let i=0;i<60;i++){if(h.G.work){h.G.workWin(v);await sl(30);return 1}await R(2)}return 0};
 window.killall=()=>{for(const p of h.Q.peds)if(!p.palx&&!p.dead){p.hp=0;p.post=null;p.st='down';p.tilt=0;p.v3=new h.V3(0,1,0);p.hurt=2;p.t=50}};
 window.St=()=>[h.Q.on&&h.Q.on.t,h.HUD.ob,h.HUD.sub,h.G.mode,h.HUD.task&&h.HUD.task.n,h.G.want.toFixed(1),h.S.money,h.G.errN||0,h.G.ui&&document.querySelector('#mn').innerText.slice(0,260)];
 window.shot=async()=>{h.G.noR=false;await R(4);h.G.noR=true}}
