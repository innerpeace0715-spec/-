# 미리 보기: 사람·소품을 자세를 잡아 Cycles(CPU 2줄)로 그린다
#   python3 exv.py body 출력.png          옷 입은 남녀 서기·걷기·앉기
#   python3 exv.py acc 출력.png 이름,이름 [자세] [각도]   소품 살펴보기
#   python3 exv.py shape 출력.png         체형 차이 한 줄
#   python3 exv.py crowd 출력.png [씨앗] [날씨] [시각]   엑스트라 24명
import bpy
from exc import *
SKIN={'m':(.60,.355,.235),'f':(.68,.42,.29)}
class Sc:
    def __init__(s,w,h,smp=12,bg=(.62,.66,.72),sun=2.8,amb=.8):
        bpy.ops.wm.read_factory_settings(use_empty=True);S=s.S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=smp;S.cycles.use_denoising=True;S.cycles.max_bounces=3;S.cycles.transparent_max_bounces=12
        S.render.threads_mode='FIXED';S.render.threads=2;S.render.resolution_x=w;S.render.resolution_y=h;S.view_settings.view_transform='Standard';s.im={};s.mc={}
        wd=bpy.data.worlds.new('w');S.world=wd;wd.use_nodes=True;b=wd.node_tree.nodes['Background'];b.inputs[0].default_value=(*bg,1);b.inputs[1].default_value=amb
        l=bpy.data.lights.new('a','SUN');l.energy=sun;l.angle=.12;l.color=(1,.96,.9);o=bpy.data.objects.new('a',l);o.rotation_euler=(.9,0,-.7);S.collection.objects.link(o)
    def img(s,name,a=None):
        """a: [h,w,4] 0~1, 첫 줄이 위"""
        if name in s.im:return s.im[name]
        i=bpy.data.images.new(name,a.shape[1],a.shape[0],alpha=True,float_buffer=True);i.colorspace_settings.name='Non-Color';i.pixels.foreach_set(np.ascontiguousarray(a[::-1],np.float32).ravel());i.pack();s.im[name]=i;return i
    def flat(s,col,rough=.75,metal=0.,alpha=1.,emit=0.):
        k=('f',tuple(np.round(col,3)),rough,metal,alpha,emit)
        if k in s.mc:return s.mc[k]
        m=bpy.data.materials.new('f');m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Alpha'].default_value=alpha
        if emit:b.inputs['Emission Color'].default_value=(*col,1);b.inputs['Emission Strength'].default_value=emit
        s.mc[k]=m;return m
    def tex(s,name,a,rough=.5,alpha=False,sss=0.):
        k=('t',name,rough,alpha)
        if k in s.mc:return s.mc[k]
        m=bpy.data.materials.new('t');m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough;x=t.nodes.new('ShaderNodeTexImage');x.image=s.img(name,a);t.links.new(x.outputs[0],b.inputs['Base Color'])
        if alpha:t.links.new(x.outputs[1],b.inputs['Alpha'])
        if sss:b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Radius'].default_value=(1,.35,.2);b.inputs['Subsurface Scale'].default_value=.008
        s.mc[k]=m;return m
    def atl(s,A,cols,cls):
        """소품 그림 재질. A: 그림[h,w,4](R 명암, G·B 결, A 부위). cols: (바탕, 강조). cls: 재질 번호 30~37"""
        k=('a',str([np.round(c,3).tolist() for c in cols]),cls)
        if k in s.mc:return s.mc[k]
        m=bpy.data.materials.new('a');m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];N=t.nodes.new;x=N('ShaderNodeTexImage');x.image=s.img('atlas',A);sp=N('ShaderNodeSeparateColor');t.links.new(x.outputs[0],sp.inputs[0])
        def M(op,a,b_=None,c=None):
            n=N('ShaderNodeMath');n.operation=op
            for i,v in enumerate((a,b_,c)):
                if v is None:continue
                if isinstance(v,(int,float)):n.inputs[i].default_value=v
                else:t.links.new(v,n.inputs[i])
            return n.outputs[0]
        def mix(f,a,b_):
            n=N('ShaderNodeMix');n.data_type='RGBA'
            for i,v in((0,f),(6,a),(7,b_)):
                if isinstance(v,(int,float)):n.inputs[i].default_value=v
                elif isinstance(v,tuple):n.inputs[i].default_value=(*v,1)
                else:t.links.new(v,n.inputs[i])
            return n.outputs[2]
        sh=M('POWER',M('MULTIPLY',sp.outputs[0],1.6),2.0);al=x.outputs[1]
        band=lambda c:M('SUBTRACT',1.,M('MINIMUM',M('MULTIPLY',M('ABSOLUTE',M('SUBTRACT',al,c/255.)),8.),1.))
        dk=len(cols)>2 and cols[2]>.5;base={30:cols[0],31:cols[1],32:tuple(cols[1]),33:(.035,.035,.04),34:(.86,.86,.84),35:tuple(np.asarray(cols[0])*.25+.01) if dk else (.85,.9,.95),36:(.80,.82,.84),37:(.02,.02,.025)}[cls];rough={30:.8,31:.8,32:.3,33:.45,34:.5,35:.05,36:.4,37:.12}[cls]
        c=base
        if cls in(30,31):
            c=mix(band(0),base,(.03,.03,.035));c=mix(band(85),c,cols[1] if cls==30 else cols[0]);c=mix(band(170),c,(.88,.88,.86));c=mix(band(128),c,(.78,.80,.82))
        cm=N('ShaderNodeMix');cm.data_type='RGBA';cm.blend_type='MULTIPLY';cm.inputs[0].default_value=1
        if isinstance(c,tuple):cm.inputs[6].default_value=(*c,1)
        else:t.links.new(c,cm.inputs[6])
        t.links.new(sh,cm.inputs[7]);t.links.new(cm.outputs[2],b.inputs['Base Color']);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=1. if cls==32 else 0.
        cc=N('ShaderNodeCombineColor');t.links.new(sp.outputs[1],cc.inputs[0]);t.links.new(sp.outputs[2],cc.inputs[1]);cc.inputs[2].default_value=1.;nm=N('ShaderNodeNormalMap');nm.inputs[0].default_value=1.;t.links.new(cc.outputs[0],nm.inputs[1]);t.links.new(nm.outputs[0],b.inputs['Normal'])
        if cls==35:  # 알: 비치고, A 자리에 희미한 반사
            b.inputs['Alpha'].default_value=cols[2] if len(cols)>2 else .25;b.inputs['Roughness'].default_value=.03;b.inputs['Coat Weight'].default_value=1.
            e=mix(al,(0,0,0),(.9,.95,1.));t.links.new(e,b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=.35
        if cls==37:b.inputs['Emission Color'].default_value=(.35,.5,.8,1);t.links.new(M('MULTIPLY',al,.9),b.inputs['Emission Strength'])
        if cls==36:b.inputs['Emission Color'].default_value=(.8,.82,.84,1);b.inputs['Emission Strength'].default_value=.25
        s.mc[k]=m;return m
    def mesh(s,V,F,mats,mi=None,uv=None,smooth=True):
        """V: 모형 좌표(m). 블렌더 좌표로 바꿔 넣는다"""
        V=np.asarray(V,np.float32);F=np.asarray(F,np.int32);me=bpy.data.meshes.new('m');me.vertices.add(len(V));me.vertices.foreach_set('co',np.stack([V[:,0],-V[:,2],V[:,1]],1).ravel())
        me.loops.add(F.size);me.loops.foreach_set('vertex_index',F.ravel());me.polygons.add(len(F));me.polygons.foreach_set('loop_start',np.arange(0,F.size,3,dtype=np.int32));me.polygons.foreach_set('loop_total',np.full(len(F),3,np.int32))
        if uv is not None:l=me.uv_layers.new();l.data.foreach_set('uv',np.asarray(uv,np.float32)[F.ravel()].ravel())
        for m in mats:me.materials.append(m)
        if mi is not None:me.polygons.foreach_set('material_index',np.asarray(mi,np.int32))
        me.polygons.foreach_set('use_smooth',np.full(len(F),smooth,bool));me.update(calc_edges=True);me.validate();o=bpy.data.objects.new('o',me);s.S.collection.objects.link(o);return o
    def ground(s,y=0.,col=(.42,.43,.45),sz=40):
        me=bpy.data.meshes.new('g');me.from_pydata([(-sz,-sz,y),(sz,-sz,y),(sz,sz,y),(-sz,sz,y)],[],[(0,1,2,3)]);me.materials.append(s.flat(col,.9));o=bpy.data.objects.new('g',me);s.S.collection.objects.link(o)
    def cam(s,loc,tgt,lens=50,ortho=None):
        """loc·tgt: 모형 좌표"""
        from mathutils import Vector
        c=bpy.data.cameras.new('c');c.lens=lens;c.clip_start=.05
        if ortho:c.type='ORTHO';c.ortho_scale=ortho
        b=lambda p:Vector((p[0],-p[2],p[1]));o=bpy.data.objects.new('c',c);o.location=b(loc);o.rotation_euler=(b(tgt)-b(loc)).to_track_quat('-Z','Y').to_euler();s.S.collection.objects.link(o);s.S.camera=o
    def go(s,path):s.S.render.filepath=path;bpy.ops.render.render(write_still=True)
# ---------- 사람 한 명 ----------
CL={1:(.30,.38,.50),2:(.16,.18,.24),3:(.75,.75,.73),4:(.86,.86,.84),5:(.82,.82,.80)}
_F={}
def facetex(i,g):
    """얼굴 그림 i(0~11)를 살빛을 곱한 색으로 (hum/pf.py 와 같은 식)"""
    if 'A' not in _F:
        import hd;_F['A']=np.load('out/tx/face.npy',mmap_mode='r');_F['r']=(hd.CE,hd.CT,hd.CL)
    k=(i,g)
    if k not in _F:
        T=np.asarray(_F['A'][i]).astype(np.float32)/255;sc=np.array(SKIN[g]);im=np.concatenate([np.clip((T[...,:3]*1.6)**2*sc,0,1),T[...,3:]],2)
        for r,v in zip(_F['r'],(None,None,.01)):
            x0,y0,x1,y1=r;im[y0:y1,x0:x1,:3]=T[y0:y1,x0:x1,:3]**2 if v is None else v
        _F[k]=im
    return _F[k]
def hairtex(n,col):
    import hd
    from PIL import Image
    k=('h',n)
    if k not in _F:
        mt=hd.item('hair',n)['material'];t=np.array(Image.open(hd.TX+mt.get('dye',mt['diffuse'])).convert('RGBA').resize((512,512))).astype(np.float32)/255;t[...,:3]=hd.lin(t[...,:3]);_F[k]=t
    t=_F[k].copy();t[...,:3]*=np.array(col)*1.6;return t
def squash(V,clip):
    """모자 속으로 머리카락을 눌러 넣는다: clip=(가운데, 반지름 3, 챙 높이 y0, 앞으로 기운 정도)"""
    c,r,y0,tl=clip;d=(V-c)/r;L=np.linalg.norm(d,axis=1);up=V[:,1]-(y0+tl*(V[:,2]-c[2]));k=np.clip(up/.012,0,1);s=np.where(L>1,1/np.maximum(L,1e-6),1.);return c+(V-c)*(1-k+k*s)[:,None]
_S={}
def shaped(g,sh=None,fat=0.):
    """체형 세기 → (조각 이름→꼭짓점 차이 함수, 관절 자리)"""
    if 'S' not in _S:_S['S']=pickle.load(open(EX+'shape.pkl','rb'))
    Z=_S['S'];sh=sh or {};J=JX[g]+sum((w*Z['S'][k]['J'][g] for k,w in sh.items()),np.zeros((NB,3)))
    def dv(n,o):
        d=np.zeros_like(o['V'])
        if fat:d=d+fat*(Z['fat'][n] if n in Z['fat'] else o['D'])
        for k,w in sh.items():
            if n in Z['S'][k]['d']:d=d+w*Z['S'][k]['d'][n]
        return d
    return dv,J
def person(sc,g,M,top='tee',bot='jen',cols=None,face=0,hair=None,hcol=(.10,.065,.045),at=(0,0,0),yaw=0.,dv=None,hat=None,skin=None,k=1.,body=True):
    """옷 입은 사람 한 명. cols: {부위:색}. dv: 조각 차이 함수. hat: 쓴 모자 이름(머리카락을 눌러 넣는다). k: 키 배율"""
    O=body_();H,tex=heads();cols={**CL,**(cols or {})};Y=Ro.from_euler('y',yaw);at=np.asarray(at,float);pl=lambda P:Y.apply(P*k)+at;sk_=skin or SKIN[g]
    hem=None
    if body:ot=O[top+'_'+g];aw=ot['W'][:,[ID[a_+x] for a_ in('arm','for','atw','ftw','han') for x in 'LR']].sum(1);kk=(ot['p']==1)&(aw<.2);hem=float(ot['V'][kk,1].min()) if kk.any() else None
    for n in((top,bot) if body else ()):
        n=n+'_'+g;o=O[n];V=o['V'] if dv is None else o['V']+dv(n,o)
        if n[:3]==bot and hem is not None and TUCK:   # 미리보기에서만: 윗옷 밑단 위쪽의 아래옷 허리를 살짝 안으로 넣는다(없으면 몇몇 짝에서 허리띠가 윗옷을 뚫고 보인다)
            V=V-o['N']*(TUCK*np.clip((o['V'][:,1]-hem-.010)/.02,0,1)*(o['p']==2))[:,None]
        ks=sorted(set(o['p'].tolist()));ms=[sc.flat(sk_ if p==0 else cols.get((n[:3],p),cols[p]),.55 if p==0 else .8) for p in ks];sc.mesh(pl(skin_(V,o['W'],M)),o['F'],ms,[ks.index(p) for p in o['p'][o['F'][:,0]]])
    for n in ['hd_'+g]+([] if hair is None else [hair]):
        o=H[n];V=o['V']
        if n[:2]!='hd' and hat and hat in acc()['hair']:V=V+acc()['hair'][hat][n]
        if dv is not None:V=V+dv(n,o)
        uv=o['uv'].copy();uv[:,1]=1-uv[:,1];P=pl(skin_(V,o['W'],M))
        if n[:2]=='hd':
            im=facetex(face,g);nm=f'f{face}{g}';ms=[sc.tex(nm,im,.45,False,.15),sc.flat(sk_,.5),sc.tex(nm+'e',im,.08),sc.tex(nm+'l',im,.6,True),sc.tex(nm+'t',im,.3)];sc.mesh(P,o['F'],ms,o['p'][o['F'][:,0]]-10,uv)
        else:
            tn=tex[int(o['l'][0])];sc.mesh(P,o['F'],[sc.tex(f'h{tn}{hcol}',hairtex(tn,hcol),.42,True)],None,uv)
body_=body
TUCK=.014
def acc():
    if 'acc' not in _S:_S['acc']=pickle.load(open(EX+'acc.pkl','rb'))
    return _S['acc']
def atlas():
    import ext
    if 'A' not in _S:_S['A']=ext.load()
    return _S['A']
def hangM(g,M,s,yaw=0.,J=None):
    """손에 매달린 것의 행렬: 손바닥 자리로만 옮기고 방향은 몸 방향"""
    q=JX[g] if J is None else J;pc=palm(q,s);i=ID['han'+s];pw=M[i,:3,:3]@pc+M[i,:3,3];R=Ro.from_euler('y',yaw).as_matrix();X=M.copy();X[i,:3,:3]=R;X[i,:3,3]=pw-R@pc;return X
skin_=skin
def wear(sc,g,nm,M,cols,at=(0,0,0),yaw=0.,lod=0,dv=None,bulk=0.,side=None,J=None,k=1.,byaw=0.,top=None):
    """소품 한 개를 그린다. side: 손에 든 것의 손(기본 손과 다르면 거울상). byaw: 몸이 향한 쪽(매달린 것용)"""
    import exa
    D=acc();r=D['rules'][nm];o=D['items'][nm+'_'+g];sd=r.get('hand')
    if side and sd and side!=sd:o=exa.mirror(o);sd=side
    f0,nf=o['lod'][lod]
    if nf==0:return
    F=o['F'][f0:f0+nf];V=o['V'].astype(float)
    if top in o.get('Bt',{}):V=V+o['Bt'][top].astype(float)   # 그 윗옷에 맞춘 차이가 있으면 그것을 쓴다
    elif bulk and 'B' in o:V=V+o['B']*bulk
    if dv is not None:V=V+dv(nm+'_'+g,o)
    Mx=hangM(g,M,sd,byaw,J) if r['mode']=='hang' else M;P=skin_(V,o['W'].astype(float),Mx);P=Ro.from_euler('y',yaw).apply(P*k)+np.asarray(at,float);ks=sorted(set(o['p'][F.ravel()].tolist()));c=list(cols)+([r['alpha']] if 'alpha' in r else [])
    ms=[sc.atl(atlas(),c,p) for p in ks];sc.mesh(P,F,ms,[ks.index(p) for p in o['p'][F[:,0]]],o['uv'])
def v_hats(out,g='m',names='cap,bean,buck,hhat,hph',yaw='.6',px='186'):
    """모자·헤드폰을 머리카락 열 가지 모두에 씌워 본다 (열=머리카락 0~9, 행=소품)"""
    names=names.split(',');HR=[('hm%d_m' if g=='m' else 'hf%d_f')%i for i in range(10)];px=int(px);sc=Sc(10*px,int(len(names)*px*1.12),10);M,T,_=pose(g,'a')
    C=[((.07,.10,.20),(.62,.62,.64)),((.45,.44,.40),(.03,.03,.035)),((.50,.12,.10),(.62,.62,.64)),((.85,.78,.10),(.03,.03,.035)),((.86,.86,.84),(.62,.62,.64))]
    for j,nm in enumerate(names):
        for i,h in enumerate(HR):
            at=(i*.31,-j*.345,-j*1.5);y=float(yaw)*(1 if i%2==0 else -2.2);person(sc,g,M,at=at,yaw=y,hair=h,face=(i%5 if g=='m' else 6+i%5),hat=nm if nm in acc()['hair'] else None,body=False);wear(sc,g,nm,M,C[j%len(C)],at=at,yaw=y)
    w=10*.31;hgt=len(names)*.345;sc.cam((w/2-.155,1.66-(len(names)-1)*.1725,6),(w/2-.155,1.66-(len(names)-1)*.1725,0),ortho=w);sc.go(out)
def hands_for(items):
    """손에 든 소품에 맞는 팔 자리와 손가락 굽힘"""
    D=acc()['rules'];hands={};grip={};head=None
    for nm,cs,hd in items:
        r=D[nm]
        if r['slot']!='hand':continue
        s=hd or r['hand'];m=np.array([1. if s=='L' else -1.,1,1]);grip[s]=r['grip']
        if 'arm' in r:
            a=r['arm'];hands[s]=(np.array(a['wrist'])*m,np.array(a.get('pole',(.5,-.6,-.6)))*m,np.array(a['fd'])*m,np.array(a['nb'])*m)
            if 'head' in a:head=(a['head'][0]*m[0],a['head'][1])
    return hands,grip,head
def outfit(sc,g,sp,kind='a',ph=0.,at=(0,0,0),yaw=0.,lod=0,k=1.):
    """한 사람: sp=dict(top,bot,cols{1,2,3},hair,hcol,face,acc[(이름,(바탕,강조),손)],sh 체형,fat)"""
    import exb
    A=[a for a in sp.get('acc',[]) if not(kind=='s' and 'seat' in acc()['rules'][a[0]].get('hide',[]))];hands,grip,head=hands_for(A);dv=J=None
    if sp.get('sh') or sp.get('fat'):dv,J=shaped(g,sp.get('sh') or {},sp.get('fat',0.))
    M,T,_=pose(g,kind,ph,hands=hands,grip=grip,head=head,J=J);hat=next((a[0] for a in A if a[0] in acc()['hair']),None)
    person(sc,g,M,sp['top'],sp['bot'],sp.get('cols'),sp.get('face',0 if g=='m' else 6),sp.get('hair'),sp.get('hcol',(.10,.065,.045)),at,yaw,dv=dv,hat=hat,k=k,skin=sp.get('skin'))
    for nm,cs,hd in A:wear(sc,g,nm,M,cs,at,yaw,lod,dv=dv,bulk=acc()['bulk'].get(sp['top'],{}).get(nm,0.),side=hd,J=J,k=k,top=None if sp.get('nobt') else sp['top'])
K_=(.03,.03,.035);W_=(.86,.86,.84);SV=(.62,.62,.64);GD=(.70,.60,.35)
def fits(g):
    """맞춤 시험용 차림 일곱"""
    f=g=='f';h=(lambda i:('hf%d_f' if f else 'hm%d_m')%i)
    return [dict(top='lng',bot='jen',cols={1:(.55,.50,.42),2:(.10,.14,.24)},hair=h(0),acc=[('scf',((.50,.12,.10),SV),None),('bpk',((.10,.13,.22),(.45,.10,.08)),None),('cup',((.45,.30,.18),SV),'L'),('tote',((.62,.58,.48),(.20,.20,.22)),'R'),('gla',(K_,SV),None)]),
     dict(top='ssh',bot='slk',cols={1:(.62,.68,.78),2:(.08,.08,.10)},hair=h(1),acc=[('lany',((.07,.10,.20),(.20,.30,.60)),None),('xbag',((.20,.13,.08),(.05,.05,.06)),None),('wat',((.03,.03,.035),SV),None),('phone',((.10,.11,.13),K_),'L'),('ebud',(W_,SV),None)]),
     dict(top='tee',bot='jen',cols={1:(.35,.36,.38),2:(.12,.16,.26)},hair=h(3),acc=[('vest',((.78,.86,.06),SV),None),('hhat',((.85,.78,.10),K_),None),('umbc',((.08,.15,.35),(.03,.03,.03)),'L'),('mask',(W_,W_),None)]),
     dict(top='jkt',bot='jen',cols={1:(.10,.11,.13),2:(.07,.08,.10)},hair=h(5),acc=[('dbag',((.10,.11,.13),(.75,.70,.10)),None),('cap',(K_,K_),None),('shop',((.60,.50,.38),(.20,.18,.15)),'R'),('sung',(K_,K_),None)]),
     dict(top='drs' if f else 'sht',bot='leg' if f else 'slk',cols={1:(.20,.28,.36) if f else (.80,.80,.78),2:(.05,.05,.06)},hair=h(4),acc=[('umbo',((.60,.10,.10),K_),'L'),('hbag',((.28,.20,.13),GD),'R'),('neck',(GD,GD),None),('glc',((.20,.12,.07),GD),None)]),
     dict(top='hod',bot='sho' if not f else 'ski',cols={1:(.45,.47,.50),2:(.15,.16,.18)},hair=h(7),acc=[('hph',(W_,SV),None),('bpk',((.45,.44,.40),(.03,.03,.035)),None),('phone',((.75,.70,.60),K_),'R'),('umbc',((.03,.03,.035),(.5,.1,.1)),'L')]),
     dict(top='puf',bot='jen',cols={1:(.06,.06,.07),2:(.10,.12,.18)},hair=h(9),acc=[('scf',((.45,.44,.40),SV),None),('bean',((.20,.25,.20),SV),None),('xbag',(K_,K_),None),('cup',(W_,SV),'R'),('glb',(K_,SV),None),('hbag' if f else 'tote',((.03,.03,.035),GD),'L')])]
def v_up(out,who='m0,m1,m2,m4',yaw='.5',lod='0',ppm='600'):
    """가까이(윗몸)에서 본 소품. who: 성별+차림 번호"""
    r=who.split(',');n=len(r);dx,dy=.80,1.08;ppm=float(ppm);sc=Sc(int(n*dx*ppm),int(dy*ppm),10)
    for i,w in enumerate(r):outfit(sc,w[0],fits(w[0])[int(w[1:])],'a',at=(i*dx,0,0),yaw=float(yaw)*(1 if i%2==0 else -1),lod=int(lod))
    cx=(n-1)*dx/2;cy=1.34;sc.cam((cx,cy,9),(cx,cy,0),ortho=n*dx);sc.go(out)
def v_lod(out,g='m',yaw='.45',cols='0,1,2,3,4,5,6',px='230'):
    """세밀도 세 벌 비교 (행 = 0·1·2, 같은 크기로)"""
    F=fits(g);ci=[int(c) for c in cols.split(',')];px=int(px);dx,dy=.98,2.28;sc=Sc(min(1900,len(ci)*px),int(3*px*dy/dx),8)
    for j in range(3):
        for i,c in enumerate(ci):outfit(sc,g,F[c],'a',at=(i*dx,-j*dy,-j*2.),yaw=float(yaw),lod=j)
    cx=(len(ci)-1)*dx/2;cy=1.06-dy;sc.cam((cx,cy,9),(cx,cy,0),ortho=max(len(ci)*dx,3*dy*sc.S.render.resolution_x/sc.S.render.resolution_y));sc.go(out)
def v_mix(out,yaw='1.45'):
    """체형을 세게 준 몸에 소품이 따라가는지 (옆에서)"""
    L=[('m',dict(top='lng',bot='jen',hair='hm0_m',sh={'eld':1.},acc=[('bpk',((.10,.13,.22),(.45,.10,.08)),None),('scf',((.50,.12,.10),SV),None),('cap',(K_,K_),None),('gla',(K_,SV),None)])),
       ('f',dict(top='jkt',bot='slk',hair='hf1_f',hcol=(.55,.54,.53),sh={'eld':1.,'bel':.5},acc=[('xbag',((.20,.13,.08),K_),None),('buck',((.45,.44,.40),K_),None),('mask',(W_,W_),None),('umbc',((.08,.15,.35),K_),'L')])),
       ('m',dict(top='ssh',bot='slk',hair='hm3_m',sh={'bel':1.},fat=.8,acc=[('lany',((.07,.10,.20),(.20,.30,.60)),None),('xbag',(K_,K_),None),('wat',(K_,SV),None),('phone',(K_,K_),'L')])),
       ('f',dict(top='tee',bot='jen',hair='hf4_f',fat=1.,acc=[('bpk',((.45,.44,.40),K_),None),('neck',(GD,GD),None),('glc',(K_,SV),None),('cup',(W_,SV),'R')])),
       ('m',dict(top='hod',bot='jen',hair='hm5_m',sh={'teen':1.,'slim':1.,'shn':.6},acc=[('bpk',((.07,.10,.20),K_),None),('hph',(K_,SV),None),('tote',((.62,.58,.48),K_),'R')])),
       ('m',dict(top='tee',bot='jen',hair='hm9_m',sh={'mus':1.,'shw':.6,'leg':1.},acc=[('vest',((.95,.38,.03),SV),None),('hhat',(W_,K_),None),('dbag',((.10,.11,.13),(.75,.70,.10)),None)])),
       ('f',dict(top='puf',bot='lsk',hair='hf0_f',sh={'bel':.8,'tor':.8,'leg':-.7},fat=.5,acc=[('scf',((.45,.44,.40),SV),None),('bean',((.50,.12,.10),SV),None),('xbag',((.28,.20,.13),K_),None),('hbag',(K_,GD),'R')]))]
    sc=Sc(len(L)*250,2*560,8)
    for j,y in enumerate((float(yaw),.5)):
        for i,(g,sp) in enumerate(L):outfit(sc,g,sp,'a' if j==0 else 'w',.15,at=(i*.98,-j*2.2,-j*2.),yaw=y)
    cx=(len(L)-1)*.49;sc.cam((cx,-.06,9),(cx,-.06,0),ortho=len(L)*.98);sc.go(out)
def v_crowd(out,weather='clear',hour='14',seed0='1',n='24',cols='12',lod='0',px='158'):
    """조합식으로 뽑은 엑스트라 무리를 앞에서 길거리 거리로 본다"""
    import exb
    n=int(n);nc=int(cols);nr=(n+nc-1)//nc;dx,dy=.82,2.20;px=int(px);sc=Sc(nc*px,int(nr*px*dy/dx),8);lod=int(lod)
    for i in range(n):
        p=exb.recipe(int(seed0)+i,weather=weather,hour=float(hour));r=exb.rnd(p['seed']*7919+3);walk=r()<.7;ph=r();yw=(r()-.5)*.7
        sp=dict(top=p['top'],bot=p['bot'],cols={1:p['cols']['top'],2:p['cols']['bot'],3:p['cols']['shoe']},hair=p['hair'],hcol=p['hcol'],face=p['face'],acc=p['acc'],sh=p['sh'],fat=p['fat'])
        outfit(sc,p['g'],sp,'w' if walk else 'a',ph,at=((i%nc)*dx,-(i//nc)*dy,-(i//nc)*2.),yaw=yw,lod=lod,k=p['k'])
        print(i,p['g'],p['age'],p['h'],p['top'],p['bot'],{a:round(v,2) for a,v in p['sh'].items()},p['fat'],[a[0] for a in p['acc']],p['job'] or '',flush=True)
    cx=(nc-1)*dx/2;cy=1.02-(nr-1)*dy/2;sc.cam((cx,cy,9),(cx,cy,0),ortho=nc*dx);sc.go(out)
def v_acc(out,g='m',yaw='.45',lod='0',cols='0,1,2,3,4,5,6',rows='a,w,s',px='230'):
    """몸 소품 맞춤 시험: 차림(열) × 서기·걷기·앉기(행)"""
    F=fits(g);ci=[int(c) for c in cols.split(',')];rs=rows.split(',');yaw=float(yaw);px=int(px);dx,dy=.98,2.28;sc=Sc(min(1900,len(ci)*px),int(len(rs)*px*dy/dx),8)
    for j,kd in enumerate(rs):
        for i,c in enumerate(ci):outfit(sc,g,F[c],kd,.12 if kd=='w' else 0.,at=(i*dx,-j*dy+(.42 if kd=='s' else 0),-j*2.),yaw=yaw,lod=int(lod))
    cx=(len(ci)-1)*dx/2;cy=1.06-(len(rs)-1)*dy/2;sc.cam((cx,cy,9),(cx,cy,0),ortho=max(len(ci)*dx,len(rs)*dy*sc.S.render.resolution_x/sc.S.render.resolution_y));sc.go(out)
def v_head(out,g='m',names='gla,glb,glc,sung,cap,bean,buck,hhat,mask,ebud,hph',lod='0',yaws='.55,-1.25',px='172',rows='5'):
    """머리 소품을 머리카락 여러 가지와 함께 가까이서"""
    names=names.split(',');lod=int(lod);HR=[None,'hm0_m','hm3_m','hm9_m','hm5_m'] if g=='m' else ['hf0_f','hf1_f','hf4_f','hf7_f','hf3_f'];HR=HR[:int(rows)];px=int(px);yw=[float(y) for y in yaws.split(',')];n=len(names);sc=Sc(min(1900,n*px),int(len(HR)*px*1.14),10)
    M,T,_=pose(g,'a');C=[((.03,.03,.035),(.62,.62,.64)),((.20,.12,.07),(.70,.60,.35)),((.07,.10,.20),(.86,.86,.84)),((.45,.44,.40),(.03,.03,.035)),((.50,.12,.10),(.62,.62,.64))]
    for j,h in enumerate(HR):
        for i,nm in enumerate(names):
            at=(i*.30,-j*.34,-j*1.5);y=yw[(i+j)%len(yw)];hat=nm if nm in acc()['hair'] else None
            person(sc,g,M,at=at,yaw=y,hair=h,face=(j if g=='m' else 6+j),hat=hat,body=False);wear(sc,g,nm,M,C[(i+j)%len(C)] if nm!='mask' else ((.86,.86,.84),(.86,.86,.84)),at=at,yaw=y,lod=lod)
    sc.cam(((n-1)*.15,1.655-(len(HR)-1)*.17,6),((n-1)*.15,1.655-(len(HR)-1)*.17,0),ortho=max(n*.30,len(HR)*.34*sc.S.render.resolution_x/sc.S.render.resolution_y));sc.go(out)
def v_body(out):
    sc=Sc(1500,620,10);sc.ground();x=0
    for g in 'mf':
        for kind,ph in(('a',0),('w',.25),('w',.5),('s',0)):
            M,T,_=pose(g,kind,ph);person(sc,g,M,at=(x,0,0),yaw=.5,hair='hm0_m' if g=='m' else 'hf1_f',face=0 if g=='m' else 6);x+=.85
    sc.cam((x/2-.4,1.0,9),(x/2-.4,.92,0),ortho=x+.2);sc.go(out)
def v_shape(out,yaw='.5',mode='0'):
    """체형 한 줄씩: 기본, 뚱뚱(기존), 새 체형 9가지"""
    yaw=float(yaw);L=[({},0),({},1.)]+[({k:1.},0) for k in('slim','mus','bel','shw','shn','leg')]+[({'leg':-.7},0),({'tor':.8},0),({'teen':1.},0),({'eld':1.},0)]
    sc=Sc(1900,880,10);sc.ground();G=[('m','tee','jen'),('f','sht','ski')] if mode=='0' else [('m','cot','slk'),('f','drs','leg')] if mode=='1' else [('m','puf','sho'),('f','hod','lsk')]
    for r,(g,top,bot) in enumerate(G):
        for i,(sh,fat) in enumerate(L):
            dv,J=shaped(g,sh,fat);M,T,_=pose(g,'a' if mode!='w' else 'w',.25,J=J);person(sc,g,M,top,bot,at=(i*.78,r*2.0,-r*3.),yaw=yaw,hair='hm4_m' if g=='m' else 'hf4_f',face=0 if g=='m' else 6,dv=dv)
    n=len(L);sc.cam(((n-1)*.39,1.9,12),((n-1)*.39,1.9,0),ortho=n*.80);sc.go(out)
if __name__=='__main__':
    globals()['v_'+sys.argv[1]](*sys.argv[2:])
