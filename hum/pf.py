# 얼굴 미리 보기: pf.py 출력 "성별:모양:피부:머리:표정,..." [가로 칸 수] [각도]
from hd import *
import bpy
def run(out,L,nc=6,ang=.35,smp=24,cell=300,full=0):
    H=pickle.load(open('out/head.pkl','rb'));TXA=np.load('out/tx/face.npy');bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=smp;S.cycles.use_denoising=True;S.cycles.max_bounces=4
    nr=(len(L)+nc-1)//nc;S.render.resolution_x=nc*cell;S.render.resolution_y=int(nr*cell*1.15);S.view_settings.view_transform='Standard'
    imgs={}
    def img(name,a):
        if name in imgs:return imgs[name]
        i=bpy.data.images.new(name,a.shape[1],a.shape[0],alpha=True,float_buffer=True);i.colorspace_settings.name='Non-Color';i.pixels.foreach_set(a[::-1].astype(np.float32).ravel());i.pack();imgs[name]=i;return i
    def mat(n,i,rough,alpha,sss=0,tint=None):
        m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough;x=t.nodes.new('ShaderNodeTexImage');x.image=i;t.links.new(x.outputs[0],b.inputs['Base Color'])
        if alpha:t.links.new(x.outputs[1],b.inputs['Alpha'])
        if sss:b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Radius'].default_value=(1,.35,.2);b.inputs['Subsurface Scale'].default_value=.008
        return m
    def mesh(V,F,uv,ms,mi,loc):
        me=bpy.data.meshes.new('m');me.from_pydata([(v[0],-v[2],v[1]) for v in V],[],F.tolist());l=me.uv_layers.new();l.data.foreach_set('uv',uv[F.ravel()].astype(np.float32).ravel())
        for m in ms:me.materials.append(m)
        me.polygons.foreach_set('material_index',mi);me.polygons.foreach_set('use_smooth',np.ones(len(F),bool));o=bpy.data.objects.new('o',me);o.location=loc[:3];o.rotation_euler=(0,0,loc[3]);S.collection.objects.link(o)
    Lh=[x['id'] for x in CAT['hair']]
    for n,s in enumerate(L):
        g,i,sk_,hr,ex=(s.split(':')+['']*5)[:5];h=H[g];V=h['V'].copy()
        for a in i.split('+'):
            if a:k,w=(a.split('*')+['1'])[:2];V+=h['D'][int(k)][0]*float(w)
        for a in ex.split('+'):
            if a:k,w=(a.split('*')+['1'])[:2];V+=h['D'][11+int(k)][0]*float(w)
        loc=((n%nc-(nc-1)/2)*.30,0,-(n//nc)*.345,((n%3-1)*ang if ang else 0))
        T=TXA[int(sk_)].astype(np.float32)/255;sc=np.array([.60,.355,.235] if g=='m' else [.68,.42,.29]);im_=np.concatenate([np.clip((T[...,:3]*1.6)**2*sc,0,1),T[...,3:]],2);x0,y0,x1,y1=CE;im_[y0:y1,x0:x1,:3]=T[y0:y1,x0:x1,:3]**2;x0,y0,x1,y1=CT;im_[y0:y1,x0:x1,:3]=T[y0:y1,x0:x1,:3]**2;x0,y0,x1,y1=CL;im_[y0:y1,x0:x1,:3]=.01
        A=img('f'+sk_,im_);uv=h['uv'].copy();uv[:,1]=1-uv[:,1];ms=[mat('s',A,.45,0,.2),mat('b',img('sc',np.broadcast_to(np.array([*sc,1.]),(4,4,4)).copy()),.5,0),mat('e',A,.08,0),mat('l',A,.6,1),mat('t',A,.3,0)]
        mesh(V,h['F'],uv,ms,h['p'][h['F'][:,0]],loc)
        if hr:
            it=item('hair',hr if not hr.isdigit() else Lh[int(hr)]);q=prox(it['file'],h['P']);a,c=tri(q['F'],q['U']);mt=it['material'];t=np.array(__import__('PIL.Image',fromlist=['x']).open(TX+mt.get('dye',mt['diffuse'])).convert('RGBA')).astype(np.float32)/255
            t[...,:3]=lin(t[...,:3])*np.array([.10,.065,.045])*1.6;k=np.stack([a.ravel(),c.ravel()],1);u_,i2=np.unique(k,axis=0,return_inverse=True);mesh(q['V'][u_[:,0]]/10,i2.reshape(-1,3),q['uv'][u_[:,1]],[mat('h',img('h'+it['id'],t),.42,1)],np.zeros(len(a),int),loc)
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.50,.56,.64,1);w.node_tree.nodes['Background'].inputs[1].default_value=.75
    l=bpy.data.lights.new('a','SUN');l.energy=2.6;l.angle=.15;l.color=(1,.95,.88);o=bpy.data.objects.new('a',l);o.rotation_euler=(.85,0,-.75);S.collection.objects.link(o)
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=max(nc*.30,nr*.345);o=bpy.data.objects.new('c',c);o.location=(0,-5,1.625-(nr-1)*.345/2);o.rotation_euler=(np.pi/2,0,0);S.collection.objects.link(o);S.camera=o;S.render.filepath=out;bpy.ops.render.render(write_still=True)
if __name__=='__main__':run(sys.argv[1],sys.argv[2].split(','),int(sys.argv[3]) if len(sys.argv)>3 else 6,float(sys.argv[4]) if len(sys.argv)>4 else .35)
