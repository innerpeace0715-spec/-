# 몸·머리·머리카락 모형을 게임용 묶음으로: out/hum.json (gzip+base64), 그림은 f/site/assets/hum/*.webp
from hd import *
import bk,ctypes,gzip,base64,json,meshoptimizer as mo
from multiprocessing import Pool
OUT,LAY=pickle.load(open('out/body.pkl','rb'));HD=pickle.load(open('out/head.pkl','rb'));JM={'m':joints(PM)/10,'f':joints(PF)/10}
I=lambda n:ID[n]
armw=lambda W:W[:,[I(a+s) for a in('arm','for','atw','ftw','han','ixa','ixb','fga','fgb','tha','thb') for s in 'LR']].sum(1)
def legacy(V,W,g,bottom=0,skirt=0):
    """옷 무늬 셰이더가 보는 옛 기준 자세 좌표"""
    q=JM[g];L=V.copy();aw=armw(W);x,y,z=V.T
    if not bottom:
        yk=[.40,.84,.90,1.08,1.30,1.405,1.50,1.57];yo=[.50,.90,.945,1.075,1.29,1.385,1.445,1.50];L[:,1]=np.interp(y,yk,yo);tor=aw<.35
        yy=np.linspace(.4,1.58,40);hw=np.array([np.percentile(np.abs(x[tor&(np.abs(y-t)<.03)]),98) if (tor&(np.abs(y-t)<.03)).sum()>4 else np.nan for t in yy]);k=~np.isnan(hw);hw=np.interp(y,yy[k],hw[k]) if k.any() else np.full(len(y),.16);L[:,0]=x*.158/np.maximum(hw,.10);L[:,0]=np.where(y>1.44,np.clip(x*1.05,-.165,.165),L[:,0]);L[:,2]=z-.008
        for s,k_ in(('L',1),('R',-1)):
            m=(aw>=.35)&(x*k_>0);S,E,H=q[I('arm'+s)],q[I('for'+s)],q[I('han'+s)];u=E-S;v=H-E;lu,lv=np.linalg.norm(u),np.linalg.norm(v);u/=lu;v/=lv
            d=V-S;t=d@u/lu;t2=(V-E)@v/lv;lo=t>1.0;lo=lo|(t2>.05)&(t>.8)
            yv=np.where(lo,1.13-np.clip(t2,0,2)*(1.13-.850),1.385-np.clip(t,-.3,1)*.255)
            c=np.where(lo[:,None],E+np.outer(np.clip(t2,0,9)*lv,v),S+np.outer(np.clip(t,-1,1)*lu,u));r=V-c;ax=np.where(lo[:,None],v,u);fw=np.array([0,.3,1.])-ax*(ax@np.array([0,.3,1.]))[:,None];fw/=np.linalg.norm(fw,axis=1,keepdims=True);sd=np.cross(ax,fw)*(-k_ if 1 else 1)
            L[m,1]=yv[m];L[m,0]=(k_*(.235+np.abs((r*sd).sum(1))*.3))[m];L[m,2]=(r*fw).sum(1)[m]
    else:
        yk=[0,.07,.50,.88,.99,1.05];yo=[0,.082,.50,.865,.915,.955];L[:,1]=np.interp(y,yk,yo);th,sh,fo=q[I('thiL')],q[I('shiL')],q[I('fooL')]
        cx=np.interp(y,[fo[1],sh[1],th[1]],[fo[0],sh[0],th[0]]);cz=np.interp(y,[fo[1],sh[1],th[1]],[fo[2],sh[2],th[2]]);ax=np.abs(x);rl=(ax-cx)*.85+.095;hi=np.clip((y-.86)/.07,0,1);L[:,0]=np.sign(x)*(rl*(1-hi)+np.minimum(ax*.92,.165)*hi) if not skirt else x*.8;L[:,2]=z-cz*(1-hi)-.01*hi
    return L,aw
def ao(job):
    """세워 둔 자세에서 가려진 정도를 굽는다 (Cycles)"""
    names,tg=job;import bpy
    from pv import skinv
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=48;S.render.threads_mode='FIXED';S.render.threads=1;w=bpy.data.worlds.new('w');S.world=w;w.light_settings.distance=.35;ob=None
    for n,o,g in names:
        V=skinv(o,'a',g);me=bpy.data.meshes.new(n);me.from_pydata([(v[0],-v[2],v[1]) for v in V],[],o['F'].tolist());me.polygons.foreach_set('use_smooth',np.ones(len(o['F']),bool));b=bpy.data.objects.new(n,me);S.collection.objects.link(b);m=bpy.data.materials.new('m');me.materials.append(m)
        if n==tg:ob=b
    a=ob.data.color_attributes.new('ao','FLOAT_COLOR','POINT');ob.data.color_attributes.active_color=a;bpy.context.view_layer.objects.active=ob;ob.select_set(True);S.render.bake.target='VERTEX_COLORS';S.render.bake.margin=0;bpy.ops.object.bake(type='AO');c=np.zeros(len(ob.data.vertices)*4,np.float32);a.data.foreach_get('color',c);return tg,c.reshape(-1,4)[:,0]
from meshoptimizer._loader import lib as _L
_f=_L.meshopt_simplifyWithAttributes;_z=ctypes.c_size_t;_p=ctypes.c_void_p;_f.argtypes=[_p,_p,_z,_p,_z,_z,_p,_z,_p,_z,_p,_z,ctypes.c_float,ctypes.c_uint,_p];_f.restype=_z
def simp(V,N,uv,F,ratio,err,lock=None):
    d=np.zeros(F.size,np.uint32);f=np.ascontiguousarray(F,np.uint32).ravel();v=np.ascontiguousarray(V,np.float32);at=np.ascontiguousarray(np.concatenate([N,uv],1),np.float32);w=np.array([.35,.35,.35,.6,.6],np.float32);k=None if lock is None else np.ascontiguousarray(lock,np.uint8)
    n=_f(d.ctypes.data,f.ctypes.data,f.size,v.ctypes.data,len(v),12,at.ctypes.data,20,w.ctypes.data,5,k.ctypes.data if k is not None else None,int(F.size*ratio)//3*3,err,0,None);return d[:n].reshape(-1,3)
def compact(o,F):
    F=F.astype(np.uint32);d=np.zeros_like(F.ravel());mo.optimize_vertex_cache(d,F.ravel(),vertex_count=len(o['V']));u=np.unique(d);first=np.full(len(o['V']),-1);k=0;seen={}
    _,i=np.unique(d,return_index=True);od=d[np.sort(i)];first[od]=np.arange(len(od));return {k:(v[od] if isinstance(v,np.ndarray) and len(v)==len(o['V']) and k!='F' else v) for k,v in o.items()}|{'F':first[d].reshape(-1,3),'od':od}
def vc(F,n):d=np.zeros(F.size,np.uint32);mo.optimize_vertex_cache(d,F.astype(np.uint32).ravel(),vertex_count=n);return d
def zz(a,comp):
    """성분별로 앞 값과의 차이를 저장해 잘 눌리게 한다"""
    a=a.reshape(-1,comp).astype(np.int64);d=np.diff(a,axis=0,prepend=0).T.ravel();z=np.where(d>=0,d*2,-d*2-1);return z
def zz8(a,comp):
    """한 바이트용: 차이를 256으로 감아서 담는다. 풀 때도 더한 값을 int8 로 감는다"""
    a=a.reshape(-1,comp).astype(np.int64);d=np.diff(a,axis=0,prepend=0).T.ravel();d=(d+128)%256-128;return np.where(d>=0,d*2,-d*2-1)
def u8pl(z,n):b=z.astype('<u8' if n>4 else '<u4').view(np.uint8).reshape(len(z),-1)[:,:n];return b.T.tobytes()
def main():
    items={};jobs=[]
    for k,o in OUT.items():
        n,g=k.split('_');o['g']=g;isb=n in('jen','slk','sho','ski','lsk','leg')
        o['L'],o['aw']=legacy(o['V'],o['W'],g,isb,n in('ski','lsk'));
        # 손은 촘촘하므로 먼저 줄인다
        hand=(o['p']==0)&(armw(o['W'])>.9);fh=hand[o['F']].all(1);other=o['F'][~fh]
        if fh.any():o['F']=np.concatenate([other,simp(o['V'],o['N'],o['uv'],o['F'][fh],.42,.02)])
        items[k]=compact(o,o['F'])
    for g in 'mf':
        h=HD[g];o=dict(V=h['V'],N=h['N'],uv=h['uv'],W=h['W'],D=h['FD'],p=h['p']+10,l=np.zeros(len(h['V']),np.uint8),F=h['F'],g=g,DV=np.stack([d[0] for d in h['D']],1),DN=np.stack([d[1] for d in h['D']],1));t=h['p'][h['F'][:,0]]==4;o['F']=np.concatenate([h['F'][~t],simp(h['V'],h['N'],h['uv'],h['F'][t],.12,.2)]);o['L']=o['V'].copy();o['aw']=np.zeros(len(o['V']));items['hd_'+g]=compact(o,o['F'])
    # 머리카락
    LH=[x['id'] for x in CAT['hair']];HR={'m':['short02','short03','culturalibre_hair_02','culturalibre_hair_05','short01','short04','mid','buzz','mir','bunoff'],'f':['long01','toigo_inverted_bob_with_bangs','toigo_curled_under_bob_with_bangs','toigo_curled_under_bob','ponytail01','braid01','culturalibre_hair_01','short03','afro01','toigo_inverted_bob']}
    SRC={'mid':'short02','buzz':'short01','mir':'culturalibre_hair_05','bunoff':'rehmanpolanski_hair_bun_brown'};tex=[];hm={}
    for g in 'mf':
        for i,n in enumerate(HR[g]):
            s=SRC.get(n,n);it=item('hair',s);q=prox(it['file'],HD[g]['P']);a,c=tri(q['F'],q['U']);V=q['V']/10
            if s not in tex:tex.append(s)
            ce=np.array([0,1.665,.03])
            if n=='mir':V=V*[-1,1,1];a=a[:,::-1];c=c[:,::-1]
            if n=='buzz':d=V-ce;V=ce+d*(1-.052*np.clip((V[:,1:2]-1.63)/.05,0,1))
            if n=='bunoff':k=~((V[a][:,:,2].min(1)<-.088)|(V[a][:,:,1].max(1)>1.79));a=a[k];c=c[k]
            if n=='mid':  # 앞머리를 가운데서 갈라 옆으로 넘긴다
                fr=np.clip((V[:,2]-.075)/.05,0,1)*np.clip((1.745-V[:,1])/.05,0,1);sg=np.where(V[:,0]>=0,1,-1);w=np.exp(-(V[:,0]/.050)**2);V=V.copy();V[:,0]+=sg*fr*(.034*w+.006);V[:,1]+=fr*(.030*w-.012*(1-w));V[:,2]+=fr*.006
            if n=='long01':m=V[:,1]<1.50;V[m,1]=1.50-(1.50-V[m,1])*.52
            k=np.stack([a.ravel(),c.ravel()],1);u_,ix=np.unique(k,axis=0,return_inverse=True);F=ix.reshape(-1,3);N=vn(V,a)[u_[:,0]];V=V[u_[:,0]];uv=q['uv'][u_[:,1]].copy();uv[:,1]=1-uv[:,1];r=(V-ce)/np.linalg.norm(V-ce,axis=1,keepdims=True)
            N=np.where((N*r).sum(1,keepdims=True)<-.2,-N,N);N=N*.6+r*.5;N/=np.linalg.norm(N,axis=1,keepdims=True);W2=np.zeros((len(V),NB+1));lo=np.clip((1.585-V[:,1])/.14,0,1)*np.clip((.10-V[:,2])/.05,0,1)
            if n in('ponytail01','braid01'):lo=np.maximum(lo,np.clip((-.075-V[:,2])/.05,0,1))
            W2[:,NB]=lo*.9;W2[:,I('head')]=1-lo*.9;o=dict(V=V,N=N,uv=np.clip(uv,0,1),W=W2,D=np.zeros_like(V),p=np.full(len(V),20,np.uint8),l=np.full(len(V),tex.index(s),np.uint8),F=F,g=g,L=V.copy(),aw=np.zeros(len(V)))
            items[f'h{g}{i}_{g}']=compact(o,F)
    print('머리카락 그림',tex)
    with Pool(4) as po:
        J=[]
        for k,o in items.items():
            n,g=k.split('_');b=[(k,dict(V=o['V'],F=o['F'],W=o['W'][:,:NB] if o['W'].shape[1]==NB else np.concatenate([o['W'][:,:5],o['W'][:,5:6]+o['W'][:,NB:],o['W'][:,6:NB]],1)),g)];ex=[]
            if n in('jen','slk','sho','ski','lsk','leg'):ex=['tee']
            elif n[0]=='h' and n!='hod':ex=['tee'] if n=='hd' else ['hd']
            else:ex=['jen','hd'] if n!='drs' else ['leg','hd']
            for e in ex:e+='_'+g;b.append((e,dict(V=items[e]['V'],F=items[e]['F'],W=items[e]['W']),g))
            J.append((b,k))
        for k,a in po.imap_unordered(ao,J):
            o=items[k];a=np.clip(a,0,1);
            if k[:2]=='hd':a[o['p']==14]*=.8;a=np.where(o['p']==12,np.maximum(a,.55),a)
            if o['p'][0]==20:a=np.clip(a*.8+.25,.35,1)
            o['ao']=a
    pickle.dump((items,tex,LAY),open('out/items.pkl','wb'));print(sum(len(o['V']) for o in items.values()),sum(len(o['F']) for o in items.values()))
def pack():
    items,tex,LAY=pickle.load(open('out/items.pkl','rb'));B=[];meta={};off=0;rep=[]
    def put(b):
        nonlocal off
        B.append(b);r=[off,len(b)];off+=len(b);return r
    for k,o in items.items():
        n=len(o['V']);V=o['V'];N=o['N'];isH=o['p'][0]==20;isF=k[:2]=='hd'
        lock=None;L1=simp(V,N,o['uv'],o['F'],.30 if not isH else .45,.03 if not isF else .02);L2=simp(V,N,o['uv'],o['F'][~np.isin(o['p'][o['F'][:,0]],[13,14])] if isF else o['F'],.10 if not isH else .22,.09)
        W=o['W'];ix=np.argsort(-W,axis=1)[:,:4];w=np.take_along_axis(W,ix,1);w/=w.sum(1,keepdims=True);w8=np.round(w*255).astype(int);w8[:,0]+=255-w8.sum(1);ix=np.where(w8>0,ix,0)
        m=dict(n=n,b=[]);uv=np.round(np.clip(o['uv'],0,1)*65535)
        m['b'].append(put(u8pl(zz(np.round(V*10000),3),2)));m['b'].append(put(u8pl(zz8(np.round(np.clip(N,-1,1)*127),3),1)));m['b'].append(put(u8pl(zz(uv,2),3)))
        m['b'].append(put(ix.T.astype(np.uint8).tobytes()));m['b'].append(put(w8.T.astype(np.uint8).tobytes()));m['b'].append(put(u8pl(zz(np.round(o['L']*10000),3),2)));m['b'].append(put(u8pl(zz(np.round(np.clip(o['D']/.0006,-127,127)),3),2)))
        m['b'].append(put(np.stack([o['p'],o['l'],np.round(o['ao']*255),np.round(np.clip(o['aw'],0,1)*255)]).astype(np.uint8).tobytes()))
        m['i']=[]
        for F in(o['F'],L1,L2):d=vc(F,n);m['i'].append([len(d),*put(u8pl(zz(d,1),3))])
        rep.append((k,n,len(o['F']),len(L1),len(L2)))
        if isF:
            m['m']=[]
            for t in range(o['DV'].shape[1]):
                dv,dn=o['DV'][:,t],o['DN'][:,t];s=max(np.abs(dv).max()/127,1e-6);m['m'].append([float(s),*put(u8pl(zz(np.round(dv/s),3),2)),*put(u8pl(zz(np.round(np.clip(dn,-1,1)*127),3),2))])
            m['eye']=[[float(x) for x in e] for e in HD[k[-1]]['eye']]
        meta[k]=m
    J={g:[[round(float(x),5) for x in p] for p in JM[g]] for g in 'mf'}
    raw=b''.join(B);js=json.dumps(dict(bones=[b[0] for b in sk.B]+['hair'],par=PAR+[I('head')],J=J,items=meta,lay=LAY,hair=tex)).encode();blob=len(js).to_bytes(4,'little')+js+raw;z=gzip.compress(blob,9);D='/home/user/-/f/site/assets/hum/';os.makedirs(D,exist_ok=True);json.dump({'z':base64.b64encode(z).decode()},open(D+'hum.json','w'));print('raw',len(blob),'gz',len(z))
    for r in rep:print(*r)
if __name__=='__main__':
    if len(sys.argv)<2 or sys.argv[1]!='pack':main()
    pack()
