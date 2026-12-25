import sys;from mo import *
import cv2
L=[]
for a in sys.argv[2:]:
    n,*r=a.split(':');L.append((a,clip(n,float(r[0]) if r else 0,float(r[1]) if len(r)>1 else None)))
strip(L,'/home/user/-/hum/out/_s.png',n=16,sz=118);cv2.imwrite(sys.argv[1],cv2.imread('/home/user/-/hum/out/_s.png'))
