from base import *
with P() as p:
  start(p,640,360,out=0)
  print(p.ev("""()=>{const x=HW.x_,rc=x('rc');const bad=[];for(const k in rc.geo){const g=rc.geo[k];if(g&&g.ok&&!g.p&&!x('hwxNG')[k]&&!/^car_.*_k/.test(k)&&!Object.values(x('hwvN_')).length)bad.push(k)}const w=x('Ws');const o=[];for(const m in x('ie')){for(const s of['','_l','_f','_in','_dl','_dr','_hd']){const k=m+s;if(!x('Fo')(k))continue;if(x('hwvN_')[m]&&!/_l|_f/.test(s))continue;try{w(k)}catch(e){o.push(k+':'+Object.keys(rc.geo[k]||{}))}}}return [bad.slice(0,20),o]}"""))
