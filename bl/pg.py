import sys,json,math;from prev import *
from mathutils import Vector
# pg.py out side|persp 총...
out,vw=sys.argv[1:3];ks=sys.argv[3:];R=json.load(open('out/guns.json'))['g'];S=setup(1800,900,int(20));M=mats('#8e9499');nc=4;nr=math.ceil(len(ks)/nc)
import bpy
for o in list(bpy.data.objects):
    if o.name.startswith('Plane'):bpy.data.objects.remove(o)
S.world.node_tree.nodes['Background'].inputs[1].default_value=1.5
for i,k in enumerate(ks):
    g=R['w_'+k];P=np.array(g['p']).reshape(-1,3);c=(P.max(0)+P.min(0))/2;s=.92/max(P[:,2].max()-P[:,2].min(),(P[:,1].max()-P[:,1].min())*1.7);x=(i%nc-(nc-1)/2)*1.0;y=-(i//nc-(nr-1)/2)*.5
    # 게임 좌표 (x,y,z) -> 화면: z가 오른쪽
    Q=(P-c)*s
    if vw!='side':a,b=.62,.28;Q=np.c_[Q[:,0]*math.cos(a)+Q[:,2]*math.sin(a),Q[:,1],-Q[:,0]*math.sin(a)+Q[:,2]*math.cos(a)];Q=np.c_[Q[:,0],Q[:,1]*math.cos(b)-Q[:,0]*math.sin(b)*-1*1,Q[:,2]] if 0 else Q
    H=dict(g);sg=-1 if 1 else 1
    N=np.array(g['n'],float).reshape(-1,3)
    if vw!='side':N=np.c_[N[:,0]*math.cos(a)+N[:,2]*math.sin(a),N[:,1],-N[:,0]*math.sin(a)+N[:,2]*math.cos(a)]
    # 오른쪽 면(-x)을 카메라로: 화면 x=z, 깊이=x
    V=np.c_[Q[:,2]+x,Q[:,1]+y,-Q[:,0]];NN=np.c_[N[:,2],N[:,1],-N[:,0]]
    H['p']=V.reshape(-1).tolist();H['n']=NN.reshape(-1).tolist();I=np.array(g['i']).reshape(-1,3);H['i']=I.reshape(-1).tolist();add(H,M)
cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=4.05;co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co
# add()는 (x,-z,y)로 놓는다: 보는 쪽은 -y(깊이 +)
co.location=(0,-6,0);co.rotation_euler=(math.pi/2,0,0)
S.render.filepath=out;bpy.ops.render.render(write_still=True)
