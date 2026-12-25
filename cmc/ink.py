import cv2,numpy as np,glob,os,sys
def ink(p,o):
    im=cv2.imread(p);im=cv2.resize(im,(1920,1289),interpolation=cv2.INTER_CUBIC)
    b=im
    for _ in range(4):b=cv2.bilateralFilter(b,9,38,9)
    hsv=cv2.cvtColor(b,cv2.COLOR_BGR2HSV).astype(np.float32);v=hsv[...,2]/255;v=np.clip((v-.03)*1.12,0,1)**.86
    # 명암을 다섯 단으로 부드럽게 나눈다
    n=5;q=np.floor(v*n);f=v*n-q;f=np.clip((f-.38)/.24,0,1);lv=(q+f)/n;v2=.72*lv+.28*v
    hsv[...,1]=np.clip(hsv[...,1]*1.28+4,0,235);hsv[...,2]=np.clip(v2*255,0,255);c=cv2.cvtColor(hsv.astype(np.uint8),cv2.COLOR_HSV2BGR).astype(np.float32)
    g=cv2.cvtColor(b,cv2.COLOR_BGR2GRAY).astype(np.float32)
    # 굵기가 다른 먹선 두 겹
    def dog(s,k=1.6,t=.985,ph=.09):
        a=cv2.GaussianBlur(g,(0,0),s);d=a-t*cv2.GaussianBlur(g,(0,0),s*k);return np.where(d>-1.2,1,1+np.tanh(ph*4*(d+1.2)))
    e=np.minimum(dog(1.5),dog(2.8));e=cv2.GaussianBlur(e.astype(np.float32),(0,0),.8);e=np.clip((e-.35)/.5,0,1)
    # 그늘에 망점
    h,w=g.shape;yy,xx=np.mgrid[0:h,0:w].astype(np.float32);a=.785;p_=11.;u=(xx*np.cos(a)+yy*np.sin(a))/p_;t=(-xx*np.sin(a)+yy*np.cos(a))/p_
    d=np.hypot(u-np.round(u),t-np.round(t));L=cv2.GaussianBlur(g,(0,0),6)/255;r=np.clip((.46-L)*.95,0,.40);dots=np.clip((d-r)*p_/1.6+.5,0,1);dots=np.where(L<.46,.80+.20*dots,1)
    c=c*(e*dots)[...,None];pa=np.array([222,238,246],np.float32);c=c*(.94+.06*pa/255)
    c=np.clip(c+10*(1-c/255),0,255).astype(np.uint8);c=cv2.resize(c,(1120,752),interpolation=cv2.INTER_AREA);cv2.imwrite(o,c,[cv2.IMWRITE_JPEG_QUALITY,80])
for p in sorted(glob.glob('/home/user/-/cmc/[a-d][0-9].png')):
    if len(sys.argv)<2 or os.path.basename(p)[:2] in sys.argv[1:]:ink(p,'/home/user/-/f/site/assets/cmc/'+os.path.basename(p)[:2]+'.jpg')
f=sorted(glob.glob('/home/user/-/f/site/assets/cmc/*.jpg'));im=[cv2.resize(cv2.imread(x),(480,322)) for x in f]
while len(im)%4:im.append(im[0]*0)
cv2.imwrite('/home/user/-/cmc/_m.jpg',np.vstack([np.hstack(im[i:i+4]) for i in range(0,len(im),4)]))
