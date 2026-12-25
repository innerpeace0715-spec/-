# 그림 묶기: 위=RGB, 아래=A 를 세로로 이어 webp 로 저장 (투명도 때문에 색이 상하지 않게)
from hd import *
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as TP
D='/home/user/-/f/site/assets/hum/';os.makedirs(D,exist_ok=True)
def sv(n,rgb,a,q):Image.fromarray(np.concatenate([rgb,np.repeat(a[...,None],3,2)],0)).save(D+n+'.webp',quality=q,method=5);return n,os.path.getsize(D+n+'.webp')
def hair(id):
    m=item('hair',id)['material'];t=np.array(Image.open(TX+m.get('dye',m['diffuse'])).convert('RGBA').resize((1024,1024),Image.LANCZOS)).astype(np.float32)/255
    a=t[...,3];L=lin(t[...,:3]).mean(2);k=a>.5;L=L/max(np.percentile(L[k],60),1e-3);L=np.clip(L,0,2.5)
    # 투명한 곳의 명암은 둘레에서 채운다
    w=cv2.GaussianBlur(k.astype(np.float32),(0,0),6)+1e-3;b=cv2.GaussianBlur(L*k,(0,0),6)/w;L=np.where(k,L,b)
    g=np.clip(np.sqrt(L)/1.6,0,1);h=cv2.GaussianBlur(g,(0,0),1.2);nx=np.clip(.5-cv2.Sobel(h,cv2.CV_32F,1,0)*1.2,0,1);ny=np.clip(.5+cv2.Sobel(h,cv2.CV_32F,0,1)*1.2,0,1);return (np.dstack([g,nx,ny])*255+.5).astype(np.uint8),(a*255+.5).astype(np.uint8)
def main():
    J=[];F=np.load('out/tx/face.npy');C=np.load('out/tx/cloth.npy');items,tex,LAY=pickle.load(open('out/items.pkl','rb'))
    with TP(4) as p:
        for i,t in enumerate(F):J.append(p.submit(sv,f'f{i}',t[...,:3],t[...,3],88))
        for i,t in enumerate(C):J.append(p.submit(sv,f'c{i}',t[...,:3],t[...,3],86))
        for i,n in enumerate(tex):r,a=hair(n);J.append(p.submit(sv,f'h{i}',r,a,84))
        R=[j.result() for j in J];print(R,sum(x[1] for x in R))
main()
