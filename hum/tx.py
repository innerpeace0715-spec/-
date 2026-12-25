# 얼굴 피부 그림 12장 (1024): RGB=목 피부에 대한 비율(제곱근/1.6), A=높이(모공·주름) / 속눈썹·눈은 A=투명도
from hd import *
os.makedirs('out/tx',exist_ok=True)
rng=np.random.default_rng(7)
b0,rc0,rot0=ISL[0]
# 얼굴 섬의 꼭짓점 → 새 그림 자리
VU=np.full((len(P0),2),np.nan);r0=np.isin(RG[FV],[0]).all(1);inb=((UV[FU]>=np.array(b0[:2]))&(UV[FU]<=np.array(b0[2:]))).all(-1).all(1);VU[FV[r0&inb].ravel()]=mp(UV,ISL[0])[FU[r0&inb].ravel()]
def tris(dst,src,sp,dp):
    """그림 조각을 삼각형마다 옮겨 그린다"""
    x0=np.floor(dp.min(0)).astype(int)-1;x1=np.ceil(dp.max(0)).astype(int)+2;x0=np.maximum(x0,0);x1=np.minimum(x1,[dst.shape[1],dst.shape[0]])
    if (x1<=x0).any():return
    M=cv2.getAffineTransform((dp-x0).astype(np.float32),sp.astype(np.float32));w,h=x1-x0;p=cv2.warpAffine(src,M,(int(w),int(h)),flags=cv2.INTER_AREA|cv2.WARP_INVERSE_MAP if 0 else cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_CONSTANT)
    m=np.zeros((h,w),np.uint8);cv2.fillConvexPoly(m,np.round((dp-x0)*16).astype(np.int32),255,shift=4);k=m>0;d=dst[x0[1]:x1[1],x0[0]:x1[0]];d[k]=np.maximum(d[k],p[k])
def brow(n):
    it=item('eyebrows',n);q=prox(it['file'],PM);t=cv2.imread(TX+it['material']['diffuse'],cv2.IMREAD_UNCHANGED)
    if t.ndim==2 or t.shape[2]<4:from PIL import Image;t=np.array(Image.open(TX+it['material']['diffuse']).convert('RGBA'))
    a=cv2.GaussianBlur(t[...,3].astype(np.float32)/255,(0,0),.8);p=np.einsum('ij,ijk->ik',q['w'],VU[q['refs']])*1024;o=np.zeros((1024,1024),np.float32);A,B_=tri(q['F'],q['U']);h,w=a.shape
    for f,u_ in zip(A,B_):
        if np.isnan(p[f]).any():continue
        tris(o,a,np.stack([q['uv'][u_][:,0]*w,(1-q['uv'][u_][:,1])*h],1),p[f])
    return o
def pt3(g,H):  # 그림 자리마다의 얼굴 좌표 (수염·화장 자리 잡기)
    h=H[g];o=np.full((1024,1024,3),-9,np.float32);m=h['p']==0;px=h['uv']*1024
    for f in h['F'][m[h['F'][:,0]]]:
        p=px[f];x0=np.maximum(np.floor(p.min(0)).astype(int),0);x1=np.minimum(np.ceil(p.max(0)).astype(int)+1,1024);X,Y=np.meshgrid(np.arange(x0[0],x1[0])+.5,np.arange(x0[1],x1[1])+.5);a,b,c=p;d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9:continue
        l0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d;l1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;l2=1-l0-l1;k=(l0>-.02)&(l1>-.02)&(l2>-.02);v=h['V'][f];o[Y[k].astype(int),X[k].astype(int)]=(l0[k][:,None]*v[0]+l1[k][:,None]*v[1]+l2[k][:,None]*v[2])
    return o
FAC=[('m','young_asian_male','eyebrow001',.95,0,0,None),('m','young_asian_male','eyebrow002',.95,.22,0,None),('m','middleage_asian_male','eyebrow001',.95,.10,0,None),('m','middleage_asian_male','eyebrow009',.9,.34,0,None),('m','old_asian_male','eyebrow002',.7,.12,1,None),('m','young_caucasian_male2','eyebrow012',.95,.2,0,None),
('f','young_asian_female','eyebrow010',.75,0,0,(.62,.16,.16,.30)),('f','young_asian_female','eyebrow006',.8,0,0,(.70,.10,.14,.55)),('f','middleage_asian_female','eyebrow011',.75,0,0,(.55,.16,.15,.35)),('f','old_asian_female','eyebrow011',.55,0,1,None),('f','young_caucasian_female2','eyebrow010',.8,0,0,(.66,.22,.20,.35)),('f','young_asian_female','eyebrow012',.8,0,0,(.58,.05,.09,.70))]
enc=lambda r:np.clip(np.sqrt(np.maximum(r,0))/1.6,0,1)
def main():
    H=pickle.load(open('out/head.pkl','rb'));XYZ={g:pt3(g,H) for g in 'mf'};eye=np.array(__import__('PIL.Image',fromlist=['x']).open(TX+'eyes_brown.png').convert('RGBA')).astype(np.float32)/255
    lash=np.array(__import__('PIL.Image',fromlist=['x']).open(TX+'eyelashes_eyelashes01.png').convert('RGBA')).astype(np.float32)/255;teeth=np.array(__import__('PIL.Image',fromlist=['x']).open(TX+'teeth_teeth_base.png').convert('RGBA')).astype(np.float32)/255
    q=eq;fi=np.nonzero(efl==1)[0];uvs=eq['uv'][np.unique(np.concatenate([eq['U'][i] for i in fi]))];cen=(uvs.min(0)+uvs.max(0))/2;print('eye cen',cen)
    out=[];refs=[]
    for n,(g,sk_,br,ba,sb,old,lip) in enumerate(FAC):
        a=im(f'skin_{sk_}_bare.jpg');o=np.zeros((1024,1024,3),np.float32)
        for i in ISL:warp(a,i,o)
        L=lin(o);ref=L[790:1005,30:330].reshape(-1,3).mean(0);xyz=XYZ[g];V=H[g]['V'];ok=xyz[...,0]>-5
        # 원본 사진의 큰 얼룩을 줄이고 왼쪽 오른쪽 명암을 맞춘다
        r=L/ref;c0=xyz.copy();x,y,z=xyz[...,0],xyz[...,1],xyz[...,2];ey=np.array(H[g]['eye'][0])
        # 코와 눈 둘레의 지나친 붉은 기를 목 색 쪽으로 당긴다
        rd=np.clip((r[...,0]/np.maximum(r[...,1],1e-3)-1.10)/.5,0,1)*np.exp(-((x/.024)**2+((y-1.632)/.030)**2))*(z>.08);rd=cv2.GaussianBlur((rd*ok).astype(np.float32),(0,0),3)[...,None];gy=r.mean(2,keepdims=True);r=r*(1-rd*.6)+gy*np.array([1.03,.99,.97])*rd*.6
        lum=r.mean(2);
        # 입술
        lc=np.array([0,1.5805]);
        redness=np.clip((r[...,0]/np.maximum(r[...,1],1e-3)-1.22)*4,0,1)*(np.abs(x)<.036)*(np.abs(y-1.585)<.022)*(z>.09)*ok;redness=cv2.GaussianBlur(redness.astype(np.float32),(0,0),2.2)
        if lip is not None:t=np.array(lip[:3])*np.clip(lum,.55,1.5)[...,None]*1.25;r=r*(1-redness[...,None]*lip[3])+t*redness[...,None]*lip[3]
        # 볼과 코끝 붉은 기, 눈 밑 그늘
        ex=np.exp(-(((np.abs(x)-.043)/.016)**2+((y-1.615)/.013)**2))*(z>.05);nz=np.exp(-((x/.012)**2+((y-1.618)/.010)**2))*(z>.13)
        r*=1+ex[...,None]*np.array([.10,-.05,-.03])*(1.3 if g=='f' else .6)+nz[...,None]*np.array([.0,.0,.0])
        # 수염 자국
        if sb:
            m=np.clip((1.600-y)/.012,0,1)*np.clip((y-1.520)/.012,0,1)*np.clip((z-.045)/.03,0,1)*(1-np.clip(redness*1.6,0,1))*np.clip((np.abs(x)-.0)/.01+.8,0,1);m*=1-.75*np.exp(-(((np.abs(x)-.040)/.014)**2+((y-1.600)/.016)**2));m=cv2.GaussianBlur((m*ok).astype(np.float32),(0,0),4);s_=rng.random((1024,1024)).astype(np.float32);s_=cv2.GaussianBlur(s_,(0,0),.6);s_=(s_>.56).astype(np.float32);s_=cv2.GaussianBlur(s_,(0,0),.5);r=r*(1-m[...,None]*sb*(.38+.75*s_[...,None])*np.array([.80,.80,.78]))
        # 눈썹: 털 그림을 얼굴에 새긴다
        b=brow(br);b=np.clip(b*1.25,0,1)*ba;hc=np.array([.42,.42,.42]) if old else np.array([.085,.065,.055]);r=r*(1-b[...,None])+hc*b[...,None]
        # 눈꺼풀 가장자리 (속눈썹 뿌리)
        d=np.hypot((np.abs(x)-ey[0])/1.0,(y-ey[1])/.62);
        # 높이: 밝기의 잔결 + 모공
        gl=r.mean(2).astype(np.float32);hp=gl-cv2.GaussianBlur(gl,(0,0),5);po=rng.normal(0,1,(1024,1024)).astype(np.float32);po=cv2.GaussianBlur(po,(0,0),1.1)-cv2.GaussianBlur(po,(0,0),2.2);h=.5+hp*(1.1 if 'young' in sk_ else 1.7)+po*.16*np.clip((z-.02)/.05,.25,1)
        # 두피: 머리카락 밑은 어둡게
        cap=np.clip((y-1.690)/.03,0,1);cap=np.maximum(cap,np.clip((.028-z)/.03,0,1)*np.clip((y-1.60)/.03,0,1));cap=cv2.GaussianBlur((cap*ok).astype(np.float32),(0,0),5)
        if n%6==0 or 1:
            mk=np.zeros((1024,1024),np.uint8);px=H[g]['uv']*1024
            for f in H[g]['F'][H[g]['p'][H[g]['F'][:,0]]==0]:cv2.fillConvexPoly(mk,np.round(px[f]*16).astype(np.int32),255,shift=4)
            mk=cv2.erode(mk,np.ones((3,3),np.uint8));ix=__import__('scipy.ndimage',fromlist=['x']).distance_transform_edt(mk==0,return_distances=False,return_indices=True);r=r[ix[0],ix[1]];h=h[ix[0],ix[1]]
        T=np.zeros((1024,1024,4),np.float32);T[...,:3]=enc(r);T[...,3]=np.clip(h,0,1)
        x0,y0,x1,y1=CE;s=.47;w=1024;X,Y=np.meshgrid(np.arange(x1-x0),np.arange(y1-y0));u_=(X+.5)/(x1-x0)-.5;v_=.5-(Y+.5)/(y1-y0);e=cv2.remap(eye,((cen[0]+u_*s)*w-.5).astype(np.float32),((1-(cen[1]+v_*s))*w-.5).astype(np.float32),cv2.INTER_LINEAR);T[y0:y1,x0:x1]=np.concatenate([np.sqrt(lin(e[...,:3])),e[...,3:]*0+1],2)
        x0,y0,x1,y1=CL;T[y0:y1,x0:x1]=0;T[y0:y1,x0:x1,3]=cv2.resize(lash[...,3],(x1-x0,y1-y0),interpolation=cv2.INTER_AREA)*(1. if g=='f' else .75)
        x0,y0,x1,y1=CT;t=cv2.resize(teeth[...,:3],(x1-x0,y1-y0),interpolation=cv2.INTER_AREA);T[y0:y1,x0:x1,:3]=np.sqrt(lin(t));T[y0:y1,x0:x1,3]=.5
        out.append((np.clip(T,0,1)*255+.5).astype(np.uint8));refs.append(ref.tolist())
    np.save('out/tx/face.npy',np.stack(out));print(np.round(refs,3).tolist())
    s=np.concatenate([np.concatenate([cv2.resize(t[...,:3],(400,400),interpolation=cv2.INTER_AREA) for t in out[k:k+6]],1) for k in(0,6)]);cv2.imwrite('out/faces.jpg',s[...,::-1])
if __name__=='__main__':main()
