# 주인공 머리 찍기. 쓰는 법: python3 herop.py 이름 [나올 폴더] [--cycles] [--bald]
import sys,os,numpy as np,bpy
from mathutils import Vector
def reset(w,h,smp=48,thr=2):
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=smp;S.cycles.use_denoising=True;S.cycles.max_bounces=4;S.cycles.transparent_max_bounces=24;S.render.threads_mode='FIXED';S.render.threads=thr;S.render.resolution_x,S.render.resolution_y=int(w),int(h);S.view_settings.view_transform='Standard';S.cycles.adaptive_threshold=.06;return S
B_=lambda V:np.stack([V[:,0],-V[:,2],V[:,1]],1)       # 게임 축 → Blender 축
def mesh(n,V,F,mat,uv=None,N=None,col=None,smooth=True):
    """F: 삼각면/사각면 [n,k]. uv: 꼭짓점별(그림 아래 방향) 또는 모서리별. N: 꼭짓점 법선"""
    me=bpy.data.meshes.new(n);k=F.shape[1];me.vertices.add(len(V));me.vertices.foreach_set('co',B_(V).astype(np.float32).ravel());me.loops.add(F.size);me.loops.foreach_set('vertex_index',F.astype(np.int32).ravel());me.polygons.add(len(F));me.polygons.foreach_set('loop_start',np.arange(0,F.size,k,dtype=np.int32));me.update(calc_edges=True)
    if uv is not None:
        q=uv[F.ravel()] if len(uv)==len(V) else uv.reshape(-1,2);l=me.uv_layers.new(name='uv');q=np.stack([q[:,0],1-q[:,1]],1);l.data.foreach_set('uv',q.astype(np.float32).ravel())
    me.polygons.foreach_set('use_smooth',np.full(len(F),smooth))
    if col is not None:
        for nm,c in col.items():a=me.attributes.new(nm,'FLOAT','POINT');a.data.foreach_set('value',np.asarray(c,np.float32))
    if N is not None:me.normals_split_custom_set_from_vertices(B_(N).astype(np.float32).tolist())
    me.materials.append(mat);o=bpy.data.objects.new(n,me);bpy.context.scene.collection.objects.link(o);return o
def simple(n,c,r=.5,sss=0):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=r;b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Radius'].default_value=(1,.35,.2);b.inputs['Subsurface Scale'].default_value=.006;return m
def area(e,sz,loc,tgt,c=(1,1,1)):
    l=bpy.data.lights.new('a','AREA');l.energy=e;l.size=sz;l.color=c;o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.collection.objects.link(o)
def light(kind='day'):
    S=bpy.context.scene;w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;bg=w.node_tree.nodes['Background'];T=(0,-.08,1.65)
    if kind=='clay':bg.inputs[0].default_value=(.55,.6,.68,1);bg.inputs[1].default_value=.45;area(9,.5,(-.9,-1.2,2.4),T,(1,.96,.9));area(2.5,.8,(1.2,-.9,1.7),T,(.85,.92,1))
    if kind=='day':
        # 맑은 낮: 하늘빛 + 해 + 바닥 되비침
        t=w.node_tree;tc=t.nodes.new('ShaderNodeTexCoord');sp=t.nodes.new('ShaderNodeSeparateXYZ');r=t.nodes.new('ShaderNodeValToRGB');t.links.new(tc.outputs['Generated'],sp.inputs[0]);t.links.new(sp.outputs[2],r.inputs[0]);e=r.color_ramp.elements;e[0].position=.0;e[0].color=(.30,.27,.24,1);e[1].position=1;e[1].color=(.30,.45,.75,1);x=e.new(.47);x.color=(.34,.32,.29,1);x=e.new(.52);x.color=(.72,.76,.80,1);t.links.new(r.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=.75
        l=bpy.data.lights.new('s','SUN');l.energy=3.4;l.angle=.03;l.color=(1,.93,.82);o=bpy.data.objects.new('s',l);o.rotation_euler=Vector((.75,.95,-.95)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
    if kind=='night':
        bg.inputs[0].default_value=(.03,.045,.085,1);bg.inputs[1].default_value=.55;area(26,.35,(.9,-1.3,3.0),T,(1,.66,.34));area(7,.5,(-1.6,.5,1.9),T,(.35,.62,1));area(2.2,.6,(-.9,-1.4,1.45),T,(1,.25,.45))
def cam(yaw=0,h=.26,px=None,look=(0,1.645,.06),pitch=0,lens=85):
    """yaw 도: + 는 인물의 왼쪽에서 본다. h: 화면 세로에 담을 높이(m)"""
    S=bpy.context.scene;y,p=np.radians(yaw),np.radians(pitch);c=bpy.data.cameras.new('c');c.lens=lens;c.sensor_fit='VERTICAL';c.sensor_height=24;d=h*lens/24;o=bpy.data.objects.new('c',c);t=Vector((look[0],-look[2],look[1]));o.location=t+Vector((np.sin(y)*np.cos(p)*d,-np.cos(y)*np.cos(p)*d,np.sin(p)*d));o.rotation_euler=(t-o.location).to_track_quat('-Z','Y').to_euler();c.clip_start=.01;S.collection.objects.link(o);S.camera=o;return o
def shot(f):bpy.context.scene.render.filepath=f;bpy.ops.render.render(write_still=True)
# ----- 구운 그림으로 만드는 재질: 게임 셰이더가 하는 셈을 그대로 흉내 낸다 -----
_I={}
def img(n,a):
    a=np.ascontiguousarray(a,np.float32)
    if a.shape[2]==3:a=np.concatenate([a,np.ones_like(a[...,:1])],2)
    if a.shape[2]==2:a=np.concatenate([a,np.ones_like(a)],2)
    i=bpy.data.images.new(n,a.shape[1],a.shape[0],alpha=True,float_buffer=True);i.colorspace_settings.name='Non-Color';i.alpha_mode='CHANNEL_PACKED';i.pixels.foreach_set(a[::-1].ravel());i.pack();return i
def _mat(n):m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;return m,t,t.nodes['Principled BSDF'],t.nodes['Material Output']
def _tx(t,i):x=t.nodes.new('ShaderNodeTexImage');x.image=i;x.interpolation='Linear';return x
def headmats(Cc,Nn,Mm,tone,hair,Wn=None,wk=0.):
    tone=np.asarray(tone);hair=np.asarray(hair);sk=(Cc[...,:3]*1.6)**2*tone;k=Cc[...,3:]*.85;sk=sk*(1-k)+(hair*.55+sk*.10)*k;aoF=Mm[...,2:3].repeat(2,0).repeat(2,1);sk=np.clip(sk,0,1)
    M={};m,t,b,o=_mat('skin');x=_tx(t,img('c',sk));t.links.new(x.outputs[0],b.inputs['Base Color']);N_=Nn.copy()
    if wk and Wn is not None:
        import cv2;w=cv2.resize(Wn,(N_.shape[1],N_.shape[0]));s=cv2.resize(Mm[...,3],(N_.shape[1],N_.shape[0]))[...,None]*wk;N_=N_*(1-s)+w*s
    q=N_*2-1;z=np.sqrt(np.clip(1-(q*q).sum(2),0.01,1));i=img('n',np.stack([N_[...,0],1-N_[...,1],z*.5+.5],2));x=_tx(t,i);nm=t.nodes.new('ShaderNodeNormalMap');nm.uv_map='uv';t.links.new(x.outputs[0],nm.inputs[1]);t.links.new(nm.outputs[0],b.inputs['Normal'])
    x=_tx(t,img('m',Mm[...,:3]));s=t.nodes.new('ShaderNodeSeparateColor');t.links.new(x.outputs[0],s.inputs[0]);t.links.new(s.outputs[0],b.inputs['Roughness']);b.inputs['Subsurface Weight'].default_value=.55;b.inputs['Subsurface Radius'].default_value=(1,.30,.16);b.inputs['Subsurface Scale'].default_value=.0045;b.inputs['Specular IOR Level'].default_value=.42;b.inputs['Coat Weight'].default_value=.10;b.inputs['Coat Roughness'].default_value=.28;M[10]=m
    m,t,b,o=_mat('neck');b.inputs['Base Color'].default_value=(*tone,1);b.inputs['Roughness'].default_value=.55;b.inputs['Subsurface Weight'].default_value=.4;b.inputs['Subsurface Scale'].default_value=.0045;b.inputs['Subsurface Radius'].default_value=(1,.3,.16);M[11]=m
    e=img('e',Cc[...,:3]**2)
    for p,r in((12,.35),(14,.16)):m,t,b,o=_mat('e%d'%p);x=_tx(t,e);t.links.new(x.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=r;b.inputs['Specular IOR Level'].default_value=.15 if p==12 else .5;b.inputs['Subsurface Weight'].default_value=.12;b.inputs['Subsurface Scale'].default_value=.002;M[p]=m
    m,t,b,o=_mat('lash');lc=np.where(Cc[...,2:3]>.5,hair*.75+.002,.0045)*(Cc[...,:1]*1.4+.3);x=_tx(t,img('l',np.concatenate([lc,Cc[...,3:]],2)));t.links.new(x.outputs[0],b.inputs['Base Color']);t.links.new(x.outputs[1],b.inputs['Alpha']);b.inputs['Roughness'].default_value=.5;b.inputs['Specular IOR Level'].default_value=.25;M[13]=m
    m,t,b,o=_mat('cornea');f=t.nodes.new('ShaderNodeFresnel');f.inputs[0].default_value=1.40;g=t.nodes.new('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=.03;tr=t.nodes.new('ShaderNodeBsdfTransparent');mx=t.nodes.new('ShaderNodeMixShader');t.links.new(f.outputs[0],mx.inputs[0]);t.links.new(tr.outputs[0],mx.inputs[1]);t.links.new(g.outputs[0],mx.inputs[2]);t.links.new(mx.outputs[0],o.inputs[0]);M[15]=m
    m,t,b,o=_mat('shade');x=_tx(t,img('s',np.concatenate([Cc[...,:3]**2,Cc[...,3:]],2)));d=t.nodes.new('ShaderNodeBsdfDiffuse');t.links.new(x.outputs[0],d.inputs[0]);tr=t.nodes.new('ShaderNodeBsdfTransparent');mx=t.nodes.new('ShaderNodeMixShader');t.links.new(x.outputs[1],mx.inputs[0]);t.links.new(tr.outputs[0],mx.inputs[1]);t.links.new(d.outputs[0],mx.inputs[2]);t.links.new(mx.outputs[0],o.inputs[0]);M[16]=m
    return M
def head(o,M,ex={},lod=0,gaze=None):
    """ex: {표정번호: 세기}. 모형 하나를 부위마다 나눠 올린다"""
    V=o['V'].copy();N=o['N'].copy()
    for k,w in ex.items():V+=o['DV'][:,k]*w;N+=o['DN'][:,k]*w
    if 0 in ex:V+=o['DV'][:,8]*4*ex[0]*(1-ex[0])
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);F=o['lod'][lod];p=o['p'][F[:,0]]
    for k in np.unique(p):
        f=F[p==k];u=np.unique(f);m=np.zeros(len(V),int);m[u]=np.arange(len(u));ob=mesh('p%d'%k,V[u],m[f],M[k],o['uv'][u],N[u])
        if k in(15,16):ob.visible_shadow=False
def hairmat(A,B,color,rough=.42):
    m,t,b,o=_mat('hair');r=(A[...,:1]*1.6)**2;x=_tx(t,img('ha',np.concatenate([(.45+.55*np.clip(r,0,1.7)).repeat(3,2),B[...,None]],2)));c=t.nodes.new('ShaderNodeMix');c.data_type='RGBA';c.blend_type='MULTIPLY';c.inputs[0].default_value=1;t.links.new(x.outputs[0],c.inputs[6]);at=t.nodes.new('ShaderNodeAttribute');at.attribute_name='sh';d=t.nodes.new('ShaderNodeMix');d.data_type='RGBA';d.blend_type='MULTIPLY';d.inputs[0].default_value=1;t.links.new(c.outputs[2],d.inputs[6]);t.links.new(at.outputs['Fac'],d.inputs[7]);e=t.nodes.new('ShaderNodeMix');e.data_type='RGBA';e.blend_type='MULTIPLY';e.inputs[0].default_value=1;t.links.new(d.outputs[2],e.inputs[6]);e.inputs[7].default_value=(*[v*1.12 for v in color],1);t.links.new(e.outputs[2],b.inputs['Base Color'])
    t.links.new(x.outputs[1],b.inputs['Alpha']);n=_tx(t,img('hn',np.stack([A[...,1],np.full_like(A[...,1],.5),np.full_like(A[...,1],.9)],2)));nm=t.nodes.new('ShaderNodeNormalMap');nm.uv_map='uv';nm.inputs[0].default_value=.7;t.links.new(n.outputs[0],nm.inputs[1]);t.links.new(nm.outputs[0],b.inputs['Normal']);b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=.6;b.inputs['Anisotropic'].default_value=.75;tg=t.nodes.new('ShaderNodeTangent');tg.direction_type='UV_MAP';tg.uv_map='uv';t.links.new(tg.outputs[0],b.inputs['Tangent']);b.inputs['Anisotropic Rotation'].default_value=.25;return m
def hair(o,m,lod=0):
    F=o['lod'][lod];mesh('hair',o['V'],F,m,o['uv'],o['N'],{'sh':np.clip(o['ao'],0,1)*(.86+.28*o['rnd'])})
def ghair(P,sid,m_=None,color=(.012,.009,.008)):
    """게임의 기존 머리카락(원본 자료)을 씌워 본다. P: 굵은 자리(m)"""
    import cv2;from cmp import item,prox,CAT;from bk import tri;from hd import TX,lin;from PIL import Image
    it=item('hair',sid);q=prox(it['file'],P*10);a,c=tri(q['F'],q['U']);mt=it['material'];t=np.array(Image.open(TX+mt.get('dye',mt['diffuse'])).convert('RGBA').resize((1024,1024))).astype(np.float32)/255;t[...,:3]=lin(t[...,:3]);k=t[...,3]>.5;t[...,:3]*=np.asarray(color)/max(t[k][:,:3].mean(),1e-3)
    m,tt,b,o=_mat('gh');x=_tx(tt,img('gh',t));tt.links.new(x.outputs[0],b.inputs['Base Color']);tt.links.new(x.outputs[1],b.inputs['Alpha']);b.inputs['Roughness'].default_value=.4;k=np.stack([a.ravel(),c.ravel()],1);u,i=np.unique(k,axis=0,return_inverse=True);uv=q['uv'][u[:,1]].copy();uv[:,1]=1-uv[:,1];mesh('gh',q['V'][u[:,0]]/10,i.reshape(-1,3),m,uv)
# ----- 명령줄: python3 herop.py 이름 [나올 폴더] [--cycles] -----
# 기본은 실시간(WebGL) 화면이다. 게임에 들어갈 파일(f/site/assets/hum/hero_*)을 그대로 읽는다. --cycles 는 광선 추적으로 정면 한 장을 더 뽑아 견준다
SHOTS=[('neutral',0,{}),('threeq',35,{}),('profile',90,{}),('smile',18,{2:1.}),('frown',0,{3:1.}),('angry',-18,{7:1.,5:.6}),('closed',0,{0:1.}),('open',15,{1:1.})]
def sheet(name,out,cyc=0,ho=1):
    import cv2,heroh;from hero import load,readhead,rimgs,OUT_;from herov import View
    C=load(name);R,J=readhead(OUT_+f'hero_{name}.json');g=C['sex'];o,h=R['hd_'+g],R['hr_'+g] if ho else None;im=rimgs(name);A,B=heroh.load_atlas();v=View();v.tex(*im,A,B);K=dict(o=o,hair=h,tone=C['tone'],hc=C['haircol'],ss=2);os.makedirs(out,exist_ok=True);r=[];look=(0,1.655,.05)
    for kd in('day','night'):
        q=[v.shot(None,yaw=y,ex=e,kind=kd,w=520,ht=640,h=.29,look=look,**K) for _,y,e in SHOTS];f=f'{out}/{name}_{kd}.png';cv2.imwrite(f,np.concatenate([np.concatenate(q[:4],1),np.concatenate(q[4:],1)]));r.append(f)
        f=f'{out}/{name}_{kd}_big.png';v.shot(f,yaw=22 if kd=='day' else -22,kind=kd,w=1000,ht=1250,h=.28,look=look,**K);r.append(f)     # 얼굴 높이 약 1000px
    f=f'{out}/{name}_eye.png';v.shot(f,yaw=12,w=1300,ht=760,h=.075,look=(0,1.648,.1),**K);r.append(f);f=f'{out}/{name}_lod.png';cv2.imwrite(f,np.concatenate([v.shot(None,yaw=30,lod=l,w=520,ht=640,h=.29,look=look,**K) for l in range(3)],1));r.append(f);v.close()
    if cyc:
        reset(520,640,32,2);hc=C['haircol'];M=headmats(*[im[i] for i in(0,1,3)],C['tone'],hc,im[2],0);head(o,M,{},0)
        if ho:hair(h,hairmat(A,B,hc),0)
        light('day');cam(22,h=.29,look=look);f=f'{out}/{name}_cycles.png';shot(f);r.append(f)
    return r
if __name__=='__main__':
    a=[x for x in sys.argv[1:] if x[0]!='-'];print(*sheet(a[0] if a else 'doyun',a[1] if len(a)>1 else '/home/user/-/hum/out/hero','--cycles' in sys.argv,'--bald' not in sys.argv),sep='\n')
