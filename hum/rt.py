import bpy,sys,numpy as np
from hb import *
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=int(sys.argv[2]);S.cycles.use_denoising=True;S.render.resolution_x,S.render.resolution_y=int(sys.argv[3]),int(sys.argv[4])
def mat(n,dif=None,nor=None,alpha=False,rough=.6,sss=0,tint=None):
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough
    if dif:
        i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(R+'textures/'+dif,check_existing=True);src=i.outputs[0]
        if tint:
            x=t.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;t.links.new(src,x.inputs[6]);x.inputs[7].default_value=(*tint,1);src=x.outputs[2]
        t.links.new(src,b.inputs['Base Color'])
        if alpha:t.links.new(i.outputs[1],b.inputs['Alpha'])
    if nor:
        i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(R+'textures/'+nor);i.image.colorspace_settings.name='Non-Color';q=t.nodes.new('ShaderNodeNormalMap');t.links.new(i.outputs[0],q.inputs[1]);t.links.new(q.outputs[0],b.inputs['Normal'])
    if sss:b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Radius'].default_value=(1,.35,.2);b.inputs['Subsurface Scale'].default_value=.01
    return m
def mesh(n,V,F,U,uv,m,x,sub=0):
    F2=[];U2=[]
    for f,u in zip(F,U):
        k=[i for i in range(len(f)) if f[i] not in f[:i]]
        if len(k)>2:F2.append([int(f[i]) for i in k]);U2.append([int(u[i]) for i in k])
    F,U=F2,U2;me=bpy.data.meshes.new(n);me.from_pydata([(v[0]*.1+x,-v[2]*.1,v[1]*.1) for v in V],[],F);l=me.uv_layers.new();l.data.foreach_set('uv',np.array([uv[j] for f in U for j in f],np.float32).reshape(-1));me.materials.append(m)
    for p in me.polygons:p.use_smooth=True
    o=bpy.data.objects.new(n,me);S.collection.objects.link(o)
    if sub:d=o.modifiers.new('s','SUBSURF');d.levels=d.render_levels=sub
    return o
def item(k,i):return next(c for c in CAT[k] if c['id']==i)
def person(x,P,skin,hair,brow,outfit,shoes,hc,eye='brown',lash='eyelashes01',cut=None):
    dele=set()
    def add(it,kind,alpha,rough,tint=None,dye=False,sub=0):
        q=prox(it['file'],P);mt=it['material'];d=mt['dye'] if dye and 'dye' in mt else mt.get('diffuse');mesh(kind,q['V'],q['F'],q['U'],q['uv'],mat(kind,d,mt.get('normal'),alpha,rough,tint=tint),x,sub);dele.update(q['dele'].tolist())
    if outfit:add(item('outfits',outfit),'of',True,.8)
    if shoes:add(item('shoes',shoes),'sh',False,.5)
    add(item('hair',hair),'ha',True,.45,hc,True)
    add(item('eyebrows',brow),'eb',True,.7);add(item('eyelashes',lash),'el',True,.7)
    q=prox(CAT['eyeMesh'],P);mesh('ey',q['V'],q['F'],q['U'],q['uv'],mat('ey','eyes_%s.png'%eye,rough=.06,alpha=True),x)
    keep=[i for i,f in enumerate(FV) if all(RG[f]!=255) and not all(v in dele for v in f)]
    mesh('sk',P,[list(dict.fromkeys(FV[i].tolist())) for i in keep],[FU[i][:len(dict.fromkeys(FV[i].tolist()))].tolist() for i in keep],UV,mat('sk','skin_%s_bare.jpg'%skin if not outfit else 'skin_%s.jpg'%skin,rough=.45,sss=.15),x,1)
def light(e,sz,loc,rot,c=(1,1,1)):
    l=bpy.data.lights.new('a','AREA');l.energy=e;l.size=sz;l.color=c;o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=rot;S.collection.objects.link(o)
def cam(loc,tgt_,lens):
    from mathutils import Vector
    c=bpy.data.cameras.new('c');c.lens=lens;o=bpy.data.objects.new('c',c);o.location=loc;o.rotation_euler=(Vector(tgt_)-Vector(loc)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o);S.camera=o
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.45,.5,.58,1);w.node_tree.nodes['Background'].inputs[1].default_value=.6
light(60,1.5,(-1.5,-2,3),(.8,0,-.6),(1,.95,.88));light(25,2,(2,-1.5,2),(.9,0,.9),(.8,.9,1))
exec(open(sys.argv[5]).read())
S.render.filepath=sys.argv[1];bpy.ops.render.render(write_still=True)
