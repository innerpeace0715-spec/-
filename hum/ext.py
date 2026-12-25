# 소품 그림 한 장 (1024): R = sqrt(명암 비율)/1.6, G·B = 결 방향, A = 부위(255 바탕색, 170 흰색, 128 반사 띠, 85 강조색, 0 어두운 고정)
# 색은 게임이 정한다. 여기에는 명암·결·부위만 담는다. 알(재질 35)과 화면(재질 37) 칸의 A 는 반사·빛 세기다
#   python3 ext.py   → out/ex/acc_tex.npy (uint8 1024x1024x4), out/ex/acc_tex.png (살펴보기용)
import os,sys,numpy as np,cv2
HERE=os.path.dirname(os.path.abspath(__file__));EX=HERE+'/out/ex/';os.makedirs(EX,exist_ok=True)
# 칸: 이름 → (x, y, 가로, 세로). y 는 위에서부터
CELL=dict(weave=(0,0,256,256),knit=(256,0,256,256),panel=(512,0,256,256),leather=(768,0,256,256),
 capc=(0,256,256,128),brim=(0,384,256,128),pleat=(256,256,256,128),rib=(256,384,256,64),strap=(256,448,256,64),vest=(512,256,256,256),quilt=(768,256,256,256),
 umb=(0,512,256,256),screen=(256,512,128,256),card=(384,512,128,192),flat=(384,704,128,64),dial=(512,512,128,128),lens=(640,512,128,128),lid=(512,640,128,128),metal=(640,640,128,128),paper=(768,512,256,256),
 hard=(0,768,256,256),fringe=(256,768,256,256),pack=(512,768,256,256),sole=(768,768,256,256))
def uvr(name,m=2.5):
    """칸의 uv 범위 (u0,v0,u1,v1). v 는 위로. 가장자리에서 m 픽셀 안쪽"""
    x,y,w,h=CELL[name];return ((x+m)/1024,1-(y+h-m)/1024,(x+w-m)/1024,1-(y+m)/1024)
rng=np.random.default_rng(11)
def noise(h,w,s,seed=0):
    r=np.random.default_rng(seed).normal(size=(h,w)).astype(np.float32);return cv2.GaussianBlur(r,(0,0),s) if s>0 else r
def XY(w,h):
    X,Y=np.meshgrid((np.arange(w)+.5)/w,(np.arange(h)+.5)/h);return X.astype(np.float32),Y.astype(np.float32)   # Y: 위 0 → 아래 1
line=lambda d,wd:np.clip(1-np.abs(d)/wd,0,1)
def stitch(d,along,wd=.006,per=.035):
    """박음질 줄: d 는 줄까지의 거리, along 은 줄 방향 좌표"""
    return line(d,wd)*(np.sin(along/per*2*np.pi)>-.3)
def P_weave(w,h):
    X,Y=XY(w,h);H=.5*np.sin(X*w*np.pi/1.5)*np.sin(Y*h*np.pi/1.5)+.25*noise(h,w,1.2,1);return H*.35,None,None
def P_knit(w,h):
    X,Y=XY(w,h);u=X*40;H=np.abs(np.sin(u*np.pi))**.7;H=H*(.8+.2*np.sin(Y*h*np.pi/2.2+np.floor(u)*1.7))+.12*noise(h,w,.8,2);return H*1.6,None,None
def P_panel(w,h):
    """가방 앞판: 둘레 테, 박음질, 위쪽 지퍼, 아래 주머니 솔기"""
    X,Y=XY(w,h);H=.12*np.sin(X*w*np.pi/1.5)*np.sin(Y*h*np.pi/1.5);e=np.minimum(np.minimum(X,1-X),np.minimum(Y,1-Y));H+=1.2*np.clip(1-e/.03,0,1);H-=.9*stitch(e-.055,X+Y)
    z=line(Y-.22,.022);H+=.8*z*(.6+.4*np.sin(X*w*np.pi/2));A=np.full((h,w),255,np.uint8);A[(np.abs(Y-.22)<.012)&(X>.08)&(X<.92)]=0
    A[(np.abs(Y-.22)<.03)&(np.abs(X-.82)<.022)]=128;H+=1.*((np.abs(Y-.22)<.03)&(np.abs(X-.82)<.022))
    H-=.8*line(Y-.60,.010)*(X>.12)*(X<.88);H-=.7*stitch(Y-.63,X)*(X>.12)*(X<.88);return H,A,None
def P_leather(w,h):
    X,Y=XY(w,h);H=.5*noise(h,w,1.0,3)+.3*noise(h,w,3,4);e=np.minimum(np.minimum(X,1-X),np.minimum(Y,1-Y));H+=.8*np.clip(1-e/.025,0,1);H-=1.1*stitch(e-.05,X+Y,.007,.03);return H*.6,None,None
def P_capc(w,h):
    """모자 몸통: 여섯 쪽 솔기, 숨구멍, 꼭대기 단추 쪽으로 모이는 주름"""
    X,Y=XY(w,h);H=.10*np.sin(X*w*np.pi/1.5)*np.sin(Y*h*np.pi/1.5);d=np.abs((X*6+.5)%1-.5)/6;H-=1.3*line(d,.006);H+=.5*line(d-.012,.006)*(np.sin(Y*h*np.pi/2.5)>-.2)
    A=np.full((h,w),255,np.uint8);c=(np.abs((X*6)%1-.5)/6*w/h*2)**2+((Y-.38))**2;k=c<.0018;A[k]=0;H-=1.5*k;H+=.6*line(Y-.93,.03);H-=.8*stitch(Y-.86,X,.012,.02);return H,A,None
def P_brim(w,h):
    X,Y=XY(w,h);H=.10*np.sin(X*w*np.pi/1.5)*np.sin(Y*h*np.pi/1.5)
    for i in range(6):H-=.9*stitch(Y-(.12+i*.15),X,.014,.022)
    return H,None,None
def P_pleat(w,h):
    """마스크: 가로 주름 셋, 위아래 테, 코 철사"""
    X,Y=XY(w,h);H=.05*noise(h,w,.7,5)
    for y in(.30,.50,.70):H+=1.4*np.clip((Y-y)/.10,0,1)*(Y<y+.10)-.7*line(Y-y,.012)
    H+=.9*line(Y-.05,.04)+.9*line(Y-.95,.04);H+=.8*line(Y-.085,.022)*(np.abs(X-.5)<.2);e=np.minimum(X,1-X);H-=.8*stitch(e-.04,Y,.008,.05);return H,None,None
def P_rib(w,h):
    X,Y=XY(w,h);return .9*np.sin(X*w*np.pi/3.)*.5+.5,None,None
def P_strap(w,h):
    X,Y=XY(w,h);H=.35*np.sin(X*w*np.pi/1.0)*np.sin(Y*h*np.pi/2.)+.4;H-=.9*stitch(Y-.16,X,.03,.012);H-=.9*stitch(Y-.84,X,.03,.012);return H,None,None
def P_vest(w,h):
    """안전 조끼: 그물 천, 가로 반사 띠 둘, 어깨에서 내려오는 세로 띠 둘, 가운데 여밈"""
    X,Y=XY(w,h);H=.30*(np.sin(X*w*np.pi/1.5)*np.sin(Y*h*np.pi/1.5)>0);A=np.full((h,w),255,np.uint8);b=((np.abs(Y-.80)<.045)|(np.abs(Y-.60)<.045)|((np.abs(np.abs(X-.5)-.215)<.045)&(Y<.80)))
    A[b]=128;H=np.where(b,.9+.25*np.sin((X+Y)*w*np.pi/3),H);ed=cv2.dilate(b.astype(np.uint8),np.ones((5,5)))-b;H-=.9*ed;H-=1.0*line(X-.5,.006);return H,A,None
def P_quilt(w,h):
    """보온 가방: 둘레 테, 덮개 솔기, 반사 띠, 손잡이 박음질"""
    X,Y=XY(w,h);H=.10*np.sin(X*w*np.pi/1.5)*np.sin(Y*h*np.pi/1.5);e=np.minimum(np.minimum(X,1-X),np.minimum(Y,1-Y));H+=1.4*np.clip(1-e/.035,0,1);H-=.8*stitch(e-.06,X+Y)
    A=np.full((h,w),255,np.uint8);A[e<.03]=85;b=np.abs(Y-.72)<.035;A[b&(e>.03)]=128;H=np.where(b,.9+.2*np.sin((X-Y)*w*np.pi/3),H);H-=.9*line(Y-.20,.008);H-=.7*stitch(Y-.235,X);return H,A,None
def P_umb(w,h):
    """우산 한 쪽: u 가 살에서 살까지, v 가 꼭지(0)에서 끝(1)까지"""
    X,Y=XY(w,h);v=1-Y;e=np.minimum(X,1-X);H=-1.0*np.clip(1-e/.10,0,1)**2*(.3+.7*v)+.25*np.sin(X*np.pi)*v;H-=.6*line(v-.97,.02);H+=.04*noise(h,w,2,6);return H*1.4,None,None
def P_screen(w,h):
    """전화기 앞: 어두운 화면에 희미한 빛 덩어리(A=빛 세기)"""
    X,Y=XY(w,h);H=np.zeros((h,w),np.float32);e=np.minimum(np.minimum(X,1-X)*w/h,np.minimum(Y,1-Y));A=np.zeros((h,w),np.float32);s=e>.035;A[s]=.35
    for i,(y0,y1,x0,x1,b) in enumerate([(.10,.16,.10,.55,.8),(.20,.42,.10,.90,.6),(.46,.50,.10,.80,.5),(.53,.57,.10,.70,.5),(.62,.84,.10,.90,.7),(.90,.94,.35,.65,.9)]):A[(Y>y0)&(Y<y1)&(X>x0)&(X<x1)]=b
    return H,(A*255).astype(np.uint8),None
def P_card(w,h):
    """목걸이 이름표: 흰 바탕, 강조색 머리띠, 사진 자리, 글줄 자리 (글자는 넣지 않는다)"""
    X,Y=XY(w,h);A=np.full((h,w),170,np.uint8);A[Y<.20]=85;R=np.ones((h,w),np.float32);ph=(np.abs(X-.5)<.20)&(Y>.27)&(Y<.60);R[ph]=.42;hd=ph&(((X-.5)**2*(w/h)**2+(Y-.38)**2<.0045)|((Y>.47)&(np.abs(X-.5)<.13)));R[hd]=.25
    for y in(.68,.76,.84):R[(np.abs(Y-y)<.014)&(np.abs(X-.5)<(.30 if y<.7 else .22))]=.45
    e=np.minimum(np.minimum(X,1-X)*w/h,np.minimum(Y,1-Y));H=.6*np.clip(1-e/.03,0,1);return H,A,R
def P_flat(w,h):return np.zeros((h,w),np.float32),None,None
def P_dial(w,h):
    """시계 판: 눈금과 바늘"""
    X,Y=XY(w,h);x=X-.5;y=Y-.5;r=np.hypot(x,y);a=np.arctan2(x,-y);R=np.ones((h,w),np.float32);t=(np.abs((a/(2*np.pi)*12+.5)%1-.5)<.07)&(r>.34)&(r<.43);R[t]=.2
    for ang,L,wd in((.9,.26,.022),(4.2,.36,.014)):
        d=np.abs(x*np.cos(ang)+y*np.sin(ang));al=x*np.sin(ang)-y*np.cos(ang);R[(d<wd)&(al>-.03)&(al<L)]=.15
    R[r<.03]=.15;H=1.2*np.clip((r-.44)/.05,0,1);A=np.full((h,w),170,np.uint8);return H,A,R
def P_lens(w,h):
    """알: A 는 비스듬한 희미한 반사"""
    X,Y=XY(w,h);d=(X+Y*.8);A=.55*np.exp(-((d-.55)/.09)**2)+.30*np.exp(-((d-.82)/.05)**2);A*=np.clip(1-np.hypot(X-.5,Y-.5)*1.2,0,1)**.5;return np.zeros((h,w),np.float32),(np.clip(A,0,1)*255).astype(np.uint8),None
def P_lid(w,h):
    """컵 뚜껑: 테두리 턱, 마시는 구멍"""
    X,Y=XY(w,h);x=X-.5;y=Y-.5;r=np.hypot(x,y);H=1.2*line(r-.43,.04)+.8*np.clip((.36-r)/.05,0,1)*-.4;A=np.full((h,w),170,np.uint8);k=(np.abs(x)<.07)&(np.abs(y+.27)<.035);A[k]=0;H-=1.5*k;return H,A,None
def P_metal(w,h):
    X,Y=XY(w,h);return .25*noise(h,w,0,7)*0+.2*cv2.GaussianBlur(noise(h,w,0,8),(0,0),sigmaX=6,sigmaY=.5),None,None
def P_paper(w,h):
    """종이 가방: 세로 접힌 줄과 구김"""
    X,Y=XY(w,h);H=.5*noise(h,w,6,9)+.15*noise(h,w,1.5,10);H-=1.0*line(X-.5,.006)*0;H-=.8*line(Y-.88,.006);H+=.5*line(Y-.06,.05);return H*.8,None,None
def P_hard(w,h):
    X,Y=XY(w,h);return .08*noise(h,w,3,12),None,None
def P_fringe(w,h):
    """목도리 끝: 뜨개 결 + 아래 술"""
    H,_,_=P_knit(w,h);X,Y=XY(w,h);f=Y>.82;H=np.where(f,2.2*np.abs(np.sin(X*26*np.pi))**.5*(1-.4*(Y-.82)/.18),H);R=np.ones((h,w),np.float32);R[f&(np.abs(np.sin(X*26*np.pi))<.25)]=.35;H-=1.0*line(Y-.82,.012);return H,None,R
def P_pack(w,h):
    """배낭 옆·윗면: 천 결 + 솔기 + 지퍼 줄 한 줄"""
    X,Y=XY(w,h);H=.14*np.sin(X*w*np.pi/1.5)*np.sin(Y*h*np.pi/1.5)+.2*noise(h,w,5,13);z=line(X-.5,.02);H+=.7*z*(.6+.4*np.sin(Y*h*np.pi/2));A=np.full((h,w),255,np.uint8);A[(np.abs(X-.5)<.011)&(Y>.06)&(Y<.94)]=0;H-=.7*stitch(np.abs(X-.5)-.06,Y);return H,A,None
def P_sole(w,h):
    """고무·플라스틱의 잔결"""
    return .12*noise(h,w,1.,14),None,None
def bake():
    T=np.zeros((1024,1024,4),np.float32);T[...,0]=1;T[...,1:3]=0;T[...,3]=255;enc=lambda r:np.clip(np.sqrt(np.maximum(r,0))/1.6,0,1)
    for n,(x,y,w,h) in CELL.items():
        H,A,R=globals()['P_'+n](w,h);H=H.astype(np.float32);hb=cv2.GaussianBlur(H,(0,0),.7);gx=cv2.Sobel(hb,cv2.CV_32F,1,0,ksize=3)/8;gy=cv2.Sobel(hb,cv2.CV_32F,0,1,ksize=3)/8
        sh=1+.55*(hb-cv2.GaussianBlur(hb,(0,0),5))   # 패인 곳은 어둡게, 솟은 곳은 밝게
        if R is not None:sh=sh*R
        T[y:y+h,x:x+w,0]=np.clip(sh,.12,2.2);T[y:y+h,x:x+w,1]=np.clip(-gx*2.2,-.9,.9);T[y:y+h,x:x+w,2]=np.clip(gy*2.2,-.9,.9)
        if A is not None:T[y:y+h,x:x+w,3]=A
    O=np.dstack([enc(T[...,0])*255,(T[...,1]*.5+.5)*255,(T[...,2]*.5+.5)*255,T[...,3]]).round().astype(np.uint8);return O
def load():
    """미리 보기용: [h,w,4] 0~1"""
    p=EX+'acc_tex.npy'
    if not os.path.exists(p):np.save(p,bake())
    return np.load(p).astype(np.float32)/255
if __name__=='__main__':
    O=bake();np.save(EX+'acc_tex.npy',O);v=np.concatenate([O[...,[0,0,0]],O[...,[1,2,2]],np.repeat(O[...,3:],3,2)],1);cv2.imwrite(EX+'acc_tex.png',cv2.resize(v,(1536,512),interpolation=cv2.INTER_AREA));print('저장',O.shape,{n:c for n,c in CELL.items()})
