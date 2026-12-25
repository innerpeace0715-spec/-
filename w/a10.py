from t import *
import sys,json
from PIL import Image
ids=sys.argv[1].split(',');out=sys.argv[2];R='-r' in sys.argv
cols=['#b3322a','#2b5f9a','#d9a520','#8b9096','#1f4a38','#f1f1ee','#c9652a','#4a2f55']
with P() as p:
    p.dpr(640,400,1.6)
    if R: p.load(); p.ev(open('boot.js').read()); p.ev('()=>{HW.emit("tp",{x:1200,z:1200});HW.close();}')
    ims=[]
    p.shot("_z")
    for i,a in enumerate(ids):
        big=a in('car_mon','car_box','car_cmp','car_lim','car_bus')
        p.ev(open('one.js').read(),[a,[.75,2.35][i%2] if '-b' in sys.argv else .8,8 if big else 6.2,2.3,0,0,{'col':cols[i%8]},38]); p.shot('_o%d'%i); ims.append(Image.open('_o%d.png'%i).convert('RGB').resize((640,400),1))
    w=3;H=(len(ims)+w-1)//w
    im=Image.new('RGB',(640*w,400*H))
    for i,m in enumerate(ims): im.paste(m,(640*(i%w),400*(i//w)))
    im.save(out+'.png')
    print(p.ev('()=>HW.G.errN'))
