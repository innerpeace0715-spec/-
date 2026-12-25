from t import *
import sys,json
from PIL import Image
a0,a1=int(sys.argv[1]),int(sys.argv[2]);out=sys.argv[3];R='-r' in sys.argv;night='-n' in sys.argv
ca=['car_van','car_sed','car_suv','car_fer'];cols=[('#d9dbdc','#15171a'),('#1b2d52','#d9a520'),('#7a1d1a','#f2f2ef'),('#2a6a72','#e3d6b8')]
with P() as p:
    p.dpr(560,350,1.6)
    if R: p.load(); p.ev(open('boot.js').read()); p.ev('()=>{HW.emit("tp",{x:1200,z:1200});HW.close();}')
    p.shot('_z');ims=[]
    for i in range(a0,a1+1):
        c=cols[i%4];p.ev(open('one.js').read(),[ca[i%4],1.0,5.6,1.9,0,0,{'col':c[0],'wcol':c[1],'wrap':i,'min':(22*60 if night else 660)},38]); p.shot('_o'); ims.append(Image.open('_o.png').convert('RGB').resize((560,350),1))
    w=4;H=(len(ims)+w-1)//w
    im=Image.new('RGB',(560*w,350*H))
    for i,m in enumerate(ims): im.paste(m,(560*(i%w),350*(i//w)))
    im.save(out+'.png')
    print(p.ev('()=>HW.G.errN'))
