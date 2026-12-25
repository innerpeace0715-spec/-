import numpy as np,glob,re,os,pickle
from scipy.spatial.transform import Rotation as Ro
import sk
from sk import ID,PAR,NB
D='/home/user/-/cmu/data/'
def bvh(n):
    c=f'/home/user/-/hum/out/bvh_{n}.npz'
    if os.path.exists(c):
        z=np.load(c,allow_pickle=True);return z['N'].tolist(),z['par'],z['off'],z['pos'],z['ang'],float(z['ft'])
    f=glob.glob(D+f'*/{n}.bvh')[0];L=open(f).read().split('\n');N=[];par=[];off=[];ch=[];st=[];i=0
    while 'MOTION' not in L[i]:
        t=L[i].split();i+=1
        if not t:continue
        if t[0] in('ROOT','JOINT'):N.append(t[1]);par.append(st[-1] if st else -1);st.append(len(N)-1)
        elif t[0]=='End':st.append(-2)
        elif t[0]=='OFFSET' and st[-1]!=-2:off.append([float(x) for x in t[1:]])
        elif t[0]=='CHANNELS':ch.append(t[2:])
        elif t[0]=='}':st.pop()
    ft=float(L[i+2].split()[-1]);A=np.array([[float(x) for x in l.split()] for l in L[i+3:] if l.strip()]);pos=A[:,:3];ang=[];k=0
    for c_ in ch:
        r=[c_.index(a) for a in c_ if 'rot' in a];o=''.join(c_[j][0] for j in r);ang.append(Ro.from_euler(o.upper(),A[:,[k+j for j in r]],degrees=True).as_quat());k+=len(c_)
    ang=np.stack(ang,1);np.savez(c,N=np.array(N),par=np.array(par),off=np.array(off),pos=pos,ang=ang,ft=ft);return N,np.array(par),np.array(off),pos,ang,ft
def world(par,off,pos,ang):
    n=ang.shape[1];Q=[None]*n;X=np.zeros((len(pos),n,3))
    for j in range(n):
        r=Ro.from_quat(ang[:,j]);p=par[j]
        if p<0:Q[j]=r;X[:,j]=pos
        else:Q[j]=Q[p]*r;X[:,j]=X[:,p]+Q[p].apply(off[j])
    return Q,X
SRC={'hips':'Hips','sp1':'LowerBack','sp2':'Spine','chest':'Spine1','neck':'Neck1','head':'Head'}
for s,l in(('L','Left'),('R','Right')):SRC|={'cla'+s:l+'Shoulder','arm'+s:l+'Arm','for'+s:l+'ForeArm','han'+s:l+'Hand','thi'+s:l+'UpLeg','shi'+s:l+'Leg','foo'+s:l+'Foot','toe'+s:l+'ToeBase'}
MB=['hips','sp1','sp2','chest','neck','head']+[a+s for s in 'LR' for a in('cla','arm','for','han')]+[a+s for s in 'LR' for a in('thi','shi','foo','toe')]
MI=[ID[b] for b in MB]
nrm=lambda v:v/np.linalg.norm(v)
def frame(d,a):d=nrm(d);a=nrm(a-d*np.dot(a,d));return np.stack([d,a,np.cross(d,a)],1)
def minrot(a,b):
    a=nrm(a);b=nrm(b);c=np.cross(a,b);s=np.linalg.norm(c);
    return Ro.identity() if s<1e-8 else Ro.from_rotvec(c/s*np.arctan2(s,np.dot(a,b)))
def align(P):
    q=sk.joints(P);A={b:Ro.identity() for b in MB}
    for s,g in(('L',1),('R',-1)):
        a,f,h=(q[ID[k+s]] for k in('arm','for','han'));u=f-a;v=h-f;ax=np.cross(u,v)
        T=frame(np.array([g,0,0.]),np.array([0,-g,0.]))    # 앞으로 굽힘: x축에서 z축으로 → 회전축 -y(왼쪽)
        A['arm'+s]=Ro.from_matrix(T@frame(u,ax).T);A['for'+s]=Ro.from_matrix(T@frame(v,ax).T)
        fi=q[ID['fga'+s]]-h;ix=q[ID['ixa'+s]]-q[ID['fga'+s]];pn=np.cross(fi,ix)*g      # 손등 쪽
        A['han'+s]=Ro.from_matrix(frame(np.array([g,0,0.]),np.array([0,1.,0]))@frame(fi,pn).T)
        for a_,b_ in(('thi','shi'),('shi','foo')):A[a_+s]=minrot(q[ID[b_+s]]-q[ID[a_+s]],np.array([0,-1.,0]))
    return A,q
AL={k:align(p) for k,p in(('m',sk.PM),('f',sk.PF))}
def clip(n,a=0,b=None,fps=30,g='m',mir=0):
    """반환: 지역 회전 quat [T,22,4] (모델 축 기준), 골반 위치(m) [T,3], 발목 높이 등"""
    N,par,off,pos,ang,ft=bvh(n);Q,X=world(par,off,pos,ang);st=1/fps/ft
    b=(len(pos)-1)*ft if b is None else b;ix=np.arange(1+a/ft,1+b/ft,st);ix=np.clip(ix.round().astype(int),1,len(pos)-1)
    A,q=AL[g];R=[]
    for bn in MB:
        j=N.index(SRC[bn]);T=Q[j][0];w=Q[j][ix]*T.inv();
        dT=None
        c=[k for k in range(len(N)) if par[k]==j and np.abs(off[k]).sum()>1e-3]
        if bn[:3] in('arm','for','thi','shi') and c:  # T자세가 조금 비틀어진 것 보정
            d=T.apply(off[c[0]]);t=np.array([1. if bn[-1]=='L' else -1.,0,0]) if bn[:3] in('arm','for') else np.array([0,-1.,0]);dT=minrot(t,d);w=w*dT
        R.append(w*A[bn])
    legs=X[0,N.index('LeftUpLeg'),1]-X[0,N.index('LeftToeBase'),1];k=(q[ID['thiL'],1]-q[ID['toeL'],1])/10/legs
    hp=(X[ix][:,N.index('LeftUpLeg')]+X[ix][:,N.index('RightUpLeg')])/2*k
    fl=min(X[1:,N.index('LeftToeBase'),1].min(),X[1:,N.index('RightToeBase'),1].min())*k
    fl=np.percentile(np.minimum(X[1:,N.index('LeftToeBase'),1],X[1:,N.index('RightToeBase'),1]),8)*k
    hp[:,1]+=q[ID['toeL'],1]/10-fl;hb=(q[ID['thiL']]+q[ID['thiR']])/20
    # 골반 뼈 자리 = 두 엉덩관절 가운데 + R*(hips-hb)
    hq=R[0].apply(q[0]/10-hb)+hp
    return R,hq
def FK(R,hq,g='m'):
    """월드 회전 목록 → 관절 자리"""
    q=AL[g][1]/10;out={0:hq}
    for bn,r in zip(MB,R):
        i=ID[bn];p=PAR[i]
        if p<0:continue
        out[i]=out[p]+R[MB.index(sk.B[p][0])].apply(q[i]-q[p])
    return out
def heading(R):
    f=R[0].apply([0,0,1.]);return np.arctan2(f[:,0],f[:,2])
def strip(cl,path,T=None,n=14,sz=200,g='m'):
    import cv2
    rows=[]
    for nm,(R,hq) in cl:
        im=np.full((sz,sz*n,3),245,np.uint8);J=FK(R,hq,g);L=len(hq);h=heading(R)
        for c in range(n):
            t=min(L-1,int(c*L/n));a=h[t]*0+0.
            for i,p in J.items():
                pr=PAR[i]
                if pr<0:continue
                def S(v):
                    d=v[t]-hq[t]*[1,0,1];cx,sx=np.cos(-.9-0),np.sin(-.9);x=d[0]*cx+d[2]*sx;return int((c+.5)*sz+x*sz*.5),int(sz*.95-d[1]*sz*.5)
                n_=sk.B[i][0];cv2.line(im,S(J[pr]),S(p),(200,60,40) if n_[-1]=='L' and n_[0] in 'cafhts' else (40,60,200) if n_[-1]=='R' else (30,30,30),2,cv2.LINE_AA)
        cv2.putText(im,f'{nm} {L/30:.1f}s',(4,14),0,.45,(0,0,0),1,cv2.LINE_AA);rows.append(im)
    cv2.imwrite(path,np.concatenate(rows))
if __name__=='__main__':
    import sys
    strip([(n,clip(n)) for n in sys.argv[2:]],sys.argv[1])
