# 옷 미리보기: 게임 색칠을 흉내 내어 그린다 (옷감 그림의 명암비 x 고른 색, 주름 방향, 살 그림)
# 쓰기: python3 exgv.py 출력.jpg v1|v2 자세(a 서기,w 걷기,s 앉기) 방향(f 앞,b 뒤,q 비스듬히,l 옆,k 뒤 비스듬히) 조각+조각:윗옷색:아래옷색:신발색:강조색,... [구도 full|up|lo|mid|ft] [그림 크기 1024|2048]
#       EXV_FAT=1 뚱뚱, EXV_S=표본 수, EXV_W=한 사람 너비(px), EXV_GREY=1 색 없이 회색(모양만 볼 때)
# (같은 때 돌던 다른 작업이 exv.py 라는 이름을 써서 이 파일은 exgv.py 다)
import sys,os,pickle,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__))
PAL=[(.045,.10,.28),(.42,.05,.05),(.60,.56,.50),(.05,.07,.06),(.10,.22,.12),(.50,.33,.12),(.75,.74,.72),(.03,.03,.035),(.25,.27,.30),(.33,.20,.30),(.08,.16,.20),(.55,.12,.20),(.16,.10,.06),(.30,.36,.42)]
SKIN=np.array([.58,.37,.27]);WT=np.array([.78,.775,.75])
FAB=['cotton','denim','knit','rib','wool','leather','nylon','fleece','rubber','metal']
_C1=[None]
def load(src):
    """v1: 지금 게임에 든 자료, v2: out/ex/body2.pkl 과 새 그림"""
    if src=='v1':
        OUT,LAY=pickle.load(open(HERE+'/out/body.pkl','rb'));C=np.load(HERE+'/out/tx/cloth.npy');T={i:dict(c=C[i],m=None) for i in range(len(C))};return OUT,LAY,T
    OUT,LAY,EX=pickle.load(open(HERE+'/out/ex/'+(src if src.endswith('.pkl') else 'body2.pkl'),'rb'));return OUT,LAY,EX
def tex(T,l,res=1024):
    """층 그림을 읽는다. v2 는 파일 이름으로 들어 있다. 아직 굽지 않은 층과 살은 옛 그림으로 본다"""
    if l in T and isinstance(T[l],dict) and 'c' in T[l]:return T[l]['c'],T[l]['m']
    import cv2
    if l not in T.get('maps',{}):
        if _C1[0] is None:_C1[0]=np.load(HERE+'/out/tx/cloth.npy')
        return _C1[0][l if l<13 else 1],None
    M=T['maps'][l][res];d=HERE+'/out/ex/';c=cv2.imread(d+M['c'],cv2.IMREAD_UNCHANGED)[...,[2,1,0,3]];m=cv2.imread(d+M['m'],cv2.IMREAD_UNCHANGED)[...,::-1] if M.get('m') else None;return c,m
def shade(c,m,part,col,acc,inner=WT,sock=.62,grey=0):
    """게임 조각 셰이더를 흉내 낸다 → 바탕색(선형), 법선 그림, 거칠기, 금속"""
    r=(c[...,0]/255.*1.6)**2;a=c[...,3]/255.;n=c[...,1:3]/255.*2-1;h,w=r.shape;rough=np.full((h,w),.86,np.float32);metal=np.zeros((h,w),np.float32)
    if part==0:
        b=SKIN*(c[...,:3]/255.*1.6)**2;n=n*0;rough[:]=.5
    elif part==3 and m is None:
        b=np.array(col)[None,None]*np.clip(r*.88+.12,.22,1.7)[...,None];dk=a<.4;b[dk]=(.028*np.clip(r*2,.3,2))[dk][:,None];rough[:]=.5
    elif part==5 and m is None:b=np.full((h,w,3),sock)*np.clip(r,.22,1.7)[...,None]
    else:
        b=np.broadcast_to(np.array(col,np.float32),(h,w,3)).copy();sh=(a>=.45)&(a<=.8);ti=(a>=.2)&(a<.45);dk=a<.1
        if part==4:b[:]=inner
        if part==5:b[:]=sock
        b[sh]=WT;b[ti]=acc;rr=np.clip(r,.22,1.7);rr=np.where(sh,rr*.5+.5,rr);b=b*rr[...,None];b[dk]=(.028*np.clip(r*2,.3,2))[dk][:,None]
    if grey and part:b=np.broadcast_to(np.array([.5,.5,.5]),(h,w,3))*np.clip(r,.22,1.7)[...,None]
    if m is not None and part:
        f=np.round((m[...,1].astype(np.float32)-12)/25).astype(int)
        mt=f==9;b[mt]=(np.array([.62,.62,.64])*np.clip(r,.3,1.7)[...,None])[mt];metal[mt]=1;rough[mt]=.32
        rough[f==5]=.42;rough[f==6]=.46;rough[f==8]=.6;rough[(f==2)|(f==3)|(f==4)|(f==7)]=.93
    z=np.sqrt(np.clip(1-(n**2).sum(2),.05,1));N=np.dstack([n[...,0]*.5+.5,n[...,1]*.5+.5,z*.5+.5]);return b.astype(np.float32),N.astype(np.float32),rough,metal
def main():
    import bpy
    sys.path.insert(0,HERE);os.chdir(HERE)
    import pv
    out,src,kind,view,items=sys.argv[1:6];frame=sys.argv[6] if len(sys.argv)>6 else 'full';res=int(sys.argv[7]) if len(sys.argv)>7 else 1024
    fat=float(os.environ.get('EXV_FAT',0));grey=int(os.environ.get('EXV_GREY',0));OUT,LAY,T=load(src);HD=pickle.load(open(HERE+'/out/head.pkl','rb'))
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=int(os.environ.get('EXV_S',20));S.cycles.use_denoising=True;S.render.threads_mode='FIXED';S.render.threads=2
    S.cycles.max_bounces=3;S.cycles.diffuse_bounces=2;S.view_settings.view_transform='Standard'
    L=items.split(',');n=len(L);sp=1.0 if kind!='a' or any(k in items for k in('cot','lsk')) else .85
    an={'f':0,'b':np.pi,'q':.65,'l':np.pi/2,'r':-.65,'k':np.pi-.65}[view]
    MT={}
    def img(name,a,col=False):
        h,w=a.shape[:2];i=bpy.data.images.new(name,w,h,alpha=False,float_buffer=False);i.colorspace_settings.name='Non-Color' if not col else 'sRGB'   # 8비트로 넣어 메모리를 아낀다
        if a.ndim==2:a=np.dstack([a,a,a])
        if col:a=np.clip(a,0,1);a=np.where(a<=.0031308,a*12.92,1.055*a**(1/2.4)-.055)
        p=np.ones((h,w,4),np.float32);p[...,:3]=a[::-1];i.pixels.foreach_set(p.ravel());del p;return i
    def mat(l,part,col,acc,g):
        k=(l,part,tuple(col),tuple(acc),g if part==0 else '')
        if k in MT:return MT[k]
        c,m=tex(T,(11 if g=='m' else 12) if part==0 else l,res);b,N,ro,me=shade(c,m,part,col,acc,grey=grey)
        mt=bpy.data.materials.new(str(k));mt.use_nodes=True;nt=mt.node_tree;bs=nt.nodes['Principled BSDF']
        ib=nt.nodes.new('ShaderNodeTexImage');ib.image=img('b%s'%len(MT),b,True)
        if part:
            i2=nt.nodes.new('ShaderNodeTexImage');i2.image=img('n%s'%len(MT),N);nm=nt.nodes.new('ShaderNodeNormalMap');nm.inputs[0].default_value=1.0;nt.links.new(i2.outputs[0],nm.inputs['Color']);nt.links.new(nm.outputs[0],bs.inputs['Normal'])
            i3=nt.nodes.new('ShaderNodeTexImage');i3.image=img('r%s'%len(MT),ro);nt.links.new(i3.outputs[0],bs.inputs['Roughness'])
            if me.any():i4=nt.nodes.new('ShaderNodeTexImage');i4.image=img('m%s'%len(MT),me);nt.links.new(i4.outputs[0],bs.inputs['Metallic'])
        else:bs.inputs['Roughness'].default_value=.5
        # 안쪽 면은 게임처럼 어둡게
        bf=nt.nodes.new('ShaderNodeNewGeometry');mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1
        nt.links.new(ib.outputs[0],mx.inputs[6]);dk=nt.nodes.new('ShaderNodeMix');dk.data_type='RGBA';dk.inputs[6].default_value=(1,1,1,1);dk.inputs[7].default_value=(.42,.42,.42,1);nt.links.new(bf.outputs['Backfacing'],dk.inputs[0]);nt.links.new(dk.outputs[2],mx.inputs[7]);nt.links.new(mx.outputs[2],bs.inputs['Base Color'])
        MT[k]=mt;return mt
    flat={}
    def fm(name,c,ro=.6):
        if name not in flat:m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs[0].default_value=(*c,1);b.inputs['Roughness'].default_value=ro;flat[name]=m
        return flat[name]
    def add(nm,V,N,F,uv,mats,fi,x):
        me=bpy.data.meshes.new(nm);co=np.stack([V[:,0],-V[:,2],V[:,1]],1);me.from_pydata(co.tolist(),[],F.tolist())
        if uv is not None:
            u=me.uv_layers.new(name='u');u.data.foreach_set('uv',uv[F].reshape(-1,2).astype(np.float32).ravel())
        for m in mats:me.materials.append(m)
        me.polygons.foreach_set('material_index',np.asarray(fi,np.int32));me.polygons.foreach_set('use_smooth',np.ones(len(F),bool))
        if N is not None:
            nn=np.stack([N[:,0],-N[:,2],N[:,1]],1);nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9);me.normals_split_custom_set_from_vertices(nn.tolist())
        me.update();b=bpy.data.objects.new(nm,me);S.collection.objects.link(b);b.location=(x,0,0);b.rotation_euler=(0,0,an);return b
    for i,it in enumerate(L):
        ps=it.split(':');names=ps[0].split('+');cs=[int(c) for c in ps[1:]]+[0,8,6,1][len(ps)-1:];x=(i-(n-1)/2)*sp;g=names[0][-1]
        colT,colB,colS,colA=PAL[cs[0]],PAL[cs[1]],PAL[cs[2]],PAL[cs[3]];M=pv.pose(kind,g)
        for nn in names:
            o=OUT[nn];V=o['V']+o['D']*fat;Mv=np.einsum('vb,bij->vij',o['W'],M);P=np.einsum('vij,vj->vi',Mv[:,:3,:3],V)+Mv[:,:3,3];Nn=np.einsum('vij,vj->vi',Mv[:,:3,:3],o['N'])
            F=o['F'] if not os.environ.get('EXV_LOD') else o['F'+os.environ['EXV_LOD']]
            pf=o['p'][F[:,0]];lf=o['l'][F[:,0]];ks=sorted(set(zip(pf.tolist(),lf.tolist())));mats=[mat(l,p,{0:colT,1:colT,2:colB,3:colS,4:colT,5:colS}[p],colA,g) for p,l in ks];fi=[ks.index(k) for k in zip(pf.tolist(),lf.tolist())]
            add(nn,P,Nn,F,o['uv'],mats,fi,x)
        h=HD[g];Mv=np.einsum('vb,bij->vij',h['W'],M);P=np.einsum('vij,vj->vi',Mv[:,:3,:3],h['V']+h.get('FD',0)*fat)+Mv[:,:3,3];Nn=np.einsum('vij,vj->vi',Mv[:,:3,:3],h['N']);k=h['p'][h['F'][:,0]];F=h['F'][np.isin(k,[0,1,2])];k=k[np.isin(k,[0,1,2])]
        add('hd',P,Nn,F,None,[fm('sk',SKIN*.95,.55),fm('ey',(.05,.04,.04),.3)],[1 if q==2 else 0 for q in k],x)
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.50,.56,.66,1);w.node_tree.nodes['Background'].inputs[1].default_value=.85
    l=bpy.data.lights.new('a','SUN');l.energy=3.2;l.angle=.06;o=bpy.data.objects.new('a',l);o.rotation_euler=(.85,0,-.75);S.collection.objects.link(o)
    # 바닥: 발밑 그림자를 본다
    gm=bpy.data.meshes.new('g');gm.from_pydata([(-9,-9,-.03),(9,-9,-.03),(9,9,-.03),(-9,9,-.03)],[],[(0,1,2,3)]);gm.materials.append(fm('gr',(.33,.34,.36),.9));S.collection.objects.link(bpy.data.objects.new('g',gm))
    W=int(os.environ.get('EXV_W',250));c=bpy.data.cameras.new('c');c.type='ORTHO'
    fr={'full':(sp*n,.90,2.0),'up':(sp*n,1.27,.78),'lo':(sp*n,.42,.95),'mid':(sp*n,1.0,.80),'ft':(sp*n,.16,.42)}[frame];c.ortho_scale=max(fr[0],.2);S.render.resolution_x=int(W*n);S.render.resolution_y=int(W*n*fr[2]/fr[0])
    o=bpy.data.objects.new('c',c);o.location=(0,-9,fr[1]+9*np.tan(.10));o.rotation_euler=(np.pi/2-.10,0,0);S.collection.objects.link(o);S.camera=o
    S.render.filepath=out;S.render.image_settings.file_format='PNG' if out.endswith('.png') else 'JPEG';bpy.ops.render.render(write_still=True)
if __name__=='__main__':main()
