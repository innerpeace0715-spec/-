from base import *
with P() as p:
    start(p); p.ev(open('bot.js').read())
    for n in [3,4,5,6,7]:
        r=p.ev("""async()=>{const h=HW,x=h.x_,n=%d;say.length=0;x('Mi')(x('hxsQ')(n));for(let i=0;i<80;i++){await R(8);if(document.body.classList.contains('dlg')){if(n===3&&!window._s){window._s=1;await shot();return 'SHOT'}await dlg()}else if(!x('Xt').on)break;await sl(30)}return [n,x('hxsE')[n][0],'대사'+say.length,!!x('Xt').on,x('M').flags.ce,h.G.errN||0,document.body.className]}"""%n)
        if r=='SHOT':
            p.shot('sc');r=p.ev("""async()=>{const h=HW,x=h.x_;for(let i=0;i<80;i++){await R(8);if(document.body.classList.contains('dlg'))await dlg();else if(!x('Xt').on)break;await sl(30)}return ['3+',say.length,!!x('Xt').on]}""")
        print(r,flush=True)
