"""주인공 머리 만들기: 인물 파일 하나(hum/hero/이름.py)로 전용 얼굴·머리카락·그림을 굽는다.

[쓰는 법]
  python3 hero.py doyun                 굽고 내보낸다 (약 100초, 기억장치 3.4GB)
  python3 herop.py doyun 나올폴더        낮·밤 표정 8가지, 얼굴 높이 1000px, 눈, 3단계를 찍는다 (약 40초). --cycles 는 광선 추적 한 장을 더, --bald 는 머리카락 없이
  필요한 것: ext/ara3d-data-1.4.0, hum/out/items.pkl(견줄 때만), bpy, playwright, node(첫 실행 때 three 를 hum/out/hero/js 에 받는다), gcc
  파일 구실: herog 모양·조각, herot 그림, heroh 머리카락, hero 조립·내보내기, herop 찍기, herov 실시간 화면, hero/view.html 셰이더 본보기

[인물 파일] C=dict(...)  안 적은 값은 기본값(괄호 안 파일의 이름)을 쓴다
  name, sex 'm'|'f', age     age 는 표정 주름 깊이에 쓴다
  tone, haircol              살색·머리색(선형 RGB). 그림은 살색에 대한 비율이라 게임에서 바꿔도 된다
  shape={목표이름:세기}       얼굴 모양. 이름은 mh.TM['targets'] 의 'nose/nose-width3' 꼴이고 음수면 반대쪽(-decr/-in/-down)으로 간다.
                             왼쪽·오른쪽만 바꾸려면 'cheek/l-cheek-volume', 'eyes/r-eye-height2' 처럼 쓴다. 없는 이름은 바로 멈춘다
  warps=[dict(c,r,k,s,t)]    목표로 안 되는 곳을 타원 안에서 늘리거나 민다. c 가운데(m), r 반지름, k 꽉 찬 안쪽 비율, s 배율, t 옮김. 가운데가 x=0 이 아니면 좌우 함께(m=0 이면 한쪽만)
  sculpt={}   (herog.SCD)    mm 단위 조각. [왼쪽,오른쪽] 두 값을 주면 좌우가 달라진다
      fold 'inner' 속쌍꺼풀 | 'double' 쌍꺼풀 | 'mono' 홑꺼풀, fold_h 접힘 높이, fold_d 깊이, hood 덮임, lidfat 눈꺼풀 살, bag 애교살·눈 밑 살, trough 눈물 고랑
      naso 팔자, naso_len 길이, mario 입가 주름, philt 인중, menton 턱 밑 골, cleft 턱 가운데 골, browbone 눈썹뼈, temple 관자놀이(음수 꺼짐), cheekbone 광대, cheek 볼(음수 꺼짐), masseter 씹는 근육, jaw 턱선
      alar 콧방울 골, nosetip, nosebr, adam 목젖, scm 목 힘줄, 나이용: jowl 볼 처짐, sag 눈꺼풀 처짐, crow 눈가, foreh 이마, frown 미간, lidline, neckline 목 가로 주름 (어르신은 .5~1.2)
  tex={}      (herot.TXD)    pore 모공, line 잔금, red 붉은 기, under 눈 밑, mottle 얼룩, beard 수염 자국, beard_dots 수염 뿌리, vein 실핏줄, freck 주근깨, spots 검버섯, fine 잔주름, oil 번들거림
      moles=[(기준점,바깥 mm,위 mm,'L'|'R',반지름 mm,진하기,0)]   기준점: eye in out ala mc tip sub cup upl sto lol lob men chin mnt nas gla fore (흉터도 같은 자리 재기로 herot 에 더한다)
      lip 입술 색 비율, lip_line 입술 주름, wr_f 이마 wr_g 미간 wr_e 눈가 wr_n 팔자 wr_c 턱 (표정 주름 세기), 화장: blush=(r,g,b,세기) shadow=(r,g,b,세기) liner lipcol
  brow={}     (herog.BRD)    h 눈에서 높이 mm, arch 솟음, peak 솟는 자리, tail 꼬리 처짐, w 굵기, x0 x1 안·바깥 끝, len 털 길이, n 장수, dx=[왼,오] 위아래 어긋남
  lash={}     (hero.LSD)     n 장수, len 길이, curl 말림, low 아랫눈썹 비율
  eye={}      (herot.EYD_)   iris 바깥 iris2 안쪽 홍채색, ring 테두리, vein 핏줄, white 흰자, age 노인 테
  hairline={} (herog.HLD)    front 눈에서 이마 선 mm, peak 가운데 내려옴, recess 이마 옆 파임, temple 관자놀이, burn 구레나룻 끝 높이(m), nape 뒷목 선 높이(m), soft 흐려지는 폭, cap 두피 색 세기
  hair={}     (heroh.HRD)    style 'crop' 앞머리 내린 짧은 머리 | 'fall' 갈라져 늘어지는 단발 | 'back' 뒤로 넘긴 머리 (뒤의 둘은 밑그림 수준이라 인물에 맞춰 다듬어야 한다) | 직접 쓴 함수(K,H,C)
      n 장수, seg 마디, width 폭 mm, vol 부피 mm, lift 뿌리 세움, smooth 굽이 다듬기, clump 뭉침, wave 구불거림 mm·wavel 간격(파마는 wave 3.5, wavel 34, seg 11, n 760 이 무난했다. 삼각형 약 18000. 한 굽이에 마디가 5개쯤 있어야 하고 모자라면 지그재그로 꺾인다), sweep 앞머리 쏠림, part 가르마 mm, len 길이표(함수 설명 참고), short 짧은 옆머리 장수, baby 이마 솜털, fly 잔머리
      직접 쓰는 함수는 dict(K, LEN=자리→mm, DIR=(자리,법선)→방향, 그리고 고를 것: STEP 길 도중의 힘, VOL, WID, DEN 밀도, SHORT 짧은 곳 0..1, SWAY 흔들림) 을 돌려준다
  소품(안경·귀걸이·모자)은 이 파일이 굽지 않는다. 아래 부위 번호를 피해 따로 묶는다

[내보내는 것] f/site/assets/hum/
  hero_이름.json   {z: gzip+base64}. 앞 4바이트 머리말 길이, JSON, 바이트. 항목 hd_m(머리), hr_m(머리카락). 푸는 본보기는 아래 readhead()
     b = [자리, 법선, uv, 뼈 4, 무게 4, L 자리, 살집 D, (부위, 겹, ao, aw)]   hum.json 과 같은 순서·같은 뼈 38개. 다른 점 셋:
       자리는 3바이트, 자리 = 정수*qs + qo (qs 2e-5). 0.1mm 로는 눈꺼풀이 거칠다. L 은 예전처럼 1e-4
       m 표정 = [배율, 자리차 시작, 길이, 법선차 시작, 길이] 9개. 자리차는 3바이트, 법선차는 2바이트
       wz = 정점마다 4바이트 (이마, 미간, 눈가·팔자, 턱). hr 의 aw 는 띠마다 다른 난수, 뼈 38번(hair)은 흔들림 무게
     i = 3단계 [수, 시작, 길이]. 머리+머리카락 합계 약 37000 / 14000 / 5000
     표정 0 눈 감기 1 입 벌림 2 웃음 3 찡그림 4 눈썹 올림 5 눈썹 내림 6 입 오므림 7 화냄 = 일반 머리와 같은 순서.
     8 = 반쯤 감은 눈 보정. 세기 4*w0*(1-w0) 로 꼭 더한다. 빼면 눈을 감는 도중에 눈알이 눈꺼풀을 뚫는다
     eye = 눈알 가운데 [왼, 오]. 시선은 이 점 둘레로 12번 전부와 15번 가운데 uv.x<GZU(.6635) 인 각막만 돌린다. 15번의 나머지는 눈물 띠라 돌리면 흰자에 줄이 생긴다.
         좌우 25°, 위 10°, 아래 15° 까지 찍어 봤다. 눈꺼풀은 시선을 따라가지 않는다. 본보기 gazed()
  hero_이름_c.webp 2048x4096  위 색 = sqrt(살색에 대한 비율)/1.6, 아래 A = 살은 머리색 물들임, 털 칸은 투명도, 눈 칸은 홍채
  hero_이름_n.webp 2048x4096  회색. 위 법선 x, 아래 y. 색 그림에 넣으면 색이 뭉개져서 나눴다
  hero_이름_w.webp 1024x2048  표정 주름 법선. 섞는 세기 = m 의 주름 칸 * Σ wz[j]*표정*WZD[표정][j]
  hero_이름_m.webp 2048x2048  네 칸: 거칠기 | 얇기 / 가려짐 | 주름 세기
  hero_hair.webp   2048x6144  모두 함께 쓰는 가닥 그림. 명암, 결 방향, 투명도를 세로로 쌓은 회색

[부위 번호] 10 얼굴 | 11 목 아래(그림은 몸 살갗 c11·c12 를 쓴다) | 12 흰자·홍채 | 13 속눈썹·눈썹(B>.5 이면 눈썹=머리색) | 14 이·혀 | 15 각막·눈물 띠(그림 없이 반사만 더한다) | 16 눈꺼풀 그늘(어둡게 곱하는 투명 껍질) | 20 머리카락
  그리는 순서: 10·11·12·14 → 16 → 15 → 13·20. 13·20 은 양면, 투명도 자르기는 멀어질수록 부드럽게(view.html 끝부분). 그림자에는 13·15·16 을 넣지 않는다

[주의할 것]
  - 두개골과 목 테두리는 모든 인물이 같다. shape 로 바꾼 값은 얼굴 앞쪽에만 먹는다. 그래야 기존 머리카락 hm0~9 와 옷이 맞는다. skull 값을 올리면 어긋난다
  - 이마 선을 낮게 잡으면 기존 머리카락을 씌웠을 때 이마에 깎은 자국이 드러난다. 도윤 값(front 70, burn 1.634, nape 1.560)에서 hm0~9 를 씌워 봤다. hm4·5·6·9 는 이마에 깎은 띠가 조금 보인다
  - 눈은 herog.BASEW 가 이미 넓혔다. eye-scale 을 크게 올리지 않는다. 눈꺼풀 점은 눈알에 저절로 붙는다
  - 입술이 벌어지면 warps 를 입 가운데 높이(1.570)에 맞췄는지 본다
  - 색에 그늘을 그려 넣지 않는다. 그늘은 가려짐 칸과 조명이 만든다
  - 법선은 three.js 가 화면 기울기로 만드는 틀과 같은 식으로 구웠다. 다른 접선을 쓰면 틀어진다
  - uv 배치는 모든 인물이 같다. 얼굴끼리 그림을 섞을 수 있다. hum/out/hero/uv.npz 를 지우면 다시 푸는 데 몇 분 걸린다
  - 태블릿은 그림을 절반 크기로 풀어 쓰고 2단계 모형부터 쓰는 것이 좋다. 그림 한 벌이 제 크기로는 그래픽 기억장치 약 60MB, 절반이면 15MB 다 (압축 안 한 셈)
  - 굽기는 기억장치를 많이 쓴다. 한 번에 하나만 돌린다
"""
from herot import *
import importlib.util,hashlib
OUT_='/home/user/-/f/site/assets/hum/'
from pk import simp,compact,vc,zz,zz8,u8pl
import gzip,base64,json,time
def load(n):
    s=importlib.util.spec_from_file_location('hero_'+n,HERE+'hero/'+n+'.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m.C
_c=lambda c:[v/TXN for v in CELL[c]]
def cell(c,u):x0,y0,x1,y1=_c(c);return np.stack([x0+u[:,0]*(x1-x0),y0+u[:,1]*(y1-y0)],1)
# 털 칸 배치 (card 칸 안의 비율): 속눈썹 4, 눈썹 6, 눈 그늘 1
LT=[(i*.10,.0,i*.10+.095,.46) for i in range(4)];BT=[(.41+i*.095,.0,.41+i*.095+.09,.46) for i in range(6)];ST=(.0,.50,.40,.98)
def tile(t,u):return np.stack([t[0]+u[:,0]*(t[2]-t[0]),t[1]+u[:,1]*(t[3]-t[1])],1)
class Bind:
    """살갗 위 뿌리에 붙은 조각을 표정에 따라 옮긴다"""
    def __init__(s,H):s.H=H;F=H.F;s.nb=np.zeros(len(H.V),int);s.nb[F[:,0]]=F[:,1];s.nb[F[:,2]]=F[:,3];s.nb[F[:,1]]=F[:,2];s.nb[F[:,3]]=F[:,0];s.kd=KD(H.V)
    def fr(s,V,N,j):a=V[s.nb[j]]-V[j];n=N[j];a=nrm(a-n*(a*n).sum(-1,keepdims=True));return np.stack([a,n,np.cross(a,n)],-2)
    def root(s,p):return s.kd.query(p)[1]
    def move(s,X,j,V,N,V1,N1):A=s.fr(V,N,j);B=s.fr(V1,N1,j);L=np.einsum('nij,nj->ni',A,X-V[j]);return V1[j]+np.einsum('nij,ni->nj',B,L)
def strips(P,Wd,n,uvt):
    """가운데 줄 P[m,n,3], 폭 방향 Wd[m,n,3](길이 포함) → 띠 모형"""
    m=len(P);V=np.stack([P-Wd/2,P+Wd/2],2).reshape(-1,3);i=np.arange(m)[:,None]*n*2+np.arange(n-1)*2;F=np.stack([np.stack([i,i+1,i+3],-1),np.stack([i,i+3,i+2],-1)],2).reshape(-1,3)
    v=np.linspace(1,0,n);uv=np.stack([np.stack([np.zeros(n),v],1),np.stack([np.ones(n),v],1)],1).reshape(-1,2);return V,F,np.concatenate([tile(t,uv) for t in uvt])
LSD=dict(n=60,len=6.6,curl=42.,droop=-12.,low=.55,nlow=26,w=1.5,den=1.)
def lashes(H,C,rng):
    L=LSD|C.get('lash',{});V=H.V;R=[]
    for k in 'LR':
        e=H.G.eye[k];sg=1 if k=='L' else -1
        for up in(1,0):
            c=EDG[k][0 if up else 1];from scipy.interpolate import CubicSpline as CS
            r3=V[CI[RING[k][3][c]]];r2=V[CI[RING[k][2][c]]];r=r3*.72+r2*.28;s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(r,axis=0),axis=1))];s/=s[-1];cs=CS(s,r);n=int(L['n'] if up else L['nlow']);t=np.linspace(.07 if up else .16,.985 if up else .95,n)+rng.normal(0,.006,n);p=cs(t);tn=nrm(cs(t,1));tn*=np.sign(tn[:,:1])*sg if 0 else 1
            out=nrm((p-e)*[1,.0 if up else .0,1]);out=nrm(out+np.array([sg,0,0])*((t-.42)*.95)[:,None]);ln=(L['len'] if up else L['len']*L['low'])/1000*(.52+.48*sm(0,.45,t))*(1-.22*sm(.88,1,t))*rng.uniform(.82,1.08,n)
            m=4 if up else 3;a0=np.radians(L['droop'] if up else -28.)+rng.normal(0,.07,n);a1=np.radians(L['curl'] if up else -52.)+rng.normal(0,.10,n);P=[p];
            for q in range(1,m):a=a0+(a1-a0)*((q-.5)/(m-1));P.append(P[-1]+(out*np.cos(a)[:,None]+np.array([0,1,0])*np.sin(a)[:,None])*(ln/(m-1))[:,None])
            P=np.stack(P,1);lean=rng.normal(0,.10,n);P=P+tn[:,None]*(np.linspace(0,1,m)[None,:]**1.3*(lean*ln)[:,None])[...,None];w=(L['w'] if up else L['w']*.8)/1000*rng.uniform(.8,1.15,n);Wd=tn[:,None]*w[:,None,None]*np.linspace(.75,1.15,m)[None,:,None];v,f,u=strips(P,Wd,m,[LT[i] for i in rng.integers(0,4,n)]);root=np.repeat(p,m*2,0);R.append((v,f,u,root,np.tile(nrm((v-e))[:1],(len(v),1)) if 0 else nrm(v-e)))
    return R
def brows(H,C,rng):
    B=BRD|C.get('brow',{});n=int(B.get('n',170));R=[]
    for k in 'LR':
        c,w=browline(H,C,k);sg=1 if k=='L' else -1;t=np.sort(np.clip(rng.beta(1.05,1.15,n*3),0,1));o=rng.uniform(-1,1,n*3);keep=rng.random(n*3)<(1-.35*np.abs(o))*(sm(-.03,.10,t)*.75+.25);t,o=t[keep][:],o[keep][:];q=rng.permutation(len(t))[:n];t,o=t[q],o[q];n_=len(t);i=(t*(len(c)-1)).astype(int);T=nrm(np.gradient(c,axis=0))[i];p=c[i]+np.stack([np.zeros(n_),o*w[i]/1000*.92,np.zeros(n_)],1);p=np.array([H.sc.pt_xy(a,b) for a,b in p[:,:2]]);j=H.sc.kd.query(p[:,:2])[1];N=H.Ns[H.sc.fi[j]]
        ang=np.radians(np.interp(t,[0,.10,.25,.5,.8,1.],[78,62,38,24,12,6]))-np.radians(26)*o*sm(.05,.4,t)+rng.normal(0,.11,n_);U=nrm(np.cross(N,T)*np.array([1.])*(sg));U=U*np.sign(U[:,1:2]);d=nrm(T*np.cos(ang)[:,None]+U*np.sin(ang)[:,None]);ln=B['len']/1000*np.interp(t,[0,.12,.5,1],[.72,1,1,.78])*rng.uniform(.62,1.2,n_);m=3;P=[p+N*.00015]
        dd=d+N*.34
        for q in range(1,m):dd=nrm(dd-N*.22+T*.10-U*.06*np.sign(o)[:,None]);P.append(P[-1]+dd*(ln/(m-1))[:,None])
        P=np.stack(P,1);W_=np.cross(d,N)*(B.get('cw',2.0)/1000*rng.uniform(.8,1.2,n_))[:,None];v,f,u=strips(P,W_[:,None]*np.array([.85,1.,.9])[None,:,None],m,[BT[a] for a in rng.integers(0,6,n_)]);R.append((v,f,u,np.repeat(p,m*2,0),np.repeat(N,m*2,0)))
    return R
def shells(H,V):
    """눈 그늘 껍질(16)과 눈물 띠(15). V 는 그 표정의 촘촘한 꼭짓점"""
    R=[]
    from scipy.interpolate import CubicSpline as CS
    for k in 'LR':
        e=H.G.eye[k];n=13
        def cv(r,c,m):q=V[CI[RING[k][r][c]]];s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];return CS(s/s[-1],q)(np.linspace(0,1,m))
        u,l=EDG[k];U,L=cv(2,u,n),cv(2,l,n);m=7;w=np.linspace(0,1,m);P=U[:,None]*(1-w)[None,:,None]+L[:,None]*w[None,:,None]-e;d=np.linalg.norm(P,axis=2,keepdims=True);th=np.arccos(np.clip(P[...,2:]/d,-1,1));P=P/d*(cornea(th)+.00022);N=nrm(P);P=P+e;uv=np.stack(np.broadcast_arrays(np.linspace(0,1,n)[:,None],w[None]),-1);i=np.arange(n-1)[:,None]*m+np.arange(m-1);F=np.stack([np.stack([i,i+1,i+m+1],-1),np.stack([i,i+m+1,i+m],-1)],2).reshape(-1,3);F=F if k=='L' else F[:,::-1]
        nm=np.cross(P.reshape(-1,3)[F[:,1]]-P.reshape(-1,3)[F[:,0]],P.reshape(-1,3)[F[:,2]]-P.reshape(-1,3)[F[:,0]]).sum(0);F=F if nm[2]>0 else F[:,::-1];R.append((16,P.reshape(-1,3),F,tile(ST,uv.reshape(-1,2)),N.reshape(-1,3)))
        n=17;A=cv(2,l,n)*.62+cv(3,l,n)*.38;B=cv(2,l,n);q=B-e;B=e+nrm(q)*(EYR+.0001)+np.array([0,.00055,0]);C_=(A+B)/2+nrm(q)*.00016;P=np.stack([A,C_,B],1);i=np.arange(n-1)[:,None]*3+np.arange(2);F=np.stack([np.stack([i,i+1,i+4],-1),np.stack([i,i+4,i+3],-1)],2).reshape(-1,3);P=P.reshape(-1,3);nm=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]).sum(0);F=F if nm[2]>0 else F[:,::-1];nn=nrm(q);N=np.stack([nrm(nn+[0,.9,0]),nrm(nn+[0,.55,0]),nrm(nn+[0,.1,0])],1).reshape(-1,3);R.append((15,P,F,np.tile([[.5,.985]],(len(P),1)),N))
    return R
def mouthp(Pm):
    R=[]
    for f,part in((CAT['teeth'][0]['file'],14),(CAT['tongue']['file'] if isinstance(CAT['tongue'],dict) else CAT['tongue'][0]['file'],14)):q=prox(f,Pm*10);R.append((q,part))
    return R
def wz_(H,X):
    z=lambda p,r,k='LR':zone(H,X,p,r,k);y=X[:,1];ey=H.G.eye['L'][1];f=sm(ey+.013,ey+.022,y)*(X[:,2]>.05);g=z(('gla',0,-2),(11,17),'L');c=z(('chin',0,0),(20,15),'L')*sm(1.562,1.555,y);s=np.clip(z(('out',9,-2),(17,14))+z(('eye',2,-9),(22,8))+z(('ala',7,-3),(9,20)),0,1);return np.clip(np.stack([f*(1-g*.8),g,s*(1-g),c],1),0,1)
def headmesh(H,C,nt=(15800,5200,1900),log=print):
    """가벼운 모형: 살(10,11) 3단계 + 눈·속눈썹·눈썹·이. 표정 차이까지"""
    rng=np.random.default_rng(5);n2=len(H.S2);V=H.V[:n2];Nh=vnq(H.V,H.F);N=Nh[:n2];Q,UQ=H.F2,H.UF2;key=np.stack([Q.ravel(),UQ.ravel()],1);u_,ix=np.unique(key,axis=0,return_inverse=True);ix=ix.reshape(-1,4);T=np.concatenate([ix[:,[0,1,2]],ix[:,[0,2,3]]]);k=np.tile(H.kind2,2);vi,uv=u_[:,0],H.uv2[u_[:,1]]
    X=V[vi];x,y,z=np.abs(X[:,0]),X[:,1],X[:,2]
    # 자리마다 촘촘함: 눈 > 입·코 > 귀 > 얼굴 > 두피
    e=H.G.eye['L'];im=.55+2.6*gs(np.hypot((x-e[0])/1.35,(y-e[1]))*(z>.09)+(z<=.09)*.1,.0095)+1.5*gs(np.hypot(x/1.5,y-H.G.P[LM['sto']][1])+(z<=.10)*.1,.011)+1.3*gs(np.hypot(x,y-1.606)+(z<=.09)*.1,.014)+.9*gs(np.hypot(y-1.632,z-.035),.022)*(x>.066)+.35*sm(.03,.10,z)*sm(1.70,1.68,y)
    im*=1-.72*sm(.035,-.01,z)*(1-(x>.068)*gs(np.hypot(y-1.632,z-.035),.03));im*=1-.55*sm(1.695,1.72,y);kv=np.zeros(len(X),int);kv[T.ravel()]=np.repeat(k,3);im[kv==2]*=.30
    be=np.sort(np.concatenate([np.stack([Q[:,i],Q[:,(i+1)%4]],1) for i in range(4)]),1);ue,ce=np.unique(be,axis=0,return_counts=True);bv=np.zeros(n2,bool);bv[ue[ce==1].ravel()]=1;neck=bv&(V[:,1]<1.50)
    vc_=H.ev(EX[0],.45);dc=(vc_[:n2]-V)[vi];nc=vnq(vc_,H.F)[:n2][vi];A=np.concatenate([N[vi]*im[:,None]*.05,X*im[:,None]*1.2,dc*im[:,None]*2.4,nc*im[:,None]*.05],1);LOD=[]
    # 목 테두리에서 새로 생긴 점은 굵은 점 사이 직선 위로 옮겨 몸과 틈이 없게 한다
    e_=np.sort(np.concatenate([CF[:,[i,(i+1)%4]] for i in range(4)]),1);e_,c_=np.unique(e_,axis=0,return_counts=True);e_=e_[c_==1];e_=e_[(V[e_][...,1]<1.50).all(1)];ex_=np.nonzero(neck[vi]&(vi>=len(CV)))[0];a_,b_=V[e_[:,0]],V[e_[:,1]];q_=X[ex_][:,None];t_=np.clip(((q_-a_)*(b_-a_)).sum(-1)/((b_-a_)**2).sum(-1),0,1);r_=a_+(b_-a_)*t_[...,None];k_=np.linalg.norm(q_-r_,axis=-1).argmin(1);X=X.copy();X[ex_]=r_[np.arange(len(ex_)),k_]
    from pk import _f
    def red(F,n,lock):
        d=np.zeros(F.size,np.uint32);f=np.ascontiguousarray(F,np.uint32).ravel();v=np.ascontiguousarray(X,np.float32);at=np.ascontiguousarray(np.concatenate([A,uv*.03],1),np.float32);w=np.ones(at.shape[1],np.float32);lk=np.ascontiguousarray(lock,np.uint8);c=_f(d.ctypes.data,f.ctypes.data,f.size,v.ctypes.data,len(v),12,at.ctypes.data,at.shape[1]*4,w.ctypes.data,at.shape[1],lk.ctypes.data,int(n*3),10.,0,None);return d[:c].reshape(-1,3).astype(int)
    # 목 테두리는 원래 굵은 점만 남겨 몸과 맞춘다
    F0=T
    for i,n in enumerate(nt):F0=red(F0,n,neck[vi]&(vi<len(CV)));LOD.append(F0);log('살 삼각형',i,len(F0))
    us=np.unique(LOD[0]);mp_=np.full(len(X),-1);mp_[us]=np.arange(len(us));LOD=[mp_[f] for f in LOD];vi=vi[us];Vs=X[us];Ns=N[vi];uvs=uv[us];ps=np.where(np.isin(us,np.unique(T[k==4])),11,10)
    # 표정마다 촘촘한 자리와 법선
    EXv=[]
    for i,d in enumerate(EX):
        v=H.ev(d,.45 if i==0 else 1.);EXv.append((v,vnq(v,H.F)))
    half=(H.V+EXv[0][0])/2;hv=half.copy()
    for kk in 'LR':
        e_=H.G.eye[kk];q=hv-e_;dd=np.linalg.norm(q,axis=1);m=(dd<.020)&(q[:,2]>0)&(np.linalg.norm(EXv[0][0]-H.V,axis=1)>.0003);th=np.arccos(np.clip(q[m,2]/dd[m],-1,1));need=cornea(th)+.0009*sm(0,.0015,np.linalg.norm((H.V-e_)[m],axis=1)-EYR)+.0002;hv[m]=e_+q[m]*np.maximum(1,need/dd[m])[:,None]
    L=[];bd=Bind(H);Wh=np.zeros(NB);Wh[ID['head']]=1
    def add(part,V_,N_,uv_,F_,mv,W_=None,ao=1.,wz=None,lod=(1,1,1)):L.append(dict(p=np.full(len(V_),part) if np.isscalar(part) else part,V=V_,N=N_,uv=uv_,F=[t if isinstance(t,np.ndarray) else F_ if t else F_[:0] for t in lod],mv=mv,W=np.tile(Wh,(len(V_),1)) if W_ is None else W_,ao=np.broadcast_to(ao,(len(V_),)).copy(),wz=np.zeros((len(V_),4)) if wz is None else wz))
    ao,_t=aothick(H);WS=W[CV];S2=topo(2)[0];W2=S2@WS;from bk import BF
    FDc=((BF[C['sex']]-BP[C['sex']])/10)[CV];FD=(S2@FDc)[vi]*(1-np.clip((Vs[:,1:2]-1.50)/.09,0,.55))
    add(ps,Vs,Ns,uvs,LOD[0],[(v[vi]-V[vi],n[vi]-Ns) for v,n in EXv]+[(hv[vi]-half[vi],None)],W2[vi]/W2[vi].sum(1,keepdims=True),ao[:n2][vi],wz_(H,Vs),(1,LOD[1],LOD[2]));L[0]['FD']=FD
    z8=lambda n:[(np.zeros((n,3)),None)]*9
    for kk in 'LR':
        v,t,uu,p=eyes(H.G.eye[kk]);nn=vn(v,t);c=H.G.eye[kk];r=v-c;q_=sm(.68,.97,np.hypot(*(uu-.5).T)/.262)*(p==15);nn=nrm(nn*(1-q_)[:,None]+nrm(r)*q_[:,None])   # 각막 가장자리는 흰자와 매끈하게 잇는다
        for part in(12,15):
            s=np.unique(t[p[t[:,0]]==part]);m=np.full(len(v),-1);m[s]=np.arange(len(s));add(part,v[s],nn[s],cell('eye',.5+(uu[s]-.5)*.94),m[t[p[t[:,0]]==part]],z8(len(s)),None,.9,None,(1,1 if part==12 else 0,simp(v[s],nn[s],uu[s],m[t[p[t[:,0]]==part]],.35,.3) if part==12 else 0))
    for gen,part,frac in((lashes(H,C,rng),13,.5),(brows(H,C,rng),13,.45)):
        for v,f,u,root,n in gen:
            j=bd.root(root);nc=len(f);keep=np.repeat(rng.random(len(np.unique(root,axis=0)))<frac,1);mv=[(bd.move(v,j,H.V,Nh,a,b)-v,None) for a,b in EXv];ht=bd.move(v,j,H.V,Nh,hv,vnq(hv,H.F))-(v+v+mv[0][0])/2;m=len(v);blk=np.arange(m)//(6 if m%6==0 and part else 6);rid=np.cumsum(np.r_[True,(np.diff(root,axis=0)!=0).any(1)])-1;kk_=rng.random(rid.max()+1)<frac;add(part,v,n,cell('card',u),f,mv+[(ht,None)],None,1.,None,(1,f[kk_[rid[f[:,0]]]],0))
    s0=shells(H,H.V);sE=[shells(H,a) for a,b in EXv];sE[0]=[(a,H.G.eye['LLRR'[i]]+(b-H.G.eye['LLRR'[i]])*(.90 if a==16 else .965),c,d,e) for i,(a,b,c,d,e) in enumerate(sE[0])]
    sh=shells(H,hv)
    for i,(part,v,f,u,n) in enumerate(s0):add(part,v,n,cell('card',u),f,[(sE[j][i][1]-v,None) for j in range(8)]+[(sh[i][1]-(v+sE[0][i][1])/2,None)],None,1.,None,(1,0 if part==15 else 1,0))
    M0=mouthp(H.G.P);ME=[[q['V']/10 for q,_ in mouthp(H.G.ex(d))] for d in EX]
    # 이는 하나씩 떼어 앞니만 곱게 남기고, 혀는 아랫니를 따라 내려가게 한다
    from scipy.sparse.csgraph import connected_components as CC
    F0_,_u=tri(M0[0][0]['F'],M0[0][0]['U']);v0=M0[0][0]['V']/10;_n,lb=CC(sp.csr_matrix((np.ones(len(F0_)*2),(np.r_[F0_[:,0],F0_[:,1]],np.r_[F0_[:,1],F0_[:,2]])),(len(v0),)*2),directed=False);big=np.bincount(lb[F0_[:,0]]).argmax();cy=np.array([v0[lb==c].mean(0) for c in range(_n)]);op=np.array([(ME[1][0]-v0)[lb==c][:,1].mean() for c in range(_n)]);lowt=(op<-.004)&(np.arange(_n)!=big)
    # 윗니와 윗잇몸은 머리뼈에 붙어 움직이지 않는다. 웃을 때 보이게 1mm 내린다
    upv=((op>.0005)&(np.arange(_n)!=big))[lb]|((lb==big)&((ME[1][0]-v0)[:,1]>.0005))
    for j in range(8):ME[j][0]=np.where(upv[:,None],v0,ME[j][0])
    tv=M0[1][0]['V']/10
    for j in range(8):
        d_=ME[j][0]-v0;m=lowt[lb];A_=np.stack([v0[m][:,2],np.ones(m.sum())],1);co=np.linalg.lstsq(A_,d_[m][:,1:],rcond=None)[0];w_=sm(.065,.105,tv[:,2])[:,None];g_=np.stack([tv[:,2],np.ones(len(tv))],1)@co;t_=ME[j][1]-tv;t_[:,1:]=t_[:,1:]*(1-w_)+g_*w_*.95;ME[j][1]=tv+t_
    for i,(q,part) in enumerate(M0):
        F_,U_=tri(q['F'],q['U']);uvq=np.stack([q['uv'][:,0],1-q['uv'][:,1]],1);uvq=uvq*[1,.62] if i==0 else uvq*[1,.36]+[0,.64];key=np.stack([F_.ravel(),U_.ravel()],1);u2,ix=np.unique(key,axis=0,return_inverse=True);f=ix.reshape(-1,3);v=q['V']/10;nn=vn(v,F_);a=u2[:,0];dn_=np.where(upv,-.0011,0)[:,None]*[0,1,0] if i==0 else 0;sf=lambda f_,r,e:simp(v[a],nn[a],uvq[u2[:,1]],f_,r,e)
        if i==0:
            lf=lb[a[f[:,0]]];r_=lambda c,k_:(.10,.05)[k_] if c==big else (.62,.30)[k_] if cy[c][2]>.122 else (.28,.14)[k_];f1,f2=[np.concatenate([sf(f[lf==c],r_(c,k_),.5) for c in range(_n)]) for k_ in(0,1)]
        else:f1,f2=sf(f,.5,.3),sf(f,.2,.4)
        add(part,(v+dn_)[a],nn[a],cell('teeth',uvq[u2[:,1]]),f1,[(ME[j][i][a]-v[a],vn(ME[j][i],F_)[a]-nn[a]) for j in range(8)]+[(np.zeros((len(a),3)),None)],None,np.interp(v[a][:,2],[v[:,2].min()+.02,v[:,2].max()],[.08,.95]),None,(1,f2,0))
    # 합치기
    o={};off=np.r_[0,np.cumsum([len(l['V']) for l in L])];n=off[-1]
    for k_ in('V','N','uv','W','p','ao','wz'):o[k_]=np.concatenate([l[k_] for l in L])
    o['D']=np.concatenate([l.get('FD',np.zeros_like(l['V'])) for l in L]);o['DV']=np.stack([np.concatenate([l['mv'][j][0] for l in L]) for j in range(9)],1);o['DN']=np.stack([np.concatenate([l['mv'][j][1] if l['mv'][j][1] is not None else np.zeros_like(l['V']) for l in L]) for j in range(9)],1)
    o['lod']=[np.concatenate([l['F'][t]+off[i] for i,l in enumerate(L)]) for t in range(3)];o['F']=o['lod'][0];o['eye']=[H.G.eye['L'].tolist(),H.G.eye['R'].tolist()];return o

GZU=.6635                   # 15번에서 각막(왼쪽)과 눈물 띠(오른쪽)를 가르는 uv.x
def gazed(o,yaw,pitch):
    """시선 돌리기 본보기. 도, yaw + 왼쪽, pitch + 위. 새 V,N 을 돌려준다"""
    a,b=np.radians(yaw),np.radians(-pitch);M=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])@np.array([[1,0,0],[0,np.cos(b),-np.sin(b)],[0,np.sin(b),np.cos(b)]]);V,N=o['V'].copy(),o['N'].copy();m=(o['p']==12)|((o['p']==15)&(o['uv'][:,0]<GZU))
    for c in np.array(o['eye']):s=m&((o['V'][:,0]>0)==(c[0]>0));V[s]=(V[s]-c)@M.T+c;N[s]=N[s]@M.T
    return V,N
# ----- 내보내기 -----
QS,QO=2e-5,(0.,1.6,0.)      # 자리 = 정수 * QS + QO (눈꺼풀은 0.1mm 로 모자라다)
def packhead(o,ho,path,C,info):
    B=[];off=0;items={}
    def put(b):
        nonlocal off
        B.append(b);r=[off,len(b)];off+=len(b);return r
    def item(k,V,N,uv,W,p,l,ao,aw,D,lods):
        n=len(V);assert n<65536,'꼭짓점이 65535 를 넘었다';ix=np.argsort(-W,axis=1)[:,:4];w=np.take_along_axis(W,ix,1);w=w/w.sum(1,keepdims=True);w8=np.round(w*255).astype(int);w8[:,0]+=255-w8.sum(1);ix=np.where(w8>0,ix,0);q=np.round((V-np.array(QO))/QS);assert np.abs(q).max()<32767
        m=dict(n=n,qs=QS,qo=QO,b=[put(u8pl(zz(q,3),3)),put(u8pl(zz8(np.round(np.clip(N,-1,1)*127),3),1)),put(u8pl(zz(np.round(np.clip(uv,0,1)*65535),2),3)),put(ix.T.astype(np.uint8).tobytes()),put(w8.T.astype(np.uint8).tobytes()),put(u8pl(zz(np.round(V*10000),3),2)),put(u8pl(zz(np.round(np.clip(D/.0006,-127,127)),3),2)),put(np.stack([p,l,np.round(np.clip(ao,0,1)*255),np.round(np.clip(aw,0,1)*255)]).astype(np.uint8).tobytes())],i=[])
        for F in lods:d=vc(F,n);m['i'].append([len(d),*put(u8pl(zz(d,1),3))])
        items[k]=m;return m
    g=C['sex'];n=len(o['V']);m=item('hd_'+g,o['V'],o['N'],o['uv'],o['W'],o['p'],np.zeros(n),o['ao'],np.zeros(n),o['D'],o['lod']);m['m']=[]
    for t in range(9):dv,dn=o['DV'][:,t],o['DN'][:,t];m['m'].append([QS,*put(u8pl(zz(np.round(dv/QS),3),3)),*put(u8pl(zz(np.round(np.clip(dn,-1.,1.)*127),3),2))])
    m['wz']=put(np.round(o['wz']*255).T.astype(np.uint8).tobytes());m['eye']=o['eye']
    if ho is not None:n=len(ho['V']);W=np.zeros((n,NB+1));W[:,ID['head']]=1-ho['sway'];W[:,NB]=ho['sway'];item('hr_'+g,ho['V'],ho['N'],ho['uv'],W,np.full(n,20),np.zeros(n),ho['ao'],ho['rnd'],np.zeros((n,3)),ho['lod'])
    js=json.dumps(dict(v=1,items=items,wzd=WZD,**info)).encode();blob=len(js).to_bytes(4,'little')+js+b''.join(B);json.dump({'z':base64.b64encode(gzip.compress(blob,9)).decode()},open(path,'w'));return os.path.getsize(path)
# 표정이 주름 자리(이마, 미간, 눈가·팔자, 턱)를 당기는 세기: 정점 세기 = Σ wz[j]*표정*WZD[표정][j]
WZD={0:(0,0,.12,0),2:(0,0,.75,0),3:(.55,.45,0,.7),4:(1,0,0,0),5:(0,1,.1,0),6:(0,0,0,.9),7:(0,.8,.7,0)}
def readhead(path):
    """내보낸 파일을 게임과 같은 순서로 다시 푼다 (확인용)"""
    b=gzip.decompress(base64.b64decode(json.load(open(path))['z']));k=int.from_bytes(b[:4],'little');J=json.loads(b[4:4+k]);r=b[4+k:]
    def un(a,n,c,w,wrap=0):q=np.frombuffer(r[a[0]:a[0]+a[1]],np.uint8).reshape(w,-1).astype(np.int64);z=sum(q[i]<<(8*i) for i in range(w));d=np.where(z&1,-(z+1)//2,z//2).reshape(c,n).cumsum(1);d=((d+128)%256-128) if wrap else d;return d.T
    R={}
    for k,m in J['items'].items():
        n,b_=m['n'],m['b'];o=dict(V=un(b_[0],n,3,3)*m['qs']+np.array(m['qo']),N=un(b_[1],n,3,1,1)/127,uv=un(b_[2],n,2,3)/65535);u=lambda a,c:np.frombuffer(r[a[0]:a[0]+a[1]],np.uint8).reshape(c,n);o['bi'],o['bw']=u(b_[3],4).T,u(b_[4],4).T/255;q=u(b_[7],4);o['p'],o['ao'],o['rnd']=q[0].astype(float),q[2]/255,q[3]/255;o['lod']=[un(i[1:],i[0],1,3)[:,0].reshape(-1,3) for i in m['i']];o['F']=o['lod'][0]
        if 'm' in m:o['DV']=np.stack([un(q[1:3],n,3,3)*q[0] for q in m['m']],1);o['DN']=np.stack([un(q[3:5],n,3,2)/127 for q in m['m']],1);o['wz']=u(m['wz'],4).T/255;o['eye']=m['eye']
        R[k]=o
    return R,J
def imgs(name,Cc,Nn,Wn,Mm,q=(88,90,82,82)):
    from PIL import Image;b=lambda a:(np.clip(a,0,1)*255+.5).astype(np.uint8);g=lambda n,a,q_:Image.fromarray(a).save(OUT_+f'hero_{name}_{n}.webp',quality=q_,method=6)
    a=b(Cc[...,3]);g('c',np.concatenate([b(Cc[...,:3]),np.repeat(a[...,None],3,2)]),q[0]);g('n',np.concatenate([b(Nn[...,0]),b(Nn[...,1])]),q[1]);g('w',np.concatenate([b(Wn[...,0]),b(Wn[...,1])]),q[2]);m=b(Mm);g('m',np.concatenate([np.concatenate([m[...,0],m[...,1]],1),np.concatenate([m[...,2],m[...,3]],1)]),q[3])
def rimgs(name):
    """내보낸 그림을 (색+투명 4, 법선 2, 주름 2, 재질 4) 로 되돌린다"""
    from PIL import Image;f=lambda n,m:np.asarray(Image.open(OUT_+f'hero_{name}_{n}.webp').convert(m)).astype(np.float32)/255;c=f('c','RGB');n=f('n','L');w=f('w','L');m=f('m','L');h=lambda a:np.split(a,2,0);c0,c1=h(c);q=[k for r in h(m) for k in np.split(r,2,1)];return np.concatenate([c0,c1[...,:1]],2),np.stack(h(n),2),np.stack(h(w),2),np.stack(q,2)
def main(name,log=print):
    import heroh;t=time.time();C=load(name);H=Hi(C);o=headmesh(H,C,log=lambda *a:0);log('머리 모형',[len(f) for f in o['lod']],'꼭짓점',len(o['V']),round(time.time()-t));r=bake(H,o,C)[:4];Cc,Nn,Wn,Mm=r;Cc,Nn,Mm=cells(Cc,Nn,Mm,C,LT,BT,ST,noise);log('그림',round(time.time()-t));imgs(name,Cc,Nn,Wn,Mm)
    ho=heroh.grow(H,C,log=lambda *a:0);heroh.save_atlas();sz=packhead(o,ho,OUT_+f'hero_{name}.json',C,dict(name=name,sex=C['sex'],tone=C.get('tone'),haircol=C.get('haircol'),hair='hero_hair'))
    log('머리카락',[len(f) for f in ho['lod']],'합계',[len(a)+len(b) for a,b in zip(o['lod'],ho['lod'])],'묶음 KB',sz//1024,'그림 KB',[os.path.getsize(OUT_+f'hero_{name}_{k}.webp')//1024 for k in 'cnwm'],round(time.time()-t),'초')
if __name__=='__main__':
    for n in sys.argv[1:] or ['doyun']:main(n)
