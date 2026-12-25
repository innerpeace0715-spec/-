from base import *
with P() as p:
    start(p,480,270)
    print(p.ev("""async()=>{const x=HW.x_;let done=0;x('xr')('jet_ces',0,{air:[6000,900,3000,2.2]}).then(()=>done=1);for(let i=0;i<60&&!done;i++)await R(5);const i=x('Zt').me;const A=x('hwnAp')();x('hwnSet')([{x:2000,z:4000,n:'경유지 1'},A[0]]);i.ap={h:0,y:900};const o=[];for(let k=0;k<70&&x('hwn').wp.length&&!i.dead;k++){await R(300);const G=x('hwn').g;k%4==0&&o.push([i.p.x|0,i.p.y|0,i.p.z|0,G&&(G.tot|0),G&&(G.xt|0),x('hwn').wp.length,x('ht').ils?1:0]);if(!i.ap&&k>2){o.push(['ap off',i.p.x|0,i.p.y|0,i.p.z|0,G&&(G.tot|0),x('ht').ils?1:0,x('hwn').civ.length]);break}}return JSON.stringify([o,i.dead,HW.G.errN])}"""))
