# 구운 옷을 자세를 바꿔 가며 그려 본다: pv.py 출력 자세 이름,이름,...  (자세: a 팔 내림, w 걷기, s 앉기)
import sys,pickle,numpy as np
from scipy.spatial.transform import Rotation as Ro
import sk;from sk import ID,PAR,NB
OUT,LAY=pickle.load(open('out/body.pkl','rb'))
def pose(kind,g):
    q=sk.joints(sk.PM if g=='m' else sk.PF)/10;R=[Ro.identity()]*NB;E=Ro.from_euler
    L={}
    for s,k in(('L',1),('R',-1)):
        u=q[ID['for'+s]]-q[ID['arm'+s]];a=np.degrees(np.arctan2(u[1],abs(u[0])))
        L['arm'+s]=E('z',-k*(80+a),degrees=True);L['cla'+s]=E('z',-k*4,degrees=True)
    if kind=='w':L['armL']=E('x',25,degrees=True)*L['armL'];L['armR']=E('x',-30,degrees=True)*L['armR'];L['forR']=E('x',-35,degrees=True);L['thiL']=E('x',-32,degrees=True);L['shiL']=E('x',12,degrees=True);L['thiR']=E('x',18,degrees=True);L['shiR']=E('x',35,degrees=True)
    if kind=='s':
        for s in 'LR':L['thi'+s]=E('x',-85,degrees=True);L['shi'+s]=E('x',85,degrees=True);L['arm'+s]=E('x',-40,degrees=True)*L['arm'+s];L['for'+s]=E('x',-40,degrees=True)
    M=np.zeros((NB,4,4));W=[None]*NB;T=np.zeros((NB,3))
    for i in range(NB):
        n=sk.B[i][0];r=L.get(n,Ro.identity());p=PAR[i]
        if n[:3] in('ftw','atw') and n in ID:r=Ro.identity()
        if p<0:W[i]=r;T[i]=q[i]
        else:W[i]=W[p]*r;T[i]=T[p]+W[p].apply(q[i]-q[p])
    for i in range(NB):M[i,:3,:3]=W[i].as_matrix();M[i,:3,3]=T[i]-W[i].apply(q[i])
    return M
def skinv(o,kind,g):
    M=np.einsum('vb,bij->vij',o['W'],pose(kind,g));V=np.einsum('vij,vj->vi',M[:,:3,:3],o['V'])+M[:,:3,3];return V
if __name__=='__main__':
    import bpy
    from mathutils import Vector
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=12;S.cycles.use_denoising=True
    kind=sys.argv[2];L=sys.argv[3].split(',');n=len(L);S.render.resolution_x=int(min(1700,230*n));S.render.resolution_y=460
    C={1:(.30,.38,.50),2:(.18,.19,.22),3:(.6,.6,.6),0:(.72,.5,.4),4:(.75,.75,.72),5:(.7,.7,.7)};MT={}
    for k,c in C.items():
        m=bpy.data.materials.new(str(k));m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(*c,1);m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.8;MT[k]=m
    for i,nm in enumerate(L):
        x=(i-(n-1)/2)*.9
        for nn in nm.split('+'):
            g=nn[-1];o=OUT[nn];V=skinv(o,kind,g);me=bpy.data.meshes.new(nn);me.from_pydata([(v[0]+x,-v[2],v[1]) for v in V],[],o['F'].tolist());ks=sorted(set(o['p'].tolist()))
            for k in ks:me.materials.append(MT[k])
            pp=o['p'][o['F'][:,0]]
            for f,k in zip(me.polygons,pp):f.material_index=ks.index(k);f.use_smooth=True
            b=bpy.data.objects.new(nn,me);S.collection.objects.link(b);an=float(sys.argv[4]) if len(sys.argv)>4 else .5;b.location=(x,0,0);b.rotation_euler=(0,0,an)
            for v in me.vertices:v.co.x-=x
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.5,.55,.62,1);w.node_tree.nodes['Background'].inputs[1].default_value=.7
    l=bpy.data.lights.new('a','SUN');l.energy=3;l.angle=.1;o=bpy.data.objects.new('a',l);o.rotation_euler=(.8,0,-.7);S.collection.objects.link(o)
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=max(.9*n,1.8);o=bpy.data.objects.new('c',c);o.location=(0,-9,.8);o.rotation_euler=(np.pi/2,0,0);S.collection.objects.link(o);S.camera=o
    S.render.filepath=sys.argv[1];bpy.ops.render.render(write_still=True)
