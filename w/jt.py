from base import *
import sys
with P() as p:
    start(p,1280,720)
    for i,(k,xx) in enumerate([a.split('@') for a in sys.argv[1:]]):
        print(p.ev("""async()=>{const x=HW.x_;window.kd=(c,d)=>window.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}));let done=0;x('Zt').me&&(x('Zt').me.dead=1);x('xr')('%s',0,{air:[6000,900,3000,2.2]}).then(()=>done=1);for(let i=0;i<60&&!done;i++)await R(5);await R(120);%s;await R(40);await shot();return [HW.G.mode,HW.G.errN,x('Zt').me&&x('Zt').me.p.toArray().map(v=>v|0)]}"""%(k,xx or '0'))); p.shot('j%d'%i)
    if len(sys.argv)<3:
     print(p.ev("""async()=>{const x=HW.x_;x('hwnMap')(1);await R(20);await shot();return x('hwnMap').length}""")); p.shot('jm')
