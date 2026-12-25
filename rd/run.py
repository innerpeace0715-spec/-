from ic import *
import ic
TOWN[4815]=602
e=E[4815];G=np.concatenate([P(4803),P(4784)[1:]]);C,d=at(G,arc(G),arc(P(4803))[-1]+440);r=np.array([-d[1],d[0]]);r*=1 if r@(np.array([5988,1788])-C[[0,2]])>0 else -1;TDIR[4815]=r
S_=[]
for r_ in range(4815,4822):S_.append(build(r_,shift=440 if r_==4815 else 0))
for r_ in(4834,4835):S_.append(build(r_))
for r_ in(4804,4809,4813,4814):
    ic.lines.append('분기');S_.append(build(r_,jcn=True,shift=130 if r_==4814 else 0))
print(ic.lines)
def trimset(n_):
    old={i:E[i][3:5] for i,e in enumerate(E) if n_ in e[:2]};trims(n_)
    for i,o in old.items():
        k=3 if E[i][0]==n_ else 4;E[i][k]=max(E[i][k],o[k-3])
for s in S_:
    for k in('Na','Nb','J','K'):trims(s[k])
    trimset(E[s['r']][1])
if __name__=='__main__':
    from collections import Counter
    ids=[[s['r'],s['kb'],*s['rs']] for s in S_]
    for s,I in zip(S_,ids):
        c={i:clash(i,ign=[s['em']]) for i in I};b={i:len(bldclash(i)) for i in I}
        vv=set(sum((bldclash(i) for i in I),[]));print(s['r'],{k:v for k,v in c.items() if v},'없앨 건물',dict(Counter(L['bt'][L['bld'][k][0]] for k in vv)))
