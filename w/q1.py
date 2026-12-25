from base import *
with P() as p:
    start(p)
    print(p.ev("""async()=>{const h=HW,x=h.x_;window.kd=(c,d)=>window.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}));const o=[];for(const m of ['car_msc','car_mev','car_mnk']){const c=await car(m);o.push(JSON.stringify(x('ie')[m]).slice(0,600));kd('KeyW',1);await R(30);o.push([c.thr,c.gear,c.rpm,c.on,c.eng,c.fuel,c.s,c.hb,c.brkI,c.sp.torq,c.sp.gears&&c.sp.gears.length,Object.keys(c.sp).join()].join('|'));kd('KeyW',0);await foot()}return o}"""))
