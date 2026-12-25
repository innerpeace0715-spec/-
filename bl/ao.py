# 구석이 어두워지게: 꼭짓점마다 막힌 정도를 재서 넣고, 게임 형식으로 묶는다
import bpy,json,sys,math,base64,gzip,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
def sph(n):
    o=[]
    for k in range(n):
        y=1-(k+.5)/n;r=math.sqrt(1-y*y);a=k*2.39996;o.append((r*math.cos(a),y,r*math.sin(a)))
    return np.array(o)
def ao(P,N,bvh,n,dist):
    S=sph(n);out=np.zeros(len(P));K={}
    for i in range(len(P)):
        k=(tuple(np.round(P[i],2)),tuple(np.round(N[i]*2)))
        if k in K:out[i]=K[k];continue
        nn=N[i]/(np.linalg.norm(N[i])+1e-9);t=np.array([0,0,1.]) if abs(nn[1])>.9 else np.array([0,1.,0]);u=np.cross(t,nn);u/=np.linalg.norm(u);v=np.cross(nn,u);o=Vector(P[i]+nn*.012);c=0.
        for s in S:
            h=bvh.ray_cast(o,Vector(u*s[0]+nn*s[1]+v*s[2]),dist)
            if h[0] is not None:c+=1-(h[3]/dist)**2*.7
        out[i]=K[k]=c/n
    return out
def run(k,mn):
    d=json.load(open(f'out/{k}.json'));G=d['g'];full=[a for a in G if a not in(k+'_l',k+'_f') and not a.startswith(k+'_k')]
    def bv(names):
        V=[];F=[]
        for a in names:
            if not G[a]['i']: continue
            b=len(V);p=np.array(G[a]['p']).reshape(-1,3);V+=p.tolist();i=np.array(G[a]['i']).reshape(-1,3);m=np.array(G[a]['m']);i=i[~np.isin(m[i[:,0]],mn)];F+=(i+b).tolist()
        return BVHTree.FromPolygons(V,F)
    t=bv(full)
    for a in G:
        if a==k+'_f' or a.startswith(k+'_k'):continue
        P=np.array(G[a]['p']).reshape(-1,3);N=np.array(G[a]['n']).reshape(-1,3)/127;v=ao(P,N,t if a!=k+'_l' else bv([a]),20,.55);G[a]['w']=[int(min(255,max(0,(x-.06)*255*1.05))) for x in v]
    json.dump(d,open(f'out/{k}.json','w'));print(k,'ao',flush=True)
if __name__=='__main__':
    MN={m[0]:i for i,m in enumerate(json.load(open('/home/claude/f/site/assets/world.json'))['mats'])}
    run(sys.argv[1],[MN['clear'],MN['glass']])
