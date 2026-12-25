# 체형 차이: 기본 몸의 꼭짓점 차이 → 옷·머리·소품 보정 → out/ex/shape.pkl, 그리고 씨앗·나이 → 사람 조합
#   python3 exb.py        굽기
#   python3 exb.py rec    조합 표 찍어 보기
# 쓰는 법: 자리 = V + fat*D(기존 뚱뚱 차이) + Σ 세기[k]*S[k][조각]. 차이는 모두 더할 수 있다(선형).
from exc import *
import cmp
from cmp import macro
SCR='/tmp/claude-0/s/410431808638/scratchpad/ex/bk';os.makedirs(SCR,exist_ok=True)
KK={'m':sk.KM,'f':sk.KF};XF={'m':{},'f':sk.EXF}
# 이름: (설명, 남 값, 여 값, 권장 범위). 값: 큰 틀 값 바꾸기 + 세부 조절
SH={
 'slim':('마른 몸',dict(wgt=.12,mus=.42),dict(wgt=.12,mus=.38,ex={'_cup':.30}),(0,1)),
 'mus':('근육질',dict(mus=1.,wgt=.56,ex={'torso/torso-vshape':.35}),dict(mus=.88,wgt=.47),(0,1)),
 'bel':('배 나옴',dict(wgt=.62,mus=.45,ex={'stomach/stomach-pregnant':.55,'stomach/stomach-tone':-.7,'hip/hip-waist':-.3}),dict(wgt=.58,ex={'_cup':.5,'stomach/stomach-pregnant':.40,'stomach/stomach-tone':-.7}),(0,1)),
 'shw':('넓은 어깨',dict(ex={'torso/torso-scale-horiz':.75,'torso/torso-vshape':.45,'armslegs/upperarm-shoulder-muscle':.5}),dict(ex={'_cup':.45,'torso/torso-scale-horiz':.65,'torso/torso-vshape':.35}),(0,1)),
 'shn':('좁은 어깨',dict(ex={'torso/torso-scale-horiz':-.75,'torso/torso-vshape':-.5,'armslegs/upperarm-shoulder-muscle':-.5}),dict(ex={'_cup':.45,'torso/torso-scale-horiz':-.65,'torso/torso-vshape':-.45}),(0,1)),
 'leg':('긴 다리(음수는 짧은 다리)',dict(ex={'armslegs/upperlegs-height':.34,'armslegs/lowerlegs-height':.34}),dict(ex={'_cup':.45,'armslegs/upperlegs-height':.32,'armslegs/lowerlegs-height':.32}),(-.7,1)),
 'tor':('긴 허리(음수는 짧은 허리)',dict(ex={'torso/torso-scale-vert':.4}),dict(ex={'_cup':.45,'torso/torso-scale-vert':.38}),(-.6,.8)),
 'teen':('십대 후반~스무 살 몸',dict(age=.40,mus=.42,wgt=.40),dict(age=.40,mus=.38,wgt=.40,ex={'_cup':.30}),(0,1)),
 'eld':('노인 자세: 굽은 등, 앞으로 나온 머리',dict(age=.80,mus=.40,wgt=.50),dict(age=.80,mus=.36,wgt=.50,ex={'_cup':.45}),(0,1)),
}
ELD=dict(sp1=3.,sp2=6.,chest=11.,neck=13.,head=-24.)   # 노인 자세의 뼈 회전(도, x축 앞으로 숙임). 뼈 회전으로 대신 줄 수도 있다
def raw(g,**kw):
    k={**KK[g],**{a:b for a,b in kw.items() if a!='ex'}};return macro(**k,ex=kw.get('ex',XF[g]))
def neckt(P):
    """머리 아래 목 기둥에서 1: 여기부터 위는 덩어리째 움직인다 (머리 조각과 이음매를 맞춘다)"""
    y=P[:,1]/10;x=np.abs(P[:,0])/10;s=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1));return s((y-1.395)/.055)*(1-s((x-.115)/.045))
def bodydiff(g,nm):
    """기본 몸(dm 단위) 꼭짓점 차이와 목 위 덩어리의 변환 (회전, 중심, 이동: m). 발은 땅에, 목 위는 덩어리째"""
    P=sk.PM if g=='m' else sk.PF;b=sk.RG!=255;r0=raw(g);lo=r0[b][:,1].min();sc=17.6/(r0[b][:,1].max()-lo);d=(raw(g,**SH[nm][1 if g=='m' else 2])-r0)*sc;t=neckt(P)[:,None]
    nk=b&(P[:,1]>14.45)&(P[:,1]<15.0)&(np.abs(P[:,0])<.8)
    if nm=='eld':d*=.55   # 늙은 몸은 조금만 섞는다
    dh=d[nk].mean(0)/10;d=d*(1-t)+dh*10*t;M=None
    if nm=='eld':   # 자세는 뼈 회전으로 굽혀서 차이로 만든다 (머리 조각도 제 가중치로 같은 회전을 받는다)
        L={k:E('x',v) for k,v in ELD.items()};Wr,T=fk(g,L);M=mats(g,Wr,T);Q=(P+d)/10;d=(skin(Q,sk.W,M)-P/10)*10
    gy=(P+d)[b][:,1].min()-P[b][:,1].min();d[:,1]-=gy;return d,(M,dh,np.array([0,-gy/10,0]))
def rig(V,W_,X):
    """목 위 조각의 차이: 덩어리 이동 + (노인 자세면) 뼈 회전"""
    M,dh,gs=X;Q=V+dh;return (Q if M is None else skin(Q,W_,M))+gs-V
def garments(dB):
    """hum/bk.py 를 다른 몸으로 다시 돌려 옷마다의 차이를 얻는다. 원래 out/body.pkl 은 쓰지 않게 막아 둔다"""
    import bk,io,types
    cwd=os.getcwd();os.chdir(SCR);so=sys.stdout
    try:
        bk.open=lambda *a,**k:io.BytesIO();bk.pickle=types.SimpleNamespace(dump=lambda *a,**k:None);keep=dict(bk.BF)
        for g in 'mf':bk.BF[g]=bk.BP[g]+dB[g]
        sys.stdout=io.StringIO();bk.main();sys.stdout=so;R={k:o['D'].astype(np.float32) for k,o in bk.OUT.items()};bk.BF.update(keep)
    finally:sys.stdout=so;os.chdir(cwd)
    return R
def main():
    O=body();H,_=heads();S={};info={}
    acc=pickle.load(open(EX+'acc.pkl','rb')) if os.path.exists(EX+'acc.pkl') else None
    for nm in SH:
        dB={};HX={}
        for g in 'mf':dB[g],HX[g]=bodydiff(g,nm)
        D=garments(dB);rec={}
        for k,o in O.items():
            g=k[-1];assert len(D[k])==len(o['V']),k;d=D[k].copy()
            z=np.abs(o['D']).sum(1)==0     # 덧붙인 깃·모자는 차이가 비어 있다: 몸에서 옮겨 채운다
            if z.any():d[z]=xfer(g,o['V'][z],o['W'][z],dB[g]/10)
            if k[:3] in('ski','lsk','drs'):   # 치마 밑단은 다리 살을 따라가게: 살을 잘라 둔 높이와 어긋나 틈이 생기지 않게
                y=o['V'][:,1];t=np.clip((.86-y)/.18,0,1);t=(t*t*(3-2*t))[:,None]*(o['p']==(1 if k[:3]=='drs' else 2))[:,None];m=t[:,0]>0;d[m]=d[m]*(1-t[m])+xfer(g,o['V'][m],o['W'][m],dB[g]/10)*t[m]
            rec[k]=d.astype(np.float32)
        for k,o in H.items():rec[k]=rig(o['V'],o['W'],HX[k[-1]]).astype(np.float32)
        if acc:
            for k,o in acc['items'].items():rec[k]=accdiff(k[-1],o,dB[k[-1]],HX[k[-1]]).astype(np.float32)
        b=sk.RG!=255;J={g:((sk.joints((sk.PM if g=='m' else sk.PF)+dB[g])-sk.joints(sk.PM if g=='m' else sk.PF))/10).astype(np.float32) for g in 'mf'}
        dh={g:float(((sk.PM if g=='m' else sk.PF)+dB[g])[b][:,1].max()-17.6)/10 for g in 'mf'}
        S[nm]=dict(d=rec,J=J,dh=dh,rng=SH[nm][3],ko=SH[nm][0],bone=ELD if nm=='eld' else None,hx={g:(HX[g][1]+HX[g][2]) for g in 'mf'})
        info[nm]={g:(round(dh[g],4),round(float(np.abs(J[g]).max()),4),round(float(np.linalg.norm(dB[g][b],axis=1).max()/10),4)) for g in 'mf'};print(nm,SH[nm][0],'키 변화, 관절 최대 이동, 살 최대 이동(m)',info[nm],flush=True)
    # 뚱뚱 차이를 소품에도 (기존 D 와 같은 뜻)
    fat={}
    if acc:
        import bk
        I3=(None,np.zeros(3),np.zeros(3))
        for k,o in acc['items'].items():g=k[-1];fat[k]=accdiff(g,o,bk.BF[g]-bk.BP[g],I3).astype(np.float32)
    pickle.dump(dict(S=S,fat=fat,order=list(SH),eld=ELD,bulk=BULK,note='자리 = V + fat*D + Σ 세기*S[이름][d][조각]. J: 관절 자리 차이(m, 38뼈), dh: 키 변화(m), rng: 권장 범위, hx: 목 위 덩어리의 이동(m). eld 는 여기에 뼈 회전(bone)이 더해진다'),open(EX+'shape.pkl','wb'));print('저장',EX+'shape.pkl',os.path.getsize(EX+'shape.pkl')//1024,'KB')
def accdiff(g,o,dB,X):
    """소품: 몸 겉을 따르는 꼭짓점은 제자리의 몸 차이를, 딱딱한 덩어리는 닻 자리의 차이를 통째로 받는다. 머리에 붙은 것은 머리를 따른다"""
    V=o['V'].astype(float);W_=o['W'][:,:NB].astype(float);hd=W_[:,ID['head']]>.5;d=np.zeros_like(V)
    if hd.any():d[hd]=rig(V[hd],W_[hd],X)
    k=~hd
    if k.any():
        t=xfer(g,o['ap'][k].astype(float),W_[k],dB/10);fx=o['fx'][k][:,None];gr=o['gr'][k];m=np.zeros_like(t)
        for i in np.unique(gr):j=gr==i;m[j]=t[j].mean(0)
        part=(fx>0)&(fx<1);d[k]=np.where(part,t*fx+m*(1-fx),t)
    return d
# ---------- 씨앗·나이 → 사람 조합 ----------
def rnd(seed):
    """작은 난수기(32비트). 자바스크립트로 그대로 옮길 수 있다"""
    s=[seed&0xffffffff]
    def f():
        s[0]=(s[0]+0x6D2B79F5)&0xffffffff;t=s[0];t=((t^(t>>15))*(t|1))&0xffffffff;t^=(t+(((t^(t>>7))*(t|61))&0xffffffff))&0xffffffff;return ((t^(t>>14))&0xffffffff)/4294967296
    return f
def gauss(r):
    return (r()+r()+r()+r()-2)*1.732   # 평균 0, 표준편차 1 에 가까운 값
HT={'m':[(15,1.705,.062),(18,1.735,.058),(25,1.745,.056),(35,1.742,.056),(45,1.728,.056),(55,1.705,.055),(65,1.685,.055),(80,1.655,.055)],
    'f':[(15,1.595,.052),(18,1.610,.052),(25,1.618,.051),(35,1.615,.051),(45,1.598,.050),(55,1.578,.050),(65,1.555,.052),(80,1.525,.053)]}
def lerp(tab,a):
    xs=[t[0] for t in tab];return tuple(float(np.interp(a,xs,[t[i] for t in tab])) for i in range(1,len(tab[0])))
PAL=dict(  # 옷 색 묶음 (선형 색). 무채색이 많고 가끔 또렷한 색
 top=[(.82,.82,.80),(.03,.03,.035),(.10,.11,.13),(.30,.31,.33),(.55,.50,.42),(.07,.10,.20),(.62,.66,.72),(.32,.10,.09),(.12,.22,.15),(.70,.55,.30),(.76,.60,.62),(.20,.30,.46),(.45,.20,.30)],
 bot=[(.03,.03,.035),(.06,.08,.14),(.10,.14,.24),(.22,.23,.25),(.48,.43,.34),(.30,.36,.46),(.12,.10,.08)],
 shoe=[(.80,.80,.78),(.03,.03,.03),(.10,.10,.11),(.35,.22,.14),(.55,.55,.56)],
 acc=[(.03,.03,.035),(.10,.11,.13),(.28,.20,.13),(.07,.10,.20),(.45,.44,.40),(.12,.22,.15),(.50,.12,.10),(.75,.70,.60),(.62,.45,.50)],
 hair=[(.035,.03,.028),(.05,.04,.035),(.09,.06,.04),(.16,.10,.06),(.30,.28,.27),(.55,.54,.53)])
TOPS=dict(warm=['tee','ssh','sht','lng'],mild=['lng','sht','hod','jkt','fld','tee'],cold=['puf','cot','jkt','hod','ttl','fld'])
BULK=dict(tee=0.,ssh=.05,sht=.08,lng=.10,ttl=.15,drs=.05,fld=.45,jkt=.40,hod=.45,sut=.40,cot=.45,puf=1.)   # 윗옷 두께(0 얇음~1 패딩): 몸에 걸치는 소품을 밖으로 미는 정도
H0=1.766   # 기본 몸의 키(m)
DH=dict(slim=(.0007,-.0016),mus=(.0011,.0007),bel=(.0005,.0005),shw=(0,0),shn=(0,0),leg=(.061,.0618),tor=(.0399,.0409),teen=(-.0709,-.0724),eld=(-.0751,-.0554))   # 체형 세기 1 일 때 키 변화(남, 여) — exb 를 다시 구우면 찍히는 값
def allowed(A,top,hair):
    """붙이는 규칙(exa.R)에 맞지 않는 소품을 뺀다: 윗옷·머리카락·먼저 고른 소품과 부딪치는 것"""
    from exa import R as RU
    keep=[]
    for a in A:
        r=RU[a[0]][2]
        if top in r.get('no_top',[]) or hair in r.get('no_hair',[]):continue
        if any(a[0] in RU[b[0]][2].get('no_acc',[]) or b[0] in r.get('no_acc',[]) or (r['slot']==RU[b[0]][2]['slot'] and r['slot']!='hand') for b in keep):continue
        keep.append(a)
    return keep
def recipe(seed,age=None,sex=None,weather='clear',hour=14,temp=None,job=None):
    """씨앗과 나이로 사람 한 명을 정한다. weather: clear·cloud·rain·snow, hour: 0~24, temp: 기온(없으면 날씨로 짐작)
    돌려줌: dict(g, age, h 키(m), k 키 배율, fat, sh 체형 세기, top, bot, cols, hair, hcol, face, acc[(이름, 색 번호들, 손)], bulk)"""
    r=rnd(seed*2654435761+97);g=sex or ('m' if r()<.5 else 'f')
    if age is None:u=r();age=15+u*8 if u<.12 else 23+(u-.12)/.5*22 if u<.62 else 45+(u-.62)/.26*20 if u<.88 else 65+(u-.88)/.12*17
    if temp is None:temp={'snow':-2,'rain':14,'cloud':15,'clear':19}[weather]+(4 if 11<=hour<=16 else -2 if hour<7 or hour>20 else 0)
    cold=temp<8;warm=temp>=22;day=7<=hour<19;work=9<=hour<18;lunch=11.5<=hour<13.5;old=age>=62;teen=age<20;yng=age<32
    mu,sd=lerp(HT[g],age);h=mu+sd*max(-2.2,min(2.2,gauss(r)))
    # 몸: 나이가 들수록 살이 붙고, 젊을수록 마른 쪽이 많다
    b=gauss(r)*.42+(.10 if age>38 else -.12 if age<27 else 0)+(.08 if g=='m' and 40<age<62 else 0);sh={};fat=0.
    if b>.28:fat=min(1.,b-.28)
    elif b<-.15:sh['slim']=min(1.,(-b-.15)*1.5)
    if age>33 and r()<(.20 if g=='m' else .07)+(age-33)*.005:sh['bel']=.2+.6*r()
    if g=='m' and 18<age<50 and r()<.16 and fat<.4:sh['mus']=.35+.6*r();sh.pop('slim',None)
    if g=='f' and 20<age<45 and r()<.07 and fat<.3:sh['mus']=.3+.4*r()
    s=gauss(r)*.30+(.08 if g=='m' else -.08)-(.20 if teen else 0)-.15*sh.get('slim',0);sh['shw' if s>0 else 'shn']=min(.6,abs(s))   # 어깨: 십대와 마른 몸은 좁은 쪽으로
    l=gauss(r)*.34+(.12 if yng else -.10 if old else 0);sh['leg']=max(-.7,min(1.,l));sh['tor']=max(-.6,min(.8,-l*.6+gauss(r)*.2))
    if teen:sh['teen']=min(1.,(21-age)/5+.15*r())
    if age>58:sh['eld']=min(1.,max(0.,(age-58)/24+gauss(r)*.13))
    if 'bel' in sh and 'slim' in sh:sh['slim']=min(sh['slim'],.5)   # 마른 몸에 배만 나온 경우는 약하게
    sh={a:round(v,3) for a,v in sh.items() if abs(v)>.04}
    k=h/(H0+sum(w*DH[a][g=='f'] for a,w in sh.items()))   # 체형이 바꾼 키를 뺀 배율: 다 입힌 뒤의 키가 h 가 된다
    pick=lambda L:L[int(r()*len(L))%len(L)]
    # 옷: 날씨에 맞는 두께
    tops=TOPS['cold' if cold else 'warm' if warm else 'mild'];top=pick(tops)
    if work and 26<age<60 and r()<(.30 if g=='m' else .22):top='sut' if not cold or r()<.5 else 'cot'
    if g=='f' and not cold and r()<.12:top='drs'
    if top=='drs':bot='leg'
    elif g=='f' and r()<(.10 if cold else .30):bot=pick(['ski','lsk'])
    elif top in('sut','cot') and r()<.8:bot='slk'
    elif warm and yng and r()<.35:bot='sho'
    else:bot='jen' if r()<.72 else 'slk'
    c=lambda n:pick(PAL[n]);cols=dict(top=c('top'),bot=c('bot') if top not in('sut',) else (.05,.055,.07),shoe=c('shoe'),acc=c('acc'),acc2=c('acc'))
    if top in('sut','cot'):cols['top']=pick([(.03,.03,.035),(.06,.07,.10),(.10,.11,.13),(.25,.22,.19),(.45,.40,.33)])
    hair=('hm' if g=='m' else 'hf')+str(int(r()*10)%10)+'_'+g;gray=max(0.,min(1.,(age-48)/22+gauss(r)*.15));hc=PAL['hair'][4 if gray>.55 and r()<.8 else 5 if gray>.9 else int(r()*3)%3 if r()<.85 else 3]
    face=(4 if old else int(r()*4)%4 if r()<.9 else 5) if g=='m' else 6+(3 if old else pick([0,1,2,5]) if r()<.9 else 4)
    # ----- 소품 -----
    A=[];has=lambda n:any(a[0]==n for a in A);hand={'L':None,'R':None};P=lambda p:r()<p
    def give(n,p,*cs,hd=None):
        if not P(p):return False
        if hd:
            if hand[hd]:return False
            hand[hd]=n
        A.append((n,cs or (cols['acc'],cols['acc2']),hd));return True
    # 일하는 사람
    if job is None:u=r();job='rider' if u<.022 and 18<age<58 else 'site' if .022<=u<.042 and day and 19<age<64 else None
    if job=='rider':top='jkt' if not warm else 'lng';give('dbag',1.,pick([(.03,.03,.035),(.10,.11,.13),(.12,.22,.15)]),(.75,.70,.10));give('cap',.5,(.03,.03,.035),(.03,.03,.035))
    if job=='site' and top in('puf','cot','sut'):top='jkt'   # 조끼를 걸칠 수 있는 옷으로
    if job=='site':give('vest',1.,pick([(.75,.85,.05),(.95,.38,.03)]),(.8,.8,.8));give('hhat',.85,pick([(.85,.80,.10),(.86,.86,.84),(.10,.25,.60)]),(.03,.03,.03));bot='jen'
    # 비·눈
    rain=weather=='rain';snow=weather=='snow'
    if rain:give('umbo',.86,pick(PAL['acc']+[(.75,.78,.80),(.60,.10,.10),(.08,.15,.35)]),(.03,.03,.03),hd='L')
    elif snow:give('umbo',.32,pick(PAL['acc']),(.03,.03,.03),hd='L')
    elif weather=='cloud':give('umbc',.10,pick(PAL['acc']),(.03,.03,.03),hd='L')
    # 머리·얼굴
    gl=(.36 if teen else .30 if age<40 else .38 if age<60 else .50)
    if not job or P(.5):
        if weather=='clear' and day and 10<=hour<=17 and P(.07 if warm else .035):give('sung',1.,(.03,.03,.035),(.03,.03,.03))
        elif P(gl):give(pick(['gla','glb','glc']),1.,pick([(.03,.03,.035),(.03,.03,.035),(.20,.12,.07),(.45,.42,.38),(.25,.05,.05)]),(.62,.62,.64))
    if not has('hhat') and not has('cap'):
        if cold and P(.16 if yng else .08):give('bean',1.,pick(PAL['top']),cols['acc'])
        elif P((.13 if g=='m' else .07) if yng else (.10 if old and day else .05)):give('cap',1.,pick(PAL['acc']),cols['acc2'])
        elif yng and not cold and P(.05):give('buck',1.,pick(PAL['acc']),cols['acc2'])
    give('mask',(.20 if snow else .13 if cold else .06)+(.05 if old else 0),pick([(.86,.86,.84),(.86,.86,.84),(.03,.03,.035),(.55,.62,.70)]),(.86,.86,.84))
    hat=any(has(n) for n in('cap','bean','buck','hhat'))
    if not job:
        if P(.33 if teen else .28 if age<30 else .16 if age<45 else .04):give('ebud',1.,(.86,.86,.84) if P(.7) else (.03,.03,.035),(.62,.62,.64))
        elif not hat and yng and P(.05):give('hph',1.,pick([(.03,.03,.035),(.86,.86,.84),(.45,.44,.40)]),(.62,.62,.64))
    if (cold and top not in('ttl',)) and P(.42 if snow else .28):give('scf',1.,pick(PAL['top']),cols['acc2'])
    # 가방: 하나만
    if not has('dbag') and not has('vest'):
        bp=.62 if teen else .30 if age<30 else .15 if age<45 else .08 if age<60 else .10
        if not give('bpk',bp if g=='m' else bp*.8,cols['acc'],cols['acc2']):
            if not give('xbag',(.16 if g=='m' else .24) if age<45 else .12,cols['acc'],cols['acc2']):
                if g=='f':give('hbag',.38 if 25<age<65 else .14,pick([(.03,.03,.035),(.28,.20,.13),(.45,.30,.20),(.62,.55,.45),(.50,.12,.10)]),(.70,.60,.35),hd='R' if hand['R'] is None else 'L')
    # 몸에 다는 것
    give('wat',.26 if age>22 else .12,pick([(.03,.03,.035),(.28,.20,.13),(.62,.62,.64)]),(.62,.62,.64))
    if g=='f':give('neck',.16,(.75,.65,.35),(.75,.65,.35))
    if not job and work and 24<age<60 and top in('sut','sht','ssh','lng','cot','jkt') and P(.34 if lunch else .13):give('lany',1.,pick([(.07,.10,.20),(.03,.03,.035),(.50,.12,.10),(.12,.22,.15)]),(.20,.30,.60))
    # 손에 든 것
    if not job:
        fh='R' if hand['L'] else 'L'
        if not give('phone',(.30 if teen else .26 if age<30 else .16 if age<50 else .07)*(.6 if rain else 1),pick([(.03,.03,.035),(.10,.11,.13),(.75,.70,.60),(.62,.45,.50)]),(.03,.03,.03),hd=fh):
            give('cup',(.24 if lunch and work else .10 if day else .03)*(.5 if cold else 1),pick([(.86,.86,.84),(.45,.30,.18),(.03,.03,.035)]),(.86,.86,.84),hd=fh)
        fh='R' if hand['R'] is None else None
        if fh and not give('tote',(.13 if g=='f' else .07)+(.06 if 16<=hour<=20 else 0),pick([(.80,.76,.66),(.03,.03,.035),(.07,.10,.20),(.50,.12,.10),(.12,.22,.15)]),cols['acc2'],hd=fh):
            give('shop',.04+(.06 if 13<=hour<=20 else 0),pick([(.60,.50,.38),(.80,.78,.72),(.05,.05,.06),(.45,.12,.12)]),pick([(.20,.18,.15),(.03,.03,.035),(.80,.78,.72)]),hd=fh)
    A=allowed(A,top,hair);return dict(seed=seed,g=g,age=round(age,1),h=round(h,3),k=round(k,4),fat=round(fat,3),sh=sh,top=top,bot=bot,cols=cols,hair=hair,hcol=hc,face=face,acc=A,job=job)
if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='rec':
        from collections import Counter
        for w,hr in(('clear',13),('rain',18),('snow',9),('clear',22)):
            C=Counter();n=2000
            for i in range(n):
                p=recipe(i,weather=w,hour=hr)
                for a in p['acc']:C[a[0]]+=1
                for s in p['sh']:C['~'+s]+=1
                C['~fat']+=p['fat']>0;C['top:'+p['top']]+=1
            print(w,hr,{k:round(v/n*100,1) for k,v in sorted(C.items())})
        for i in range(6):print(recipe(i))
    else:main()
