"""알림음을 직접 합성한다(저작권 문제 없음) → web/sounds/*.ogg"""
import numpy as np, subprocess, pathlib
SR=44100; OUT=pathlib.Path(__file__).parent.parent/'web/sounds'
N=lambda s:440*2**((s-69)/12)
def note(f,d,parts,dec,att=.004):
    t=np.arange(int(SR*d))/SR; w=sum(a*np.sin(2*np.pi*f*k*t)*np.exp(-t*dec*(1+.35*(k-1))) for k,a in parts); return w*np.minimum(1,t/att)
def mix(L,ev):
    b=np.zeros(int(SR*L))
    for at,w in ev:
        i=int(at*SR); w=w[:len(b)-i]; b[i:i+len(w)]+=w
    return b
bell=[(1,1),(2.76,.35),(5.4,.15)]; mar=[(1,1),(4,.25),(9.2,.06)]; harp=[(1,1),(2,.45),(3,.22),(4,.1)]; box=[(1,1),(3,.18),(6.3,.1)]
S={}
S['morning']=mix(4,[(i*.22,note(N(n),1.8,harp,2.6)) for i,n in enumerate([72,76,79,84,79,76,79,88])]+[(2.0+i*.22,note(N(n),1.6,harp,2.6)) for i,n in enumerate([74,77,81,86,81,77])])
S['bell']=mix(3,[(0,note(N(81),2.6,bell,1.6)),(.55,note(N(76),2.4,bell,1.6))])
S['marimba']=mix(3.2,[(i*.16,note(N(n),.7,mar,7)) for i,n in enumerate([72,76,79,76,84,0,79,0,72,76,79,76,86,0,81]) if n])
S['drop']=mix(2.4,[(a,(lambda t:np.sin(2*np.pi*(500*t+f*t*t))*np.exp(-t*14))(np.arange(int(SR*.35))/SR)) for a,f in [(0,1500),(.16,2100),(.5,1700),(.66,2500)]])
S['musicbox']=mix(4.4,[(i*.27,note(N(n),2,box,3)) for i,n in enumerate([84,88,91,88,86,89,93,89,88,91,96,91])])
S['digital']=mix(1.6,[(i*.14,(lambda t:.6*np.sign(np.sin(2*np.pi*1975*t))*np.minimum(1,np.minimum(t,t[-1]-t)/.004))(np.arange(int(SR*.08))/SR)) for i in range(4)])
S['classic']=mix(2.4,[(i*.05,note(N(93 if i%2 else 91),.3,bell,16)) for i in range(28)])
S['gentle']=mix(5,[(i*.8,note(N(n),3,[(1,1),(2,.2)],1.3,.12)) for i,n in enumerate([67,71,74,79])])
OUT.mkdir(exist_ok=True)
for k,w in S.items():
    w=w/np.abs(w).max()*.85; n=int(.02*SR); w[-n:]*=np.linspace(1,0,n)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libvorbis','-q:a','4',str(OUT/f'{k}.ogg')],input=w.astype('f4').tobytes(),check=True)
