# 동작 묶음: CMU 기록에서 고른 구간을 새 뼈대의 지역 회전으로 옮겨 out/anim.npz 에 담는다
from mo import *
import json
from concurrent.futures import ProcessPoolExecutor as PP
LOOP=[('wm','136_20','m'),('wm2','137_29','m'),('wf','113_25','f'),('wf2','137_24','f'),('wq','07_12','m'),('wb','136_25','m'),('wo','142_07','m'),('ws','142_15','m'),('wn','139_29','m'),('wc','136_09','m'),('jg','16_35','m'),('rn','35_17','m'),('sp','127_03','m')]
ONCE=[('id','139_02','m',0,8),('id2','137_28','m',0,2.4),('idf','137_23','f',0,8),('tk','19_08','m',2,12),('tk2','18_08','f',10,20),('ar','18_10','m',2,10),('wv','141_16','m',0,6),('ph','80_25','m',2,10),('sh','141_21','m',0,5),('pu','143_23','m',0,6),('ki','143_24','m',0,6),('gu','140_08','m',0,8),('gf','140_01','m',0,8),('gs','140_03','m',0,8)]
def yaw0(R,h,T):
    """진행 방향을 빼고 제자리 동작으로 만든다"""
    a=np.unwrap(heading(R));n=len(a);t=np.arange(n);k=np.polyfit(t,a,1) if T else (0,a[0]);y=np.polyval(k,t);C=Ro.from_euler('y',-np.asarray(y,float).reshape(-1,1));return C*R[0],C.apply(h*[1,0,1])+h*[0,1,0]
def loc(R):
    o=[]
    for bn,r in zip(MB,R):
        p=PAR[ID[bn]];o.append((R[MB.index(sk.B[p][0])].inv()*r if p>=0 else r).as_quat())
    return np.stack(o,1)
def cyc(a):
    nm,n,g=a
    try:
        R,h=clip(n,g=g);J=FK(R,h,g);v=np.gradient(h,axis=0)*30;hd=heading(R);f=np.stack([np.sin(hd),np.cos(hd)],1);s=(v[:,[0,2]]*f).sum(1)
        ank=((J[ID['fooL']]-h)[:,[0,2]]*f).sum(1);ank=np.convolve(ank,np.ones(3)/3,'same')
        pk=[i for i in range(1,len(ank)-1) if ank[i]==ank[max(0,i-4):i+5].max() and ank[i]>ank.mean()];pk=[p for i,p in enumerate(pk) if i==0 or p-pk[i-1]>9]
        X=loc(R);best=None
        for i in range(len(pk)-1):
            for k in(1,2):
                if i+k>=len(pk):continue
                b,e=pk[i],pk[i+k]
                if not 14<=(e-b)/k<=60:continue
                d=2*np.arccos(np.clip(np.abs((X[b]*X[e]).sum(-1)),0,1));c=d.mean()+.3*np.abs(np.diff(np.unwrap(hd[b:e+1]))).mean()+.02*(k-1)+abs(s[b]-s[e])*.03
                if best is None or c<best[0]:best=(c,b,e,k)
        if best is None:return nm,None,f'{nm} {n}: 주기를 찾지 못함'
        c,b,e,k=best;sl=slice(b,e+1);Rr=[r[sl] for r in R];hh=h[sl]-[h[b,0],0,h[b,2]];dist=np.linalg.norm((h[e]-h[b])[[0,2]]);dr=hh[-1:]*[1,0,1]*np.linspace(0,1,e-b+1)[:,None]
        q0,hh=yaw0([Rr[0]],hh-dr,1);Q=loc(Rr);Q[:,0]=q0.as_quat();L=e-b;m=max(3,L//5)
        for j in range(1,Q.shape[0]):Q[j]*=np.where((Q[j]*Q[j-1]).sum(-1,keepdims=True)<0,-1,1)
        w=(np.linspace(0,1,L+1)[:,None,None]);E=Q[:1]*np.sign((Q[:1]*Q[-1:]).sum(-1,keepdims=True))-Q[-1:];Q=Q+E*w;Q/=np.linalg.norm(Q,axis=-1,keepdims=True);hh=hh+(hh[0]-hh[-1])*w[:,:,0]
        return nm,dict(q=Q[:L],h=hh[:L],spd=dist/(L/30),str=dist/k,k=k,g=g),f'{nm} {n}: {L}장 한바퀴 {L/k/30:.2f}초 속도 {dist/(L/30):.2f} 이음 {np.degrees(c):.1f}'
    except Exception as x:return nm,None,f'{nm} {n}: 오류 {x!r}'
def once(a):
    nm,n,g,t0,t1=a
    try:
        N,par,off,pos,ang,ft=bvh(n);t1=min(t1,(len(pos)-2)*ft);R,h=clip(n,t0,t1,g=g);h=h-[h[0,0],0,h[0,2]];q0,h=yaw0(R,h,0);Q=loc(R);Q[:,0]=q0.as_quat()
        for j in range(1,len(Q)):Q[j]*=np.where((Q[j]*Q[j-1]).sum(-1,keepdims=True)<0,-1,1)
        return nm,dict(q=Q,h=h,spd=0,str=0,k=0,g=g),f'{nm} {n}: {len(Q)}장 골반 {h[:,1].min():.2f}~{h[:,1].max():.2f}'
    except Exception as x:return nm,None,f'{nm} {n}: 오류 {x!r}'
if __name__=='__main__':
    with PP(4) as p:R=list(p.map(cyc,LOOP))+list(p.map(once,ONCE))
    for r in R:print(r[2])
    pickle.dump({r[0]:r[1] for r in R if r[1]},open('out/anim.pkl','wb'));print(sum(r[1]['q'].shape[0] for r in R if r[1]),'장')
