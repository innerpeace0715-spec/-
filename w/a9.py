from t import *
import sys,json
from PIL import Image
L=json.loads(sys.argv[1]);out=sys.argv[2];R='-r' in sys.argv
with P() as p:
    p.dpr(900,520,1.75)
    if R: p.load(); print(p.ev(open('boot.js').read())); 
    p.ev('()=>{HW.emit("tp",{x:1200,z:1200});HW.close();}') if R else 0
    ims=[]
    for i,a in enumerate(L):
        p.ev(open('one.js').read(),a); p.shot('_o%d'%i); ims.append(Image.open('_o%d.png'%i).convert('RGB').resize((900,520),1))
    n=len(ims);w=1 if n==1 else 2;H=(n+w-1)//w
    im=Image.new('RGB',(900*w,520*H))
    for i,m in enumerate(ims): im.paste(m,(900*(i%w),520*(i//w)))
    im.save(out+'.png')
