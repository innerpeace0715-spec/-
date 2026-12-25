import sys,json,math,numpy as np
from hull import *
class Out:
    def __init__(s):s.p=[];s.n=[];s.m=[];s.u=[];s.i=[]
    def tri(s,P,N,mat,U=None):
        b=len(s.p)
        for k in range(len(P)):
            s.p.append(tuple(P[k]));s.n.append(tuple(N[k] if isinstance(N,list) else N));s.m.append(mat);s.u.append(U[k] if U else (0,0))
        for k in range(1,len(P)-1):s.i+= [b,b+k,b+k+1]
    def grid(s,G,mat,close=False,flip=False,U=None):
        """점 격자를 매끈한 면으로"""
        G=np.array(G,float);a,b,_=G.shape;du=np.gradient(G,axis=0) if not close else (np.roll(G,-1,0)-np.roll(G,1,0));dv=np.gradient(G,axis=1);N=np.cross(du,dv);N/=np.linalg.norm(N,axis=2,keepdims=True)+1e-12
        for j in list(range(1,b))+list(range(b-2,-1,-1)):# 꼭짓점이 한 점에 모인 곳은 옆 줄의 법선을 쓴다
            z=np.linalg.norm(N[:,j],axis=1)<.5
            if z.any():
                k=j-1 if j and np.linalg.norm(N[:,j-1],axis=1).min()>.5 else min(j+1,b-1);v=N[:,k].mean(0) if close else N[:,k][z];N[z,j]=v/(np.linalg.norm(v)+1e-9) if close else v
        if flip:N=-N
        o=len(s.p)
        for i in range(a):
            for j in range(b):s.p.append(tuple(G[i,j]));s.n.append(tuple(N[i,j]));s.m.append(mat);s.u.append((j/(b-1),i/(a-1)))
        for i in range(a if close else a-1):
            for j in range(b-1):
                q=[o+i*b+j,o+((i+1)%a)*b+j,o+((i+1)%a)*b+j+1,o+i*b+j+1]
                if flip:q=q[::-1]
                s.i+=[q[0],q[1],q[2],q[0],q[2],q[3]]
    def tube(s,P,r,mat,n=8,sq=1,closed=False):
        P=np.array(P,float);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9;up=np.array([0,1,0.]);G=[]
        rr=r if hasattr(r,'__len__') else [r]*len(P)
        for a in np.linspace(0,2*math.pi,n,endpoint=False):
            L=[]
            for p,t,q in zip(P,T,rr):
                u=np.cross(t,up);l=np.linalg.norm(u);u=u/l if l>.05 else np.array([1.,0,0]);v=np.cross(u,t);L.append(p+(u*math.cos(a)*sq+v*math.sin(a))*q)
            G.append(L)
        s.grid(G,mat,close=True)
        for e,sg in((0,-1),(-1,1)):
            c=[g[e] for g in G];s.tri(c[::-1] if sg>0 else c,tuple(T[e]*sg),mat)
    def rbox(s,c,h,r,mat,rot=None,k=3,U=None):
        """모서리를 둥글린 상자 (중심 c, 절반 크기 h)"""
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=2)
        for v in bm.verts:v.co=Vector((v.co.x*h[0],v.co.y*h[1],v.co.z*h[2]))
        if r>0:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(r,min(h)*.98),segments=k,profile=.5,affect='EDGES')
        s.bm(bm,mat,c,rot,smooth=r>0);bm.free()
    def bm(s,bm,mat,c=(0,0,0),rot=None,smooth=True):
        R=rot.to_matrix() if rot else None;bm.normal_update()
        for f in bm.faces:
            big=not smooth or len(f.verts)==4 and f.calc_area()>1e-3
            P=[(R@v.co if R else v.co)+Vector(c) for v in f.verts];N=[(R@(v.normal if smooth else f.normal)) if R else (v.normal if smooth else f.normal) for v in f.verts]
            s.tri(P,[tuple(n) for n in N],mat)
    def sph(s,c,r,mat,n=12,a=(1,1,1)):
        G=[[(c[0]+r*a[0]*math.sin(t)*math.cos(f),c[1]+r*a[1]*math.cos(t),c[2]+r*a[2]*math.sin(t)*math.sin(f)) for t in np.linspace(.001,math.pi-.001,n//2+2)] for f in np.linspace(0,2*math.pi,n,endpoint=False)]
        s.grid(G,mat,close=True,flip=True)
    def cyl(s,c,r,l,mat,ax=2,n=16):
        A=[(1,2,0),(2,0,1),(0,1,2)][ax];q=lambda u,v,w:tuple(c[i]+{A[0]:u,A[1]:v,A[2]:w}[i] for i in range(3))
        d=lambda u,v,w:tuple({A[0]:u,A[1]:v,A[2]:w}[i] for i in range(3))
        for k in range(n):
            a,b=2*math.pi*k/n,2*math.pi*(k+1)/n;ca,sa,cb,sb=math.cos(a),math.sin(a),math.cos(b),math.sin(b);h=l/2
            s.tri([q(r*ca,r*sa,-h),q(r*cb,r*sb,-h),q(r*cb,r*sb,h),q(r*ca,r*sa,h)],[d(ca,sa,0),d(cb,sb,0),d(cb,sb,0),d(ca,sa,0)],mat)
            s.tri([q(0,0,h),q(r*ca,r*sa,h),q(r*cb,r*sb,h)],d(0,0,1),mat);s.tri([q(0,0,-h),q(r*cb,r*sb,-h),q(r*ca,r*sa,-h)],d(0,0,-1),mat)
    def weld(s):
        K={};mp=[];p=[];n=[];m=[];u=[]
        for a in range(len(s.p)):
            k=(tuple(int(round(float(v)*2000)) for v in s.p[a]),tuple(int(round(float(v)*10)) for v in s.n[a]),s.m[a],tuple(round(float(v),2) for v in s.u[a]))
            if k not in K:K[k]=len(p);p.append(s.p[a]);n.append(s.n[a]);m.append(s.m[a]);u.append(s.u[a])
            mp.append(K[k])
        I=[]
        for t in range(0,len(s.i),3):
            q=[mp[v] for v in s.i[t:t+3]]
            if len(set(q))==3:I+=q
        s.p,s.n,s.m,s.u,s.i=p,n,m,u,I
    def dec(s,ratio):
        """멀리 있는 모델: 재질 경계를 지키며 면을 줄인다"""
        me=bpy.data.meshes.new('d');me.from_pydata([tuple(map(float,v)) for v in s.p],[],[s.i[t:t+3] for t in range(0,len(s.i),3)]);ids=sorted(set(s.m))
        for k in ids:me.materials.append(None)
        me.polygons.foreach_set('material_index',[ids.index(s.m[s.i[t]]) for t in range(0,len(s.i),3)]);ob=bpy.data.objects.new('d',me);bpy.context.scene.collection.objects.link(ob)
        bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.0006);bm.to_mesh(me);bm.free()
        m=ob.modifiers.new('d','DECIMATE');m.ratio=ratio;ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();o=Out();vn=[tuple(v.normal) for v in ev.vertices];bv=[Vector(tuple(map(float,x))) for x in s.p]
        from mathutils.kdtree import KDTree
        T={}
        for k in ids:
            ix=[i for i in range(len(s.p)) if s.m[i]==k];kd=KDTree(len(ix))
            for i in ix:kd.insert(bv[i],i)
            kd.balance();T[k]=kd
        for f in ev.polygons:
            k=ids[f.material_index];P=[ev.vertices[i].co.copy() for i in f.vertices];N=[]
            for p in P:
                b=None
                for _,i,d in T[k].find_n(p,6):
                    nn=Vector(tuple(map(float,s.n[i])));sc=nn.dot(f.normal)-d*8
                    if b is None or sc>b[0]:b=(sc,nn,s.u[i])
                N.append(b)
            o.tri([tuple(p) for p in P],[tuple(b[1]) for b in N],k,[b[2] for b in N])
        bpy.data.objects.remove(ob);o.weld();return o
    def pack(s,M):
        N=np.array(s.n,float).reshape(-1,3);bad=np.linalg.norm(N,axis=1)<.5
        if bad.any():
            P=np.array(s.p,float);T=np.array(s.i).reshape(-1,3);F=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);A=np.zeros_like(N)
            for k in range(3):np.add.at(A,T[:,k],F)
            A/=np.linalg.norm(A,axis=1,keepdims=True)+1e-15;N[bad]=A[bad];s.n=[tuple(v) for v in N]
        return {'p':[round(float(v),4) for q in s.p for v in q],'n':[int(round(max(-1,min(1,float(v)))*127)) for q in s.n for v in q],'m':[M[x] for x in s.m],'u':[round(float(v),3) for q in s.u for v in q],'i':s.i}
def mir(P):return [(-x,y) for x,y in P[::-1]]
def rnd(P,r=.03,k=4):
    """다각형 모서리 둥글리기"""
    n=len(P);o=[]
    for i in range(n):
        a,b,c=np.array(P[i-1],float),np.array(P[i],float),np.array(P[(i+1)%n],float);u=a-b;v=c-b;q=min(r,np.linalg.norm(u)*.45,np.linalg.norm(v)*.45);p0=b+u/np.linalg.norm(u)*q;p1=b+v/np.linalg.norm(v)*q
        for t in np.linspace(0,1,k):o.append(tuple((1-t)**2*p0+2*t*(1-t)*b+t*t*p1))
    return o
def dens(P,d=.12):
    o=[]
    for a,b in zip(P,P[1:]+P[:1]):
        a=np.array(a,float);b=np.array(b,float);k=max(1,int(np.linalg.norm(b-a)/d))
        for t in range(k):o.append(tuple(a+(b-a)*t/k))
    return o
def build(D,q=0):
    """D: 차 정의, q: 0 가까이 1 중간 2 멀리"""
    ns,nl,nu,K=[(90,25,18,23),(58,15,12,12),(40,8,8,8)][q];H=Hull(D['c'],ns,nl,nu,K);bm=H.bm;c=D['c'];O={k:Out() for k in('','_dl','_dr','_hd')};side=lambda sg:(lambda p,n:p.x*sg>.35 and abs(n.x)>.18)
    owner={};R={}  # 면 -> (조각, 재질)
    lay=bm.faces.layers.int.new('r');tags=['paint']
    def reg(name,poly,ax,sel):
        tags.append(name);k=len(tags)-1
        for f in H.cut(poly,ax,sel):f[lay]=k
        return k
    F,B=c['front'],c['rear'];whs=D['wh'];ar=D.get('arch',.062)
    for sg in(1,-1):
        z=side(sg)
        # 아래쪽 검은 띠
        if D.get('sill'):reg('sill',[(whs[1][2]+.1,-.1),(whs[0][2]-.1,-.1),(whs[0][2]-.1,D['sill']),(whs[1][2]+.1,D['sill'])],0,lambda p,n,sg=sg:p.x*sg>.4 and abs(p.z-whs[0][2])>whs[0][1]+ar and abs(p.z-whs[1][2])>whs[1][1]+ar and n.y>-.6)
        reg('dr'+('l' if sg<0 else 'r'),D['door'],0,z)
        if D.get('door2'):reg('d2',D['door2'],0,z)
        for nm,P in D['win']:reg(nm+('l' if sg<0 else 'r'),P,0,lambda p,n,sg=sg:p.x*sg>.3 and p.y>c['belt'](p.z)-.03 and abs(n.x)>.12)
        for P in D.get('gloss',[]):reg('pil',P,0,lambda p,n,sg=sg:p.x*sg>.3 and p.y>c['belt'](p.z)-.03 and abs(n.x)>.12)
    fr=lambda p,n:p.z>F-.62 and n.z>.12 or p.z>F-.62 and abs(p.x)>.6;rr=lambda p,n:p.z<B+.6 and (n.z<-.12 or abs(p.x)>.6)
    ws=D['ws'];sw=lambda p,n:p.z>D['mid'] and p.y>c['belt'](p.z)-.02 and n.y>.1;reg('frit',ws,1,sw);reg('ws',D['ws2'],1,sw)
    rw=D['rw'];ax=D.get('rwax',1);srw=(lambda p,n:p.z<D['mid'] and p.y>c['belt'](p.z)-.02 and n.y>.1) if ax==1 else (lambda p,n:p.z<B+.9 and n.z<-.25)
    if rw:reg('frit',rw,ax,srw);reg('rw',D['rw2'],ax,srw)
    if D.get('roofb'):reg('pil',D['roofb'],1,lambda p,n:p.y>c['top'](0)-.25 and n.y>.6)
    if D.get('hood'):reg('hood',D['hood'],1,lambda p,n:n.y>.35 and p.z>.4 and p.y>.5)
    for nm,P,sel in [(a,b,fr) for a,b in D['front']]+[(a,b,rr) for a,b in D['back']]:
        for Q in ([P,mir(P)] if min(x for x,y in P)>.01 else [P]):reg(nm,Q,2,sel)
    for nm,P,ax_,sel in D.get('hole',[]):reg(nm,P,ax_,sel)
    for w in whs:
        r=w[1]+ar;P=[(w[2]+math.cos(a)*r,w[1]+.01+math.sin(a)*r) for a in np.linspace(0,2*math.pi,[40,26,16][q],endpoint=False)]
        P=[(z,y) for z,y in P]
        for sg in(1,-1):reg('arch',P,0,lambda p,n,sg=sg:p.x*sg>.45)
    bm.faces.ensure_lookup_table();N=H.nrm
    piece={'drl':'_dl','drr':'_dr','hood':'_hd'}
    for t in list(tags):
        if t.startswith('wf'):piece[t]='_dl' if t[-1]=='l' else '_dr'
    MT={'paint':'paint','sill':'gloss','frit':'gloss','pil':'gloss','ws':'glass','rw':'glass','hood':'paint','lowb':'black','trim':'gloss','tl':'tail','plate':'black'}
    recess={'grille':.10,'intake':.11,'hl':.075,'tl':.026,'vent':.09,'tlb':.0}
    glass=lambda t:t in('ws','rw') or t.startswith('w')
    edges={}
    for f in bm.faces:
        t=tags[f[lay]]
        if t in('arch','open','bed'):continue
        pc=piece.get(t,'');o=O[pc] if q<2 or pc=='' else O['']
        if q==2 and pc:o=O['']
        P=[v.co for v in f.verts];NN=[N(p) for p in P]
        if t in recess and recess[t]>0 and q<2:
            d=recess[t];dz=-1 if f.calc_center_median().z>0 else 1;mt={'hl':'gloss','grille':'black','intake':'black','vent':'black','tl':'tail'}[t];o.tri([p+Vector((-.12*d*np.sign(p.x)*2,0,dz*d)) for p in P],[tuple(n) for n in NN],mt)
            if t=='hl':o.tri(P,[tuple(n) for n in NN],'clear')
        else:
            mt='glass' if glass(t) else MT.get(t,'paint')
            if t in recess:mt={'hl':'lens','grille':'black','intake':'black','vent':'black','tl':'tail','tlb':'gloss'}[t]
            if f.normal.y<-.75 and f.calc_center_median().y<.34:mt='black'
            off=.013 if glass(t) and q<2 else 0;o.tri([p-n*off for p,n in zip(P,NN)],[tuple(n) for n in NN],mt)
            if q==0 and mt=='paint' and f.calc_center_median().y>.36 and abs(f.calc_center_median().z)<1.6 and pc!='_hd':
                y=f.calc_center_median().y;o.tri([p-n*.03 for p,n in zip(P,NN)][::-1],[tuple(-n) for n in NN][::-1],'cream' if y>c['top'](0)-.22 else 'black')
    # 경계선: 틈새와 벽
    def strip(o,a,b,na,nb,w,mat,lift):
        t=(b-a).normalized();sa=na.cross(t);sb=nb.cross(t);P=[a-sa*w+na*lift,b-sb*w+nb*lift,b+sb*w+nb*lift,a+sa*w+na*lift];o.tri(P,[tuple(na-sa*.5),tuple(nb-sb*.5),tuple(nb+sb*.5),tuple(na+sa*.5)],mat)
    if q<2:
      for e in bm.edges:
        if len(e.link_faces)!=2:continue
        fa,fb=e.link_faces;ta,tb=tags[fa[lay]],tags[fb[lay]]
        if ta==tb:continue
        a,b=e.verts[0].co.copy(),e.verts[1].co.copy();na,nb=N(a),N(b);S={ta,tb};w=.0036
        if 'open' in S or 'bed' in S:
            if 'arch' in S:continue
            g_=tb if ta in('open','bed') else ta;m_='glass' if glass(g_) else 'gloss' if 'open' in S else 'black';A2=a-na*.035-Vector((0,.03,0));B2=b-nb*.035-Vector((0,.03,0));O[piece.get(g_,'')].tri([a,b,B2,A2],[tuple(na)]*2+[tuple(nb)]*2,m_);O[piece.get(g_,'')].tri([A2,B2,b,a],[tuple(-na)]*4,m_);strip(O[piece.get(g_,'')],a,b,na,nb,.008,m_,.004);continue
        if 'arch' in S:
            # 바퀴 둘레: 접힌 테두리
            g=fa if ta!='arch' else fb;mt='black' if D.get('clad') else 'paint';sx=1 if a.x>0 else -1;z0=min(whs,key=lambda k:abs(k[2]-a.z));C=Vector((0,z0[1]+.01,z0[2]))
            def lip(p,n):
                r=Vector((0,p.y-C.y,p.z-C.z)).normalized();return p+r*.024+n*.001,p+r*.007+Vector((sx*.015,0,0)),p-r*.006+Vector((sx*.011,0,0)),p-r*.003+Vector((-sx*.06,0,0))
            A,Bb=lip(a,na),lip(b,nb);fl=(b-a).cross(Vector((sx,0,0))).dot(Vector((0,a.y-C.y,a.z-C.z)))>0;ra=Vector((0,a.y-C.y,a.z-C.z)).normalized();rb=Vector((0,b.y-C.y,b.z-C.z)).normalized();X=Vector((sx,0,0));nn=[(na,nb),((X*.9+ra*.4).normalized(),(X*.9+rb*.4).normalized()),((X*.6-ra*.8).normalized(),(X*.6-rb*.8).normalized()),(-ra,-rb)]
            for k in range(3):
                Q=[A[k],Bb[k],Bb[k+1],A[k+1]];M=[tuple(nn[k][0]),tuple(nn[k][1]),tuple(nn[k+1][1]),tuple(nn[k+1][0])]
                gn=(Q[1]-Q[0]).cross(Q[3]-Q[0])
                if gn.dot(Vector(M[0])+Vector(M[2]))<0:Q=Q[::-1];M=M[::-1]
                O[''].tri(Q,M,mt)
            continue
        tr=[t for t in S if t in recess and recess[t]>0]
        if tr:
            d=recess[tr[0]];dz=-1 if a.z>0 else 1;mv=lambda p:p+Vector((-.12*d*np.sign(p.x)*2,0,dz*d));Q=[a,b,mv(b),mv(a)];gn=(Q[1]-Q[0]).cross(Q[3]-Q[0]).normalized();g=fa if ta==tr[0] else fb;cc=g.calc_center_median()-a
            if gn.dot(cc)<0:Q=Q[::-1];gn=-gn
            O[''].tri(Q,tuple(gn),'black');strip(O[''],a,b,na,nb,.004,'gloss',.0012);continue
        gl=[t for t in S if glass(t)];oth=[t for t in S if not glass(t)]
        if gl and oth:
            if oth[0] in('frit','pil'):continue
            strip(O[piece.get(gl[0],'')],a,b,na,nb,.009,'chrome' if D.get('chr') else 'gloss',.003);continue
        if S<={'frit','pil','paint'}and 'pil' in S or S=={'sill','paint'} or S=={'frit','paint'}:strip(O[''],a,b,na,nb,.0022,'black',.0010);continue
        strip(O[''],a,b,na,nb,w if S!={'tl','paint'} else .002,'black',.0012)
    # 바퀴 집 안쪽
    for w in whs:
        for sg in(1,-1):
            r=w[1]+ar-.004;n=[18,12,8][q];G=[[(sg*x,w[1]+.01+math.sin(a)*r,w[2]+math.cos(a)*r) for x in(.48,.70,H.c['W'](w[2])-.05)] for a in np.linspace(-.25,math.pi+.25,n)]
            O[''].grid(G,'black',flip=sg>0);O[''].grid(G,'black',flip=sg<0);O[''].tri([(sg*.48,w[1]+.01+math.sin(a)*r,w[2]+math.cos(a)*r) for a in (np.linspace(-.25,math.pi+.25,n) if sg<0 else np.linspace(math.pi+.25,-.25,n))],(sg,0,0),'black')
    D['extra'](O,H,D,q);bm.free();return O
