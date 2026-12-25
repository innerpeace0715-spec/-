import bpy,json,sys,math,numpy as np
# prev.py 출력 W H spp "색" 차 ... : 차마다 앞/옆/뒤 (Cycles)
W=json.load(open('/home/user/-/f/site/assets/world.json'))['mats'];MN=[m[0] for m in W]
def setup(w,h,spp):
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=spp;S.cycles.use_denoising=True;S.render.resolution_x=w;S.render.resolution_y=h;S.render.threads_mode='AUTO';S.cycles.max_bounces=5;S.view_settings.view_transform='AgX';S.render.image_settings.file_format='PNG'
    wd=bpy.data.worlds.new('w');S.world=wd;wd.use_nodes=True;nt=wd.node_tree;t=nt.nodes.new('ShaderNodeTexCoord');sp=nt.nodes.new('ShaderNodeSeparateXYZ');r=nt.nodes.new('ShaderNodeValToRGB');nt.links.new(t.outputs['Generated'],sp.inputs[0]);nt.links.new(sp.outputs[2],r.inputs[0]);e=r.color_ramp.elements;e[0].position=0;e[0].color=(.05,.05,.055,1);e[1].position=1;e[1].color=(.25,.4,.75,1)
    for p,c in((.02,(.06,.06,.07,1)),(.03,(.55,.6,.68,1)),(.25,(.8,.85,.95,1))):
        q=e.new(p);q.color=c
    nt.links.new(r.outputs[0],nt.nodes['Background'].inputs[0]);nt.nodes['Background'].inputs[1].default_value=.8
    L=bpy.data.lights.new('s','SUN');L.energy=3.2;L.angle=.02;o=bpy.data.objects.new('s',L);o.rotation_euler=(.75,.25,.7);S.collection.objects.link(o)
    bpy.ops.mesh.primitive_plane_add(size=80);f=bpy.context.object;m=bpy.data.materials.new('f');m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.07,.07,.075,1);m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.8;f.data.materials.append(m)
    return S
def mats(col):
    M=[]
    for m in W:
        b=bpy.data.materials.new(m[0]);b.use_nodes=True;n=b.node_tree.nodes['Principled BSDF'];c=(m[1],m[2],m[3])
        n.inputs['Base Color'].default_value=(*c,1);n.inputs['Roughness'].default_value=m[4];n.inputs['Metallic'].default_value=m[5]
        if m[0]=='paint':
            h=col.lstrip('#');n.inputs['Base Color'].default_value=(*[(int(h[i:i+2],16)/255)**2.2 for i in(0,2,4)],1);n.inputs['Coat Weight'].default_value=1;n.inputs['Roughness'].default_value=.35;n.inputs['Coat Roughness'].default_value=.03
        if m[0] in('glass','clear'):n.inputs['Alpha'].default_value=.6 if m[0]=='glass' else .15;n.inputs['Roughness'].default_value=.02
        if m[0]=='drl':n.inputs['Emission Color'].default_value=(1,1,1,1);n.inputs['Emission Strength'].default_value=2.5
        if m[0]=='tail':n.inputs['Emission Color'].default_value=(1,.05,.03,1);n.inputs['Emission Strength'].default_value=.25
        M.append(b)
    return M
def add(R,M,mtx=None,col=None):
    P=np.array(R['p']).reshape(-1,3);I=np.array(R['i']).reshape(-1,3);me=bpy.data.meshes.new('m');V=np.c_[P[:,0],-P[:,2],P[:,1]];me.from_pydata(V.tolist(),[],I.tolist());ids=sorted(set(R['m']))
    for k in ids:me.materials.append(M[k])
    mm=np.array(R['m']);me.polygons.foreach_set('material_index',[ids.index(a) for a in mm[I[:,0]]]);N=np.array(R['n'],float).reshape(-1,3);N=np.c_[N[:,0],-N[:,2],N[:,1]];N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.normals_split_custom_set_from_vertices(N.tolist());o=bpy.data.objects.new('o',me);bpy.context.scene.collection.objects.link(o)
    if mtx:o.matrix_world=mtx
    return o
import os;DIR=os.environ.get('D','out')
VS=[[.62,6.9,1.35,.72,38],[1.5,7.2,1.1,.72,40],[2.6,6.9,1.6,.72,38]]
if __name__=='__main__':
    from mathutils import Matrix,Vector
    out,w,h,spp,col=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5];from PIL import Image
    PR=json.load(open('out/wheels.json'))['g'];ims=[]
    for k in sys.argv[6:]:
        S=setup(w,h,spp);M=mats(col);d=json.load(open(f'{DIR}/{k}.json'));
        for a,R in d['g'].items():
            if a[len(k):] in('','_dl','_dr','_hd',*['_k'+t for t in os.environ.get('K','').split(',') if t]) and R['i']:add(R,M)
        wk=[a for a in PR if a.startswith('wheel')]
        for x,r,z,ww in [q[:4] for q in d['wh']]:
            for sg in(1,-1):
                R=PR[os.environ.get('WH','wheel0')];p=np.array(R['p']).reshape(-1,3);rr=np.abs(p[:,1]).max();hw=np.abs(p[:,0]).max();T=Matrix.Translation((sg*x,-z,r))@(Matrix.Rotation(math.pi,4,'Z') if sg<0 else Matrix())@Matrix.Diagonal((ww/2/hw,r/rr,r/rr,1));add(R,M,T)
        cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co;sc=max(1,np.abs(np.array(d['g'][k]['p']).reshape(-1,3)).max()/2.45)
        for v in VS:
            p=Vector((math.sin(v[0])*v[1]*sc,-math.cos(v[0])*v[1]*sc,v[2]));co.location=p;co.rotation_euler=(Vector((0,0,v[3]))-p).to_track_quat('-Z','Y').to_euler();cam.angle=math.radians(v[4]);S.render.filepath=f'/tmp/pv{os.getpid()}.png';bpy.ops.render.render(write_still=True);ims.append(Image.open(f'/tmp/pv{os.getpid()}.png').convert('RGB'))
    n=len(VS);C=Image.new('RGB',(w*n,h*(len(ims)//n)))
    for i,a in enumerate(ims):C.paste(a,(i%n*w,i//n*h))
    C.save(out)
