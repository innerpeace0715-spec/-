from t import *
from PIL import Image
ids='car_sed,car_mus,car_por,car_lam,car_fer,car_suv,car_hat,car_gt3,car_lim,car_ret,car_van,car_hyr'.split(',')
with P() as p:
    p.dpr(640,400,1); p.load(); p.ev(open('boot2.js').read()); p.ev('()=>{HW.emit("tp",{x:1200,z:1200});HW.close();}')
    print(p.ev('(i)=>i.map(k=>[k,!!HW.CARS[k],HW.x_("Ml")[k]?.dtype||0].join(":"))',ids))
    p.shot('_z'); im=Image.new('RGB',(1920,1600))
    for i,a in enumerate(ids):
        p.ev(open('one.js').read(),[a,[.8,2.2][i%2],7,2.6,1,1 if i%3==0 else 0,{'col':['#b3322a','#2b5f9a','#d9a520'][i%3]},38]); p.shot('_o'); im.paste(Image.open('_o.png').convert('RGB'),(640*(i%3),400*(i//3)))
    im.save('doors.png')
