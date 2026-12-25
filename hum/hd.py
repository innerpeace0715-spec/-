# 머리: 얼굴·목·눈·속눈썹·이를 한 모형으로 묶고, 얼굴 모양 20개와 표정 8개의 꼭짓점 차이, 1024 피부 그림 12장을 만든다
import sk
from cmp import *
from bk import vn,tri,NK,skin
import cv2,pickle,sys,os
TX=R+'textures/'
BP={'m':PM,'f':PF}
im=lambda n:cv2.cvtColor(cv2.imread(TX+n),cv2.COLOR_BGR2RGB).astype(np.float32)/255
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
# ----- 바탕 얼굴: MakeHuman 기본값은 눈이 작고 화난 인상이라 부드럽게 고친다 -----
S2=lambda d:d
BASE={'m':{'eyes/eye-scale':.38,'eyes/eye-height2':.42,'eyes/eye-epicanthus':-.15,'eyebrows/eyebrows-trans':.18,'eyebrows/eyebrows-angle':.30,'head/head-scale-horiz':-.35,'cheek/cheek-volume':-.28,'cheek/cheek-bones':-.15,'chin/chin-width':-.40,'chin/chin-prominent':.18,'chin/chin-bones':-.30,'nose/nose-width2':-.35,'nose/nose-width3':-.22,'nose/nose-hump':.22,'nose/nose-scale-depth':.18,'nose/nose-flaring':-.35,'mouth/mouth-angles':.35,'mouth/mouth-scale-horiz':.05,'mouth/mouth-lowerlip-volume':.18,'mouth/mouth-upperlip-volume':.12,'eyes/eye-bag':-.45,'neck/neck-scale-horiz':-.15,'head/head-oval':.30,'forehead/forehead-scale-vert':.10},
      'f':{'eyes/eye-scale':.55,'eyes/eye-height2':.55,'eyes/eye-height1':.18,'eyes/eye-epicanthus':-.25,'eyebrows/eyebrows-trans':.30,'eyebrows/eyebrows-angle':.35,'head/head-scale-horiz':-.45,'cheek/cheek-volume':-.12,'cheek/cheek-bones':-.30,'chin/chin-width':-.70,'chin/chin-bones':-.55,'chin/chin-height':-.20,'nose/nose-width2':-.50,'nose/nose-width3':-.42,'nose/nose-scale-horiz':-.25,'nose/nose-point':.25,'nose/nose-hump':.10,'nose/nose-flaring':-.40,'mouth/mouth-angles':.45,'mouth/mouth-scale-horiz':-.12,'mouth/mouth-lowerlip-volume':.35,'mouth/mouth-upperlip-volume':.30,'eyes/eye-bag':-.60,'head/head-oval':.45,'mouth/mouth-cupidsbow':.25}}
# 얼굴 모양 10개씩: 바탕에서 더해지는 값
ID10={'m':[
 {'head/head-square':.35,'chin/chin-width':.25,'eyebrows/eyebrows-trans':-.25,'nose/nose-scale-vert':.20,'mouth/mouth-scale-horiz':.15},
 {'head/head-oval':.40,'eyes/eye-scale':.25,'nose/nose-hump':.30,'nose/nose-scale-depth':.25,'chin/chin-prominent':.20,'cheek/cheek-bones':.25},
 {'head/head-round':.55,'cheek/cheek-volume':.45,'nose/nose-width3':.45,'nose/nose-scale-vert':-.25,'eyes/eye-height2':-.30,'mouth/mouth-lowerlip-volume':.25},
 {'head/head-rectangular':.45,'forehead/forehead-scale-vert':.30,'nose/nose-scale-vert':.35,'eyes/eye-trans':-.20,'mouth/mouth-trans':0,'mouth/mouth-upperlip-volume':-.30,'cheek/cheek-inner':.3},
 {'head/head-invertedtriangular':.45,'chin/chin-width':-.25,'eyes/eye-scale':.20,'eyes/eye-corner1':.25,'nose/nose-width1':-.30,'cheek/cheek-bones':.35},
 {'head/head-diamond':.45,'eyes/eye-height2':-.35,'eyes/eye-corner2':-.25,'nose/nose-width2':.35,'nose/nose-volume':.30,'eyebrows/eyebrows-angle':-.35,'chin/chin-height':.20},
 {'head/head-triangular':.35,'cheek/cheek-volume':.30,'chin/chin-bones':.45,'nose/nose-point':-.25,'nose/nose-flaring':.45,'mouth/mouth-scale-horiz':.25,'neck/neck-scale-horiz':.25},
 {'eyes/eye-scale':-.30,'eyes/eye-epicanthus':-.35,'eyes/eye-trans':.25,'nose/nose-curve':-.35,'mouth/mouth-lowerlip-volume':.45,'mouth/mouth-upperlip-volume':.40,'chin/chin-cleft':.4},
 {'head/head-scale-vert':.30,'nose/nose-scale-depth':.35,'nose/nose-hump':-.35,'nose/nose-width3':-.25,'mouth/mouth-angles':-.30,'cheek/cheek-inner':-.35,'ears/ear-wing':.4},
 {'head/head-scale-vert':-.25,'head/head-round':.25,'chin/chin-height':-.30,'eyes/eye-scale':.35,'eyes/eye-height3':.25,'nose/nose-scale-vert':-.20,'nose/nose-point':.30,'eyebrows/eyebrows-trans':.25}],
 'f':[
 {'head/head-oval':.35,'eyes/eye-scale':.20,'nose/nose-hump':.25,'chin/chin-prominent':.20,'mouth/mouth-scale-horiz':.10},
 {'head/head-round':.45,'cheek/cheek-volume':.35,'eyes/eye-height2':.25,'nose/nose-scale-vert':-.25,'nose/nose-point':.20,'mouth/mouth-scale-horiz':-.15},
 {'head/head-invertedtriangular':.35,'cheek/cheek-bones':.35,'eyes/eye-corner1':.35,'eyes/eye-scale':.10,'nose/nose-width1':-.25,'chin/chin-width':-.20},
 {'head/head-rectangular':.30,'forehead/forehead-scale-vert':.25,'nose/nose-scale-vert':.30,'mouth/mouth-lowerlip-volume':.20,'eyes/eye-height2':-.20,'cheek/cheek-inner':.25},
 {'head/head-diamond':.35,'eyes/eye-epicanthus':-.30,'eyes/eye-corner2':.25,'nose/nose-width2':.25,'mouth/mouth-upperlip-volume':.25,'eyebrows/eyebrows-angle':-.30},
 {'head/head-square':.30,'chin/chin-bones':.35,'nose/nose-width3':.30,'eyes/eye-trans':.20,'mouth/mouth-scale-horiz':.25,'eyebrows/eyebrows-trans':-.20},
 {'head/head-scale-vert':-.20,'cheek/cheek-volume':.20,'eyes/eye-scale':.30,'eyes/eye-height1':.25,'nose/nose-point':.35,'chin/chin-height':-.25,'mouth/mouth-cupidsbow':.3},
 {'head/head-scale-vert':.20,'nose/nose-scale-depth':.30,'nose/nose-curve':-.25,'cheek/cheek-inner':-.30,'mouth/mouth-lowerlip-volume':.30,'eyes/eye-height3':-.20},
 {'eyes/eye-scale':-.30,'eyes/eye-epicanthus':-.40,'nose/nose-volume':.30,'cheek/cheek-bones':.25,'mouth/mouth-angles':-.20,'nose/nose-flaring':.35},
 {'head/head-triangular':.25,'head/head-oval':.20,'mouth/mouth-upperlip-volume':.35,'mouth/mouth-lowerlip-volume':.35,'eyes/eye-corner1':-.25,'eyes/eye-bag':.35,'nose/nose-width1':.25}]}
OLD={'head/head-age':1.0,'eyes/eye-bag':.7,'cheek/cheek-volume':-.35,'neck/neck-double':.55,'mouth/mouth-laugh-lines':.6,'eyes/eye-height2':-.30,'nose/nose-volume':.25,'ears/ear-lobe':.4,'mouth/mouth-lowerlip-volume':-.35,'mouth/mouth-upperlip-volume':-.40,'eyebrows/eyebrows-trans':-.25}
u='expression/units/asian/'
EX=[{u+'eye-left-closure':1,u+'eye-right-closure':1},{u+'mouth-open':.75},{u+'mouth-corner-puller':.8,u+'mouth-part-later':.0},{u+'mouth-depression':.9,u+'eyebrows-left-inner-up':.6,u+'eyebrows-right-inner-up':.6},
 {u+'eyebrows-left-up':.9,u+'eyebrows-right-up':.9,u+'eyebrows-left-inner-up':.4,u+'eyebrows-right-inner-up':.4},{u+'eyebrows-left-down':1,u+'eyebrows-right-down':1,u+'nose-compression':.35},{u+'mouth-pursing':.8,u+'mouth-protusion':.45},{u+'eye-left-slit':.8,u+'eye-right-slit':.8,u+'mouth-upward-retraction':.7,u+'nose-left-elevation':.6,u+'nose-right-elevation':.6}]
KK={'m':KM,'f':KF};XF={'m':{},'f':EXF}
_raw={g:macro(**KK[g],ex=XF[g]) for g in 'mf'};_sc={}
def P_(g,*ds):
    e=dict(XF[g])
    for d in ds:
        for k,v in d.items():e[k]=e.get(k,0)+v
    P=macro(**KK[g],ex={k:v for k,v in e.items() if v or k[0]=='_'})
    b=RG!=255
    if g not in _sc:lo=_raw[g][b][:,1].min();_sc[g]=(lo,17.6/(_raw[g][b][:,1].max()-lo))
    lo,s=_sc[g];P=P.copy();P[:,1]-=lo;P=P*s;P0_=BP[g]
    t=np.clip((P0_[:,1]/10-1.455)/.055,0,1);t=(t*t*(3-2*t))[:,None];return P0_*(1-t)+P*t
# ----- 그림 자리 -----
ISL=[((.632,.135,1.0,.832),(0,0,1024,768),1),((.255,.872,.506,.982),(0,770,360,1022),0),((.750,.004,.932,.144),(362,770,490,866),0)]
CE,CL,CT,CK=(492,770,742,1020),(744,770,1000,1020),(362,870,490,1022),None
def mp(uv,isl):
    (u0,v0,u1,v1),(x0,y0,x1,y1),rot=isl;a=(uv[:,0]-u0)/(u1-u0);b=(uv[:,1]-v0)/(v1-v0)
    if rot:a,b=b,1-a
    return np.stack([(x0+3+a*(x1-x0-6))/1024,(y0+3+(1-b)*(y1-y0-6))/1024],1)   # 그림 y는 아래로
def warp(img,isl,out):
    """원본 그림에서 섬을 떼어 새 자리에 옮긴다"""
    (u0,v0,u1,v1),(x0,y0,x1,y1),rot=isl;X,Y=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1));a=(X-x0-3+.5)/(x1-x0-6);b=1-(Y-y0-3+.5)/(y1-y0-6)
    if rot:uu=1-b;vv=a
    else:uu=a;vv=b
    h,w=img.shape[:2];mx=(u0+uu*(u1-u0))*w-.5;my=(1-(v0+vv*(v1-v0)))*h-.5;out[y0:y1,x0:x1]=cv2.remap(img,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_AREA if 0 else cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def nkisl(g):
    P=BP[g]/10;f=np.array([all(RG[x]!=255) for x in FV]);r=np.isin(RG[FV],[0,1]).all(1);k=f&(~r)&NK(P)[FV].all(1)&~np.isin(RG[FV],[0]).all(1);uv=UV[np.unique(FU[k])];return k,(uv.min(0),uv.max(0))
eq=prox(CAT['eyeMesh'],PM);ec,el,efl=comps(eq);EYD=set(eq['dele'].tolist())
def parts(g,P):
    """얼굴 자리에 붙는 조각들의 꼭짓점 (cm)"""
    return [P]+[prox(f,P)['V'] for f in(CAT['eyeMesh'],CAT['eyelashes'][0]['file'],CAT['teeth'][0]['file'])]
def build(g):
    P=P_(g,BASE[g]);A=parts(g,P);k2,_=nkisl(g);r0=np.isin(RG[FV],[0,1]).all(1);dele=np.isin(FV,list(EYD)).all(1)&(P[FV][:,:,2].max(1)<13.9)&(np.abs(P[FV][:,:,0]).min(1)>1.0)&(P[FV][:,:,1].min(1)>16.2)
    isl=ISL+[((.0,.0,.0,.0),(0,0,0,0),0)];L=[];V=[];F=[];U=[];W_=[];pt=[];src=[]
    ub=UV[np.unique(FU[r0])]
    def add(pi,F_,U_,uv,part,Wv):
        k=np.stack([F_.ravel(),U_.ravel()],1);u_,i=np.unique(k,axis=0,return_inverse=True);o=sum(map(len,src));src.append(np.stack([np.full(len(u_),pi),u_[:,0]],1));U.append(uv[u_[:,1]]);W_.append(Wv[u_[:,0]]);pt.append(np.full(len(u_),part));F.append(i.reshape(-1,3)+o)
    for (b,rc,rot) in ISL:
        inb=lambda q:((q>=np.array(b[:2])-1e-4)&(q<=np.array(b[2:])+1e-4)).all(-1);k=r0&~dele&inb(UV[FU]).all(1);a,c=tri(FV[k].tolist(),FU[k].tolist());add(0,a,c,mp(UV,(b,rc,rot)),0,W)
    # 목 아랫단: 몸 살 그림을 쓴다 (part 1, 자리는 몸 그림의 원래 좌표)
    a,c=tri(FV[k2].tolist(),FU[k2].tolist());add(0,a,c,np.stack([UV[:,0],1-UV[:,1]],1),1,W)
    hd=np.zeros((9999,NB));hd[:,ID['head']]=1
    # 눈: 안쪽 껍질만, 그림 좌표는 홍채 가운데 기준
    for j in(1,3):
        fi=np.nonzero(efl==j)[0];a,c=tri([eq['F'][i] for i in fi],[eq['U'][i] for i in fi]);uvs=eq['uv'][np.unique(c)];cen=(uvs.min(0)+uvs.max(0))/2;q=(eq['uv']-cen)/.47;x0,y0,x1,y1=CE;uv=np.stack([(x0+(q[:,0]+.5)*(x1-x0))/1024,(y0+(.5-q[:,1])*(y1-y0))/1024],1);add(1,a,c,uv,2,hd)
        if j==1:eyc=cen
    lq=prox(CAT['eyelashes'][0]['file'],PM);a,c=tri(lq['F'],lq['U']);x0,y0,x1,y1=CL;add(2,a,c,np.stack([(x0+lq['uv'][:,0]*(x1-x0))/1024,(y0+(1-lq['uv'][:,1])*(y1-y0))/1024],1),3,hd)
    tq=prox(CAT['teeth'][0]['file'],PM);a,c=tri(tq['F'],tq['U']);x0,y0,x1,y1=CT;add(3,a,c,np.stack([(x0+tq['uv'][:,0]*(x1-x0))/1024,(y0+(1-tq['uv'][:,1])*(y1-y0))/1024],1),4,hd)
    src=np.concatenate(src);F=np.concatenate(F);U=np.concatenate(U);W_=np.concatenate(W_);pt=np.concatenate(pt)
    def ev(P):
        A=parts(g,P);V=np.zeros((len(src),3))
        for i in range(4):
            m=src[:,0]==i;V[m]=A[i][src[m,1]]
        V/=10;
        # 이음새에서 법선이 갈라지지 않게 원래 번호로 모은다
        key,inv=np.unique(src,axis=0,return_inverse=True);inv=inv.ravel();Vk=np.zeros((len(key),3));Vk[inv]=V;return V,vn(Vk,inv[F])[inv]
    V0,N0=ev(P);D=[];sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));fw=(sm(-.015,.045,V0[:,2])*(1-sm(1.690,1.735,V0[:,1])))[:,None];fw=np.maximum(fw,(1-sm(1.55,1.60,V0[:,1]))[:,None])  # 두개골은 그대로 두어 머리카락이 맞게 한다
    for d in [{k:v*1.55 for k,v in q.items()} for q in ID10[g]]+[OLD]:
        v,n=ev(P_(g,BASE[g],d));D.append(((v-V0)*fw,(n-N0)*fw))
    for d in EX:
        v,n=ev(P_(g,BASE[g],d));D.append((v-V0,n-N0))
    # 통통한 몸: 목 아랫단이 옷 안의 살과 같이 움직이게 한다
    from bk import BF
    FD=np.zeros_like(V0);m=src[:,0]==0;FD[m]=((BF[g]-BP[g])/10)[src[m,1]];FD*=1-np.clip((V0[:,1:2]-1.50)/.09,0,.55)
    e=[(V0[(pt==2)&(V0[:,0]*s>0)].min(0)+V0[(pt==2)&(V0[:,0]*s>0)].max(0))/2 for s in(1,-1)]
    return dict(V=V0,N=N0,uv=U,W=W_,p=pt,F=F,FD=FD,D=D,eye=e,P=P,src=src)
if __name__=='__main__':
    H={g:build(g) for g in 'mf'}
    for g,h in H.items():print(g,len(h['V']),len(h['F']),np.bincount(h['p']),[round(float(np.abs(d[0]).max()),4) for d in h['D']],np.round(h['eye'],4).tolist())
    pickle.dump(H,open('out/head.pkl','wb'))
