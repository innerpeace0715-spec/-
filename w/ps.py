import studio,json
from base import *
from PIL import Image
JS=studio.JS.replace("if(/leaf/.test(m[0]))o.side=2;return o});","if(/leaf/.test(m[0])){o.side=2;o.map=lt;o.color.set('#fff');o.alphaTest=.42}return o});").replace("const pm=","const lt=await new Promise(f=>new T.TextureLoader().load('t/leaf.webp',f));lt.flipY=false;lt.colorSpace='srgb';const pm=")
V=[(['wheel0'],[[1.1,3.6,.6,0,34]]),(['wheel1'],[[1.1,3.6,.6,0,34]]),(['wheel2'],[[1.1,3.6,.6,0,34]]),(['tree_b'],[[.6,15,3,3.6,36]]),(['tree_g'],[[.6,18,3,4.6,36]]),(['tree_j'],[[.6,27,3,6.6,36]]),(['lamp'],[[.9,5,8.2,8.1,40]]),(['bench'],[[.6,3,1.3,.45,34]]),(['busstop'],[[.6,7.5,1.9,1.4,38]]),(['bin'],[[.6,2.4,1.2,.5,34]]),(['vend'],[[.4,3.6,1.4,.95,34]]),(['n_rck'],[[.9,4.2,1.4,.5,34]]),(['n_kck'],[[1.1,2.6,1.1,.55,34]]),(['n_caf'],[[.6,5.4,1.9,1.1,34]]),(['n_dmp'],[[.4,3,1.1,.3,34]]),(['n_pla'],[[.5,3,1.1,.4,34]]),(['n_pbx'],[[.5,3.4,1.3,.7,34]]),(['n_hyd'],[[.5,1.9,.9,.4,34]]),(['n_abd'],[[.5,2.4,.9,.5,34]]),(['n_acu'],[[.5,2.2,.8,.35,34]])]
with P() as p:
    start(p,1280,720,out=0);I=[]
    for k,v in V:
        r=p.pg.evaluate(JS,['t/props.json',k,'#8a1f1c',v,400,300,None]);p.dpr(r[0],r[1],1);p.pg.screenshot(path='/tmp/x.png',clip=dict(x=0,y=0,width=r[0],height=r[1]));I.append(Image.open('/tmp/x.png').convert('RGB'));p.ev("()=>{const c=[...document.querySelectorAll('canvas')].pop();c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();c.remove()}")
    C=Image.new('RGB',(2000,1200))
    for i,a in enumerate(I):C.paste(a,(i%5*400,i//5*300))
    C.save('st3.png')
