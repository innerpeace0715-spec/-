from base import *
with P() as p:
    start(p,out=0)
    print(p.ev("""()=>{const x=HW.x_,o=[];for(const k of ['car_sed','car_sed_dl','car_sed_dr','car_sed_hd','car_sed_in','car_suv','car_suv_dl','car_hat','car_hat_dl','car_ev','car_ev_dl','car_por','car_por_dl']){const g=x('hwxCar0')(k);const b=[9,-9,9,-9,9,-9];for(let i=0;i<g.m.length;i++)for(let j=0;j<3;j++){const v=g.p[i*3+j];b[j*2]=Math.min(b[j*2],v);b[j*2+1]=Math.max(b[j*2+1],v)}o.push(k+' '+g.m.length+' '+b.map(v=>v.toFixed(2)).join(' '))}return o.join('\\n')+'\\n'+JSON.stringify(['car_suv','car_hat','car_ev','car_por','car_lux'].map(k=>[k,x('Kc')[k]]))}"""))
