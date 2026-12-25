# 옷감 그림 13장 (1024): R=명암 비율(제곱근/1.6), G·B=주름 방향, A=부위. 11·12번은 살(남·여): RGB=비율, A=높이
from hd import *
import bk
from scipy import ndimage as nd
def rd(n):
    from PIL import Image;return np.array(Image.open(TX+n).convert('RGBA')).astype(np.float32)/255
enc=lambda r:np.clip(np.sqrt(np.maximum(r,0))/1.6,0,1)
OUT,LAY=pickle.load(open('out/body.pkl','rb'))
def mask(l,parts=None,n=1024,uvs=None):
    m=np.zeros((n,n),np.uint8)
    for k,o in OUT.items():
        f=o['F'][(o['l'][o['F'][:,0]]==l)&((o['p'][o['F'][:,0]]>0) if parts is None else np.isin(o['p'][o['F'][:,0]],parts))]
        uv=o['uv']*[n,-n]+[0,n]
        for t in f:cv2.fillConvexPoly(m,np.round(uv[t]*16).astype(np.int32),255,shift=4)
    return m
def fill(a,m):
    m=cv2.erode(m,np.ones((3,3),np.uint8));ix=nd.distance_transform_edt(m==0,return_distances=False,return_indices=True);return a[ix[0],ix[1]]
def layer(dif,nor,flat=0.,npow=1.,l=0,parts=None,logo=None,white=None,dark=None,det=.0,div=None):
    a=rd(dif);L=lin(a[...,:3]).mean(2);L=cv2.resize(L,(1024,1024),interpolation=cv2.INTER_AREA);m=mask(l);col=cv2.resize(a[...,:3],(1024,1024),interpolation=cv2.INTER_AREA)
    if logo is not None:k=logo(col).astype(np.uint8)*255;k=cv2.dilate(k,np.ones((9,9),np.uint8));L8=(np.clip(np.sqrt(L),0,1)*255).astype(np.uint8);L=((cv2.inpaint(L8,k,5,cv2.INPAINT_TELEA)/255.)**2).astype(np.float32)
    A=np.full((1024,1024),255,np.uint8);R=np.ones_like(L)
    regs=[(m>0)&(np.ones_like(m)>0)]
    if white is not None:w=white(col)&(m>0);A[cv2.dilate(w.astype(np.uint8),np.ones((3,3)))>0]=170;regs=[regs[0]&~w,w]
    if dark is not None:d=dark(col)&(m>0);A[d]=0;regs=[x&~d for x in regs]+[d]
    for q in regs:
        if not q.any():continue
        ref=np.median(L[q]);bl=cv2.GaussianBlur(L,(0,0),30);r=L/max(ref,1e-4)
        if flat:r=1+(L-cv2.GaussianBlur(L,(0,0),3))/max(ref,1e-4)*(1-flat)*.5
        R[q]=np.clip(r[q],.15,2.4)
    n=np.zeros((1024,1024,2),np.float32)
    if nor:t=rd(nor)[...,:2]*2-1;n+=cv2.resize(t,(1024,1024),interpolation=cv2.INTER_AREA)*npow
    if det:h=cv2.GaussianBlur(np.sqrt(np.clip(R,0,2)),(0,0),1.0);n[...,0]-=cv2.Sobel(h,cv2.CV_32F,1,0)*det;n[...,1]+=cv2.Sobel(h,cv2.CV_32F,0,1)*det
    n=np.clip(n,-.95,.95);T=np.dstack([(enc(R)*255).astype(np.uint8),((n*.5+.5)*255).astype(np.uint8),A]);return fill(T,m)
orange=lambda c:((c[...,0]>c[...,2]+.10)&(c[...,0]>.45)|(np.abs(c[...,0]-c[...,2])<.10)&(c.mean(2)>.42)|(c[...,2]<.55)&(c[...,2]>c[...,0]+.28)&(c[...,0]<.05))
def logo04(c):k=orange(c);k[430:]=0;return k
def logof(c):k=orange(c);k[int(1024*.40):]=0;k[int(1024*.60):int(1024*.99),int(1024*.70):]=orange(c)[int(1024*.60):int(1024*.99),int(1024*.70):];return k
def main():
    o=[None]*13;d='outfit_'
    o[LAY['c04']]=layer(d+'male_casualsuit04_dye.jpg',d+'male_casualsuit04_normal.jpg',l=0,logo=lambda c:logo04(cv2.resize(rd(d+'male_casualsuit04.jpg')[...,:3],(1024,1024),interpolation=cv2.INTER_AREA)))
    o[LAY['c02']]=layer(d+'male_casualsuit02_dye.jpg',d+'male_casualsuit02_normal.jpg',l=1,logo=lambda c:(lambda q:(lambda k:(k.__setitem__((slice(430,1024),slice(0,740)),False),k)[1])(orange(q)))(cv2.resize(rd(d+'male_casualsuit02.jpg')[...,:3],(1024,1024),interpolation=cv2.INTER_AREA)))
    o[LAY['c03']]=layer(d+'male_casualsuit03.jpg',d+'male_casualsuit03_normal.jpg',flat=1.,l=2)
    # 야상: 안쪽 줄무늬 셔츠는 흰 셔츠로
    red=lambda c:(c[...,0]>c[...,1]+.055)
    o[LAY['c05']]=layer(d+'male_casualsuit05.jpg',d+'male_casualsuit05_normal.jpg',l=3,white=lambda c:cv2.morphologyEx(red(c).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((15,15)))>0)
    t5=o[LAY['c05']];w=t5[...,3]==170;t5[w,0]=int(enc(np.array(1.))*255)
    tie=lambda c:(c.mean(2)>.42)
    e=layer(d+'male_elegantsuit01.jpg',None,l=4,white=tie,det=.55);X,Y=np.meshgrid(np.arange(1024),np.arange(1024));e[...,3][(X>335)&(X<470)&(Y>10)&(Y<150)&(e[...,3]!=170)]=85;o[LAY['eleg']]=e
    o[LAY['fc02']]=layer(d+'female_casualsuit02_dye.jpg',d+'female_casualsuit02_normal.jpg',l=6,logo=lambda c:logof(cv2.resize(rd(d+'female_casualsuit02.jpg')[...,:3],(1024,1024),interpolation=cv2.INTER_AREA)))
    f=layer(d+'female_elegantsuit01.jpg',d+'female_elegantsuit01_normal.jpg',flat=1.,l=7);o[LAY['fel']]=f
    o[LAY['fsuit']]=layer('outfit_toigo_female_suit.png',None,l=8,white=lambda c:c.mean(2)>.6,flat=.6,det=.3)
    o[LAY['tunic']]=layer(d+'wdg_mycenaean_tunic.jpg',None,l=9,flat=.4,det=.35,logo=lambda c:c.mean(2)<.62)
    o[LAY['halt']]=layer(d+'toigo_halter_dress_midi.jpg',None,l=10,flat=1.)
    # 신발 한 장에 4칸: 운동화, 구두, 단화
    S=np.zeros((1024,1024,4),np.uint8);S[...,0]=int(enc(np.array(1.))*255);S[...,1:3]=128;S[...,3]=255;h=512
    for i,(n,nn) in enumerate((('shoes05',None),('shoes04','shoes04_normal'),('shoes03',None))):
        a=rd(f'outfit_{n}.jpg');c=cv2.resize(a[...,:3],(500,500),interpolation=cv2.INTER_AREA);L=lin(c).mean(2);x0=(i%2)*h+6;y0=h-(i//2)*h+6;v=np.sqrt(L);A=np.full((500,500),255,np.uint8)
        if i==0:A[(v<.30)]=0;r=np.where(A>0,L/.55,L*4+.02)
        else:r=np.clip(L/np.percentile(L[L>.002],70),.25,2.2);A[(c[...,0]>c[...,2]*1.6)&(v<.2)]=0
        if i==1:r=np.clip(.55+.45*r,.3,1.8)
        n2=np.zeros((500,500,2),np.float32)
        if nn:n2=cv2.resize(rd(f'outfit_{nn}.jpg')[...,:2]*2-1,(500,500),interpolation=cv2.INTER_AREA)
        else:q=cv2.GaussianBlur(v,(0,0),1.);n2[...,0]=-cv2.Sobel(q,cv2.CV_32F,1,0)*.8;n2[...,1]=cv2.Sobel(q,cv2.CV_32F,0,1)*.8
        S[y0:y0+500,x0:x0+500]=np.dstack([(enc(r)*255).astype(np.uint8),((np.clip(n2,-.9,.9)*.5+.5)*255).astype(np.uint8),A])
    o[LAY['shoe']]=S
    # 살: 옷 밖으로 나오는 팔·손·다리·목만 남기고 나머지는 지운다
    H=pickle.load(open('out/head.pkl','rb'))
    for i,(g,n) in enumerate((('m','young_asian_male'),('f','young_asian_female'))):
        a=cv2.resize(rd(f'skin_{n}_bare.jpg')[...,:3],(1024,1024),interpolation=cv2.INTER_AREA);L=lin(a);ref=L[int(.03*1024):int(.11*1024),int(.27*1024):int(.48*1024)].reshape(-1,3).mean(0);r=L/ref
        m=np.zeros((1024,1024),np.uint8)
        for k,q in list(OUT.items())+[('h',H[g])]:
            if k[-1] not in(g,'h'):continue
            pr=q['p'];f=q['F'][(pr[q['F'][:,0]]==(1 if k=='h' else 0))];uv=q['uv']*[1024,-1024]+[0,1024] if k!='h' else q['uv']*1024
            for t in f:
                if k!='h' and np.abs(q['V'][t][:,0]).max()<.21 and q['V'][t][:,1].max()>.93 and q['V'][t][:,1].min()<1.40:continue
                cv2.fillConvexPoly(m,np.round(uv[t]*16).astype(np.int32),255,shift=4)
        gl=r.mean(2).astype(np.float32);hp=gl-cv2.GaussianBlur(gl,(0,0),4);T=np.dstack([enc(r),np.clip(.5+hp*1.6,0,1)]);T=(np.clip(T,0,1)*255+.5).astype(np.uint8);T=fill(T,m);k=nd.distance_transform_edt(m==0)>14;T[k]=[int(enc(np.array(1.))*255)]*3+[128];o[11+i]=T
    np.save('out/tx/cloth.npy',np.stack(o))
    s=[cv2.resize(t[...,[0,1,2]],(400,400),interpolation=cv2.INTER_AREA) for t in o]+[cv2.resize(cv2.cvtColor(o[k][...,3],cv2.COLOR_GRAY2RGB),(400,400)) for k in(3,4,8,5,0)];cv2.imwrite('out/cloth.jpg',np.concatenate([np.concatenate(s[k:k+6],1) for k in(0,6,12)])[...,::-1])
if __name__=='__main__':main()
