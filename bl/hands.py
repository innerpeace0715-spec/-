import sys,json,math,numpy as np,bpy,bmesh
from guns import G,S
from mathutils import Vector
# 1인칭 손과 팔: 뼈대를 따라 캡슐을 놓고 복셀로 합쳐 매끈하게. 단위 mm, 총 원점 기준(z 앞, y 위, 오른쪽 -x)
def cap(P,R,B):
    for i in range(len(P)-1):
        a,b=np.array(P[i],float),np.array(P[i+1],float);n=max(2,int(np.linalg.norm(b-a)/2.2))
        for t in np.linspace(0,1,n):B.append((a+(b-a)*t,R[i]+(R[i+1]-R[i])*t))
def mesh(B,vox=2.0,sm=6,scale=1):
    bm=bmesh.new()
    for c,r in B:
        if hasattr(r,'__len__'):m=bmesh.ops.create_uvsphere(bm,u_segments=14,v_segments=9,radius=1);[setattr(v,'co',Vector((v.co.x*r[0]+c[0],v.co.y*r[1]+c[1],v.co.z*r[2]+c[2]))) for v in m['verts']]
        else:m=bmesh.ops.create_uvsphere(bm,u_segments=10,v_segments=7,radius=r);[setattr(v,'co',v.co+Vector(c)) for v in m['verts']]
    me=bpy.data.meshes.new('h');bm.to_mesh(me);bm.free();o=bpy.data.objects.new('h',me);bpy.context.scene.collection.objects.link(o);bpy.context.view_layer.objects.active=o
    r=o.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=vox;s=o.modifiers.new('s','SMOOTH');s.iterations=sm;s.factor=.5
    ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();return o
def fin(o,ratio):
    d=o.modifiers.new('d','DECIMATE');d.ratio=ratio;ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();V=[tuple(v.co) for v in ev.vertices];N=[tuple(v.normal) for v in ev.vertices];ev.calc_loop_triangles();F=[tuple(t.vertices) for t in ev.loop_triangles];return V,N,F
def right():
    """오른손: 권총 손잡이를 감싼다. 손목은 뒤 아래로"""
    B=[];B.append(((-13,-30,-32),(13,30,19)));B.append(((-6,-22,-44),(19,24,15)));B.append(((-3,-44,-46),(17,22,14)));B.append(((8,-14,-40),(12,13,14)))
    # 손가락: 오른쪽(-x)에서 앞을 돌아 왼쪽(+x)으로. 검지는 방아쇠
    cap([(-19,-9,-22),(-20,-8,6),(-14,-11,26),(-6,-14,33)],[8.6,8.2,7.2,6.2],B)
    for i,(y,z,l) in enumerate(((-32,0,1),(-50,-6,.98),(-67,-13,.88))):cap([(-19,y+3,-26+z*.5),(-21,y,z+2),(-14,y-1,20+z),(4,y-1,22+z),(17,y,10+z),(18.5,y+1,z-3)],[8.8*l,8.6*l,7.9*l,7.6*l,7.2*l,6.2*l],B)
    cap([(6,-20,-44),(17,-12,-26),(20,-10,-2),(18,-11,17)],[11,9.6,8.4,7],B)
    cap([(-2,-34,-50),(-4,-52,-78),(-8,-74,-116)],[19,20,23],B);return B
def left(long=1):
    """왼손: 총열 덮개를 아래에서 받친다"""
    B=[];o=(0,-24,0);B.append(((6,-31,-6),(24,11,32)));B.append(((18,-26,-20),(16,13,22)))
    for i,(z,l) in enumerate(((26,.95),(10,1),(-6,.98),(-21,.86))):cap([(10,-34,z-4),(-8,-37,z),(-22,-28,z+1),(-27,-9,z+1),(-23,4,z)],[9*l,8.8*l,8.2*l,7.4*l,6.3*l],B)
    cap([(24,-24,-18),(29,-12,2),(28,2,20),(25,8,32)],[11,9.6,8.4,7],B);cap([(16,-32,-26),(26,-52,-54),(38,-76,-88)],[18,19,22],B);return B
MNN=None
def out(name,B,arm,R):
    o=mesh(B);V,N,F=fin(o,.30);g=G()
    for v,n in zip(V,N):g.p.append((v[0]*S,v[1]*S,v[2]*S));g.n.append(n);g.m.append('skin')
    for f in F:g.i+=list(f)
    R[name]=(g,arm)
def tube(g,P,R,mat,n=22,cuff=None,wr=0):
    P=np.array(P,float);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);up=np.array([0,1,0.]);b=len(g.p);m=len(P)
    for i in range(m):
        u=np.cross(T[i],up);u/=np.linalg.norm(u);v=np.cross(u,T[i])
        for k in range(n):
            a=2*math.pi*k/n;r=R[i]*(1+wr*(math.sin(a*3+i*1.3)*.5+math.sin(a*2-i*2.1)*.5));d=u*math.cos(a)+v*math.sin(a);dr=(R[min(m-1,i+1)]-R[max(0,i-1)])/(np.linalg.norm(P[min(m-1,i+1)]-P[max(0,i-1)])+1e-9);nn=d-T[i]*dr;nn/=np.linalg.norm(nn);g.p.append(tuple((P[i]+d*r)*S));g.n.append(tuple(nn));g.m.append(mat)
    for i in range(m-1):
        for k in range(n):a,c=b+i*n+k,b+i*n+(k+1)%n;g.i+=[a,a+n,c+n,a,c+n,c]
def path(a,b,n):a,b=np.array(a,float),np.array(b,float);return [a+(b-a)*t for t in np.linspace(0,1,n)]
if __name__=='__main__':
    MN={m[0]:i for i,m in enumerate(json.load(open('/home/user/-/f/site/assets/world.json'))['mats'])};d=json.load(open('out/guns.json'))
    for nm,B,w,e in(('r',right(),(-6,-68,-104),(-62,-196,-330)),('l',left(),(36,-73,-84),(120,-200,-330))):
        o=mesh(B);V,N,F=fin(o,.34);g=G()
        for v,n in zip(V,N):g.p.append((v[0]*S,v[1]*S,v[2]*S));g.n.append(n);g.m.append('shirt')
        for f in F:g.i+=list(f)
        P=path(w,e,11);tube(g,P,[20.5,22,25,29,33,36,38,39,40,41,42],'shirt',20,wr=.01);d['g'][f'fp_h{nm}']=g.pack(MN);g=G();tube(g,P,[27,31,32,34,37,40,43,46,49,52,55],'shirt',24,wr=.05);tube(g,path(w,np.array(w)+(np.array(e)-np.array(w))*.05,4),[28.5,29.5,29.5,28],'shirt',24);d['g'][f'fp_s{nm}']=g.pack(MN)
    for k in list(d['g']):
        if k in('fp_hr0','fp_hr1','fp_hl0','fp_hl1'):del d['g'][k]
    json.dump(d,open('out/guns.json','w'));print([k for k in d['g'] if k[0]=='f'])
