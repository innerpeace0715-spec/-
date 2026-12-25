# 옷 2판 겹침 검사: 서기·걷기·앉기, 보통·뚱뚱 체형에서 윗옷과 아래옷이 서로 뚫고 나오는지, 살이 옷 밖으로 나오는지 센다
# 쓰기: python3 exk.py [m|f] [자세들 aws] [윗옷,..] [아래옷,..]   (out/ex/body2.pkl 을 읽는다)  EXK_V=1 이면 뚫린 자리를 적는다
import sys,os,pickle,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__));os.chdir(HERE);sys.path.insert(0,HERE)
from scipy.spatial import cKDTree
import pv
TOPS=('tee','lng','ttl','jkt','hod','puf','sht','ssh','fld','sut','cot','drs');BOTS=('jen','slk','sho','ski','lsk','leg')
def posed(o,M,fat):
    V=o['V']+o['D']*fat;Mv=np.einsum('vb,bij->vij',o['W'],M);return np.einsum('vij,vj->vi',Mv[:,:3,:3],V)+Mv[:,:3,3]
def surf(P,F):
    A=P[F[:,0]];e1=P[F[:,1]]-A;e2=P[F[:,2]]-A;n=np.cross(e1,e2);a=np.linalg.norm(n,axis=1);n/=np.maximum(a,1e-12)[:,None];return dict(c=P[F].mean(1),n=n,A=A,e1=e1,e2=e2,tr=cKDTree(P[F].mean(1)))
def poke(Q,S,tol=.0015,rng=.03):
    """Q 점들이 겉면 S 를 얼마나 뚫고 나왔나. 점에서 내린 수선의 발이 삼각형 안에 있을 때만 센다 → 깊이(0 이면 안 뚫음)"""
    d,i=S['tr'].query(Q,k=6,distance_upper_bound=rng);out=np.zeros(len(Q));found=np.zeros(len(Q),bool)
    for k in range(6):
        ok=np.isfinite(d[:,k])&~found;j=np.where(ok,i[:,k],0);v=Q-S['A'][j];e1=S['e1'][j];e2=S['e2'][j];n=S['n'][j];sd=(v*n).sum(1);w=v-n*sd[:,None]
        d11=(e1*e1).sum(1);d12=(e1*e2).sum(1);d22=(e2*e2).sum(1);w1=(w*e1).sum(1);w2=(w*e2).sum(1);den=np.maximum(d11*d22-d12*d12,1e-18);b1=(d22*w1-d12*w2)/den;b2=(d11*w2-d12*w1)/den;ins=ok&(b1>-.02)&(b2>-.02)&(b1+b2<1.02)
        out=np.where(ins&(sd>tol),sd,out);found|=ins
    return out
def run(g,poses='aws',tops=None,bots=None,fats=(0,1)):
    OUT=pickle.load(open('out/ex/body2.pkl','rb'))[0];T=[k for k in TOPS if k+'_'+g in OUT and (not tops or k in tops)];Bm=[k for k in BOTS if k+'_'+g in OUT and (not bots or k in bots)];V=int(os.environ.get('EXK_V',0));tot=0;rows=[]
    for kind in poses:
        M=pv.pose(kind,g)
        for fat in fats:
            PT={k:posed(OUT[k+'_'+g],M,fat) for k in T+Bm}
            def part(k,ps,dl0=True):
                o=OUT[k+'_'+g];f=np.isin(o['p'][o['F'][:,0]],ps);f&=(o['dl']==0) if dl0 else True;return o['F'][f]
            AW=[i for i,(n_,_) in enumerate(pv.sk.B) if n_[:3] in('arm','for','atw','ftw','han','ixa','ixb','fga','fgb','tha','thb')]
            def tor(k,F):o=OUT[k+'_'+g];return F[(o['W'][:,AW].sum(1)<.3)[F].all(1)]   # 팔이 몸통에 닿는 것은 따로 본다
            SF={k:surf(PT[k],tor(k,part(k,[1,2]))) for k in T+Bm if len(part(k,[1,2]))}
            for t in T:
                for b in Bm:
                    if (t=='drs')!=(b=='leg'):continue
                    ot,ob=OUT[t+'_'+g],OUT[b+'_'+g];res=[]
                    if b!='leg':
                        # 아래옷(허리띠까지)이 윗옷 겉으로 나온 곳
                        vb=np.unique(ob['F'][ob['p'][ob['F'][:,0]]==2]);d=poke(PT[b][vb],SF[t]);res.append(('아래옷>윗옷',d,PT[b][vb]))
                        vs=np.unique(ob['F'][np.isin(ob['p'][ob['F'][:,0]],[3,5])]);d=poke(PT[b][vs],SF[b]);res.append(('신발>바지',d,PT[b][vs]))
                        vk=np.unique(ob['F'][ob['p'][ob['F'][:,0]]==0]) if (ob['p']==0).any() else np.zeros(0,int)
                        if len(vk):d=np.maximum(poke(PT[b][vk],SF[b]),poke(PT[b][vk],SF[t]));res.append(('다리 살>옷',d,PT[b][vk]))
                    vk=np.unique(ot['F'][ot['p'][ot['F'][:,0]]==0]);va=vk[ot['W'][vk][:,AW].sum(1)>=.3];vk=vk[ot['W'][vk][:,AW].sum(1)<.3];vk=vk[PT[t][vk][:,1]<1.44];d=poke(PT[t][vk],SF[t]);
                    if len(va):res.append(('(참고) 팔 살이 몸통 옷에 묻힘',poke(PT[t][va],SF[t]),PT[t][va]))
                    if b!='leg':d=np.maximum(d,poke(PT[t][vk],SF[b]))
                    res.append(('윗몸 살>옷',d,PT[t][vk]))
                    vi=np.unique(ot['F'][ot['p'][ot['F'][:,0]]==4]) if (ot['p']==4).any() else np.zeros(0,int)
                    if len(vi):vi=vi[PT[t][vi][:,1]<1.40];res.append(('속옷>겉옷',poke(PT[t][vi],SF[t]),PT[t][vi]))
                    for nm,d,P in res:
                        n=int((d>0).sum())
                        if n:
                            rows.append((kind,fat,t,b,nm,n,d.max()));tot+=n*(nm[0]!='(')
                            if V:
                                w=np.argsort(-d)[:4];print('   ',kind,fat,t,b,nm,n,'%.1fmm'%(d.max()*1000),[tuple(np.round(P[i],3)) for i in w])
    # 모아 보기
    import collections
    ag=collections.defaultdict(lambda:[0,0.,0])
    for kind,fat,t,b,nm,n,d in rows:a=ag[(kind,fat,nm)];a[0]+=n;a[1]=max(a[1],d);a[2]+=1
    for k in sorted(ag):print(g,'자세',k[0],'뚱뚱' if k[1] else '보통',k[2],'꼭짓점',ag[k][0],'가장 깊이 %.1fmm'%(ag[k][1]*1000),'짝',ag[k][2])
    by=collections.defaultdict(int)
    for kind,fat,t,b,nm,n,d in rows:by[(t,b,nm)]+=n
    w=sorted(by.items(),key=lambda x:-x[1])[:14];print(g,'많이 뚫린 짝:',[(k[0]+'+'+k[1],k[2],v) for k,v in w]);print(g,'모두',tot);return rows
if __name__=='__main__':
    a=sys.argv[1:];gs=a[0] if a else 'mf'
    for g in gs:run(g,a[1] if len(a)>1 else 'aws',a[2].split(',') if len(a)>2 and a[2] else None,a[3].split(',') if len(a)>3 else None)
