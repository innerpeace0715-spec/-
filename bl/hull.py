import bpy,bmesh,numpy as np,math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
def sp(P):
    """부드러운 곡선: (z,값) 목록 -> 함수 (단조 3차)"""
    P=sorted(P);x=np.array([p[0] for p in P],float);y=np.array([p[1] for p in P],float);h=np.diff(x);d=np.diff(y)/h;m=np.zeros(len(x))
    for i in range(1,len(x)-1):
        if d[i-1]*d[i]>0:
            w1=2*h[i]+h[i-1];w2=h[i]+2*h[i-1];m[i]=(w1+w2)/(w1/d[i-1]+w2/d[i])
    m[0]=d[0];m[-1]=d[-1]
    def f(q):
        q=min(max(q,x[0]),x[-1]);i=min(np.searchsorted(x,q,side='right')-1,len(h)-1);t=(q-x[i])/h[i]
        return float((2*t**3-3*t*t+1)*y[i]+(t**3-2*t*t+t)*h[i]*m[i]+(-2*t**3+3*t*t)*y[i+1]+(t**3-t*t)*h[i]*m[i+1])
    return f
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(max((x-a)/(b-a),0),1))
def roundpoly(P,R,n):
    """모서리를 둥글린 꺾은선을 같은 간격 n점으로"""
    out=[P[0]]
    for i in range(1,len(P)-1):
        a,b,c=map(np.array,(P[i-1],P[i],P[i+1]));u=a-b;v=c-b;lu=np.linalg.norm(u)+1e-9;lv=np.linalg.norm(v)+1e-9;r=min(R[i-1],lu*.48,lv*.48);p=b+u/lu*r;q=b+v/lv*r
        for t in np.linspace(0,1,9):out.append((1-t)**2*p+2*t*(1-t)*b+t*t*q)
    out.append(P[-1]);O=np.array(out,float);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(O,axis=0),axis=1))]
    return O,s
class Hull:
    """c: z0,z1 앞뒤 끝, 곡선들. 반쪽 단면 = 바닥~옆구리(nl점) + 벨트~지붕 가운데(nu점)"""
    def __init__(s,c,ns=110,nl=22,nu=26,K=10):
        s.c=c;bm=s.bm=bmesh.new();F=c['front'];B=c['rear'];zs=np.r_[B-0,np.linspace(B+.004,B+.30,16),np.linspace(B+.34,F-.34,ns-32),np.linspace(F-.30,F-.004,16)]
        rows=[]
        for z in zs:
            half=s.sec(z,nl,nu);L=[(x,y) for x,y in half];full=L+[(-x,y) for x,y in L[-2:0:-1]]
            rows.append([bm.verts.new(s.warp(x,y,z)) for x,y in full])
        n=len(rows[0])
        for a,b in zip(rows,rows[1:]):
            for i in range(n):
                j=(i+1)%n;bm.faces.new((a[i],a[j],b[j],b[i]))
        for r,fl in((rows[0],1),(rows[-1],0)):
            # 끝막이: 격자로 채워 매끈하게
            N=len(half);A=r[:N];C=[r[0]]+r[-1:N-2+0:-1][:N-2]+[r[N-1]]
            prevA=A;
            lines=[A];ze=zs[0] if fl else zs[-1];hf=s.sec(ze,nl,nu)
            for k in range(1,K):
                t=1-2*k/K;lines.append([A[0] if i==0 else A[-1] if i==N-1 else bm.verts.new(s.warp(hf[i][0]*t,hf[i][1],ze)) for i in range(N)])
            lines.append(C)
            for a,b in zip(lines,lines[1:]):
                for i in range(N-1):
                    q=[]
                    for v in (a[i],a[i+1],b[i+1],b[i]):
                        if v not in q:q.append(v)
                    if len(q)>2:
                        try:bm.faces.new(q if fl else q[::-1])
                        except ValueError:pass
        bm.normal_update();bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.normal_update()
        s.bvh=BVHTree.FromBMesh(bm);bm.verts.ensure_lookup_table();bm.faces.ensure_lookup_table()
        s.src=[([v.co.copy() for v in f.verts],[v.normal.copy() for v in f.verts]) for f in bm.faces]
    def sec(s,z,nl,nu):
        c=s.c;W=c['W'](z);yb=c['yb'](z);ym=c['ym'](z);yt=c['belt'](z);Wb=c['Wb'](z);top=c['top'](z);Wt=c['Wt'](z);rail=c['rail'](z);cr=c['cr'](z)
        # 끝에서 둥글게 모은다
        e=min(1,(c['front']-z)/c['rf'],(z-c['rear'])/c['rr']);k=math.sqrt(max(0,1-(1-e)**2.2)) if e<1 else 1;k=.80+.2*k;cy=(yb+min(top,yt+.12))/2;q=.88+.12*(k-.8)/.2
        low=[(0,yb),(W*.70,yb),(W*.955,yb+.035),(W*.992,yb+.16),(W,ym),(W*(1-c['tuck'](z)*1.6),yt-(yt-ym)*.42),(W*(1-c['tuck'](z)*.35),yt-(yt-ym)*.20),(Wb,yt)]
        O,L=roundpoly(low,[.05,.07,.12,.16,.13,.022],0)
        t=np.linspace(0,L[-1],nl+1);lo=[(np.interp(a,L,O[:,0]),np.interp(a,L,O[:,1])) for a in t]
        up=[(Wb,yt),(Wt,rail),(Wt*.55,rail+(top-rail)*.80),(0,top)]
        O,L=roundpoly(up,[cr,.30],0);t=np.linspace(0,L[-1],nu+1);hi=[(np.interp(a,L,O[:,0]),np.interp(a,L,O[:,1])) for a in t]
        r=lo[:-1]+hi
        return [(x*k,cy+(y-cy)*q) for x,y in r]
    def warp(s,x,y,z):
        c=s.c
        if c.get('sc'):x,y,z=s.sculpt(x,y,z)
        f=ss(c['front']-1.15,c['front'],z);b=ss(c['rear']+1.0,c['rear'],z);u=abs(x)/c['Wm']
        z-=f*(c['pf']*u**2.4+c['ff'](y));z+=b*(c['pr']*u**2.6+c['fr'](y))
        return(x,y,z)
    def sculpt(s,x,y,z):
        """판을 두드려 만든 듯한 입체: 바퀴 위 근육, 문짝의 파인 면, 어깨선, 보닛 융기, 앞뒤 범퍼의 단"""
        c=s.c;q=c['sc'];Wm=c['Wm'];a=abs(x);sg=1 if x>=0 else -1;u=a/Wm;F,B=c['front'],c['rear'];g=math.exp;yb=c['belt'](z);gc=c['yb'](0);dx=dy=dz=0
        m=ss(.62,.90,u)*(1-ss(yb-.005,yb+.05,y))
        if m>0:
            for zw,yw,rw,A in q['w']:
                yp=yw+rw+.055;dx+=A*g(-((z-zw)/(rw*1.45))**2)*g(-((y-yp)/.155)**2)
                r=math.hypot(z-zw,y-yw);dx+=q['ar']*g(-((r-(rw+.105))/.060)**2)
            zr,zf=q['w'][1][0],q['w'][0][0];r1,r2=q['w'][1][2],q['w'][0][2]
            w=ss(zr+r1+.02,zr+r1+.42,z)*(1-ss(zf-r2-.36,zf-r2+.02,z));yl=q['y0']+q['rk']*(zf-z)/(zf-zr);t=y-yl;h=q['h']
            dx-=q['C']*w*(ss(-.10,0,t) if t<0 else (1-ss(0,h,t)))
            dx-=q['nar']*w*(1-ss(yb-.16,yb-.05,y))
            yL=yb-q['ln'];t=y-yL;ed=ss(B+.02,B+.22,z)*(1-ss(F-.40,F-.12,z));dx+=q['L']*ed*(ss(-.13,0,t) if t<0 else 1-ss(0,.022,t))
            dx+=q['sl']*w*(1-ss(gc+.07,gc+.17,y))
        dx*=m
        ck=q['cowl'];top=ss(yb-.03,yb+.03,y)
        if z>ck-.05 and top>0:
            v=a/(.72*Wm);e=ss(ck,ck+.18,z)*(1-ss(F-.42,F-.10,z));dy+=top*e*(q['hr']*(g(-((v-.60)/.075)**2)+.55*ss(.60,.72,v)*(1-ss(.86,1.08,v)))-q['hd']*g(-(v/.40)**4))
        fz=ss(F-.34,F-.06,z)
        if fz>0:
            no=c['top'](F);ybF=c['yb'](F);H=no-ybF;t=(y-ybF)/H
            dz+=fz*q['fb']*(.055*g(-((t-.05)/.085)**2)-.035*g(-((t-.24)/.075)**2)*(1-ss(.62,.80,u))+.030*g(-((t-.96)/.055)**2)-.028*g(-((t-.80)/.085)**2)*ss(.42,.60,u)+.034*g(-((t-.56)/.17)**2)*(1-ss(.42,.62,u))+.026*g(-((u-.80)/.055)**2)*g(-((t-.25)/.22)**2))
        bz=1-ss(B+.06,B+.32,z)
        if bz>0:
            tl=q['tl'];lo=gc+.09;t=(y-lo)/(tl-lo)
            dz-=bz*q['rb']*(.050*g(-((t-1.0)/.045)**2)*(1-ss(tl+.06,tl+.16,y))-.030*g(-((t-.80)/.10)**2)+.045*g(-((t-.34)/.20)**2)-.030*g(-((t-.02)/.10)**2)*(1-ss(.55,.72,u)))
        return x+sg*dx,y+dy,z+dz
    # ---- 영역 자르기
    def cut(s,poly,ax,sel):
        """poly: 닫힌 2차원 윤곽, ax: 투영 축(0 옆 (z,y), 1 위 (x,z), 2 앞뒤 (x,y))"""
        bm=s.bm;pr={0:lambda v:(v.z,v.y),1:lambda v:(v.x,v.z),2:lambda v:(v.x,v.y)}[ax];n=len(poly)
        area=sum(poly[i][0]*poly[(i+1)%n][1]-poly[(i+1)%n][0]*poly[i][1] for i in range(n))
        for i in range(n):
            a,b=np.array(poly[i]),np.array(poly[(i+1)%n]);d=b-a;L=np.linalg.norm(d)
            if L<1e-6:continue
            d/=L;no=np.array([d[1],-d[0]])
            lo=np.minimum(a,b)-.001;hi=np.maximum(a,b)+.001
            fs=[]
            for f in bm.faces:
                if not sel(f.calc_center_median(),f.normal):continue
                P=np.array([pr(v.co) for v in f.verts])
                if (P.max(0)<lo).any() or (P.min(0)>hi).any():continue
                q=(P-a)@no
                if q.max()<1e-6 or q.min()>-1e-6:continue
                fs.append(f)
            if not fs:continue
            co={0:(0,a[1],a[0]),1:(a[0],0,a[1]),2:(a[0],a[1],0)}[ax];nn={0:(0,no[1],no[0]),1:(no[0],0,no[1]),2:(no[0],no[1],0)}[ax]
            g=set(fs)
            for f in fs:g.update(f.edges);g.update(f.verts)
            bmesh.ops.bisect_plane(bm,geom=list(g),plane_co=co,plane_no=nn,dist=1e-5)
        pts=np.array(poly)
        def inside(p):
            x,y=p;c=False;j=n-1
            for i in range(n):
                xi,yi=pts[i];xj,yj=pts[j]
                if (yi>y)!=(yj>y) and x<(xj-xi)*(y-yi)/(yj-yi)+xi:c=not c
                j=i
            return c
        return [f for f in bm.faces if sel(f.calc_center_median(),f.normal) and inside(pr(f.calc_center_median()))]
    def nrm(s,co):
        K=s.__dict__.setdefault('_k',{});q=(round(co[0]*4e3),round(co[1]*4e3),round(co[2]*4e3));r=K.get(q)
        if r is None:r=K[q]=s._nrm(co)
        return r.copy()
    def _nrm(s,co):
        h=s.bvh.find_nearest(co)
        if h[0] is None:return Vector((0,1,0))
        P,N=s.src[h[2]];w=[1/(1e-6+(p-h[0]).length_squared) for p in P]
        # 사각형 안 역거리 대신 이중선형에 가깝게
        n=Vector((0,0,0))
        for a,b in zip(w,N):n+=b*a
        return n.normalized()
