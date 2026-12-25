from st import *
O=json.load(open(SRC))
def cross(EE,cls_ok=(0,1,2,3,4,5)):
    g=defaultdict(list);S=[]
    for i,e in enumerate(EE):
        p=np.array(e[5]).reshape(-1,3);p=res(p,20)
        for k in range(len(p)-1):S.append((i,p[k],p[k+1]));g[(int(p[k,0]//40),int(p[k,2]//40))].append(len(S)-1)
    out=set()
    for (a,b),l in g.items():
        c=[k for x in(-1,0,1) for y in(-1,0,1) for k in g.get((a+x,b+y),[])]
        for k in l:
            i,p,q=S[k]
            for m in c:
                if m<=k:continue
                j,u,v=S[m]
                if i==j or set(EE[i][:2])&set(EE[j][:2]) or abs(p[1]-u[1])>4.5:continue
                d=lambda o,a_,b_:(a_[0]-o[0])*(b_[2]-o[2])-(a_[2]-o[2])*(b_[0]-o[0])
                if d(p,q,u)*d(p,q,v)<0 and d(u,v,p)*d(u,v,q)<0:out.add((min(i,j),max(i,j)))
    return out
if __name__=='__main__':
    a,b=cross(O['edges']),cross(E);print('같은 높이로 엇갈리는 쌍 전',len(a),'후',len(b),'새로 생긴',[(x,E[x[0]][2],E[x[1]][2]) for x in sorted(b-a)][:20])
    # 없앨 건물
    for s_ in S_:
        for i in [s_['r'],s_['kb'],*s_['rs']]:vd|=set(bldclash(i))
    for k in vd:L['bld'][k][0]=V
    print('없앤 건물',len(vd),Counter(O['bt'][O['bld'][k][0]] for k in vd));F_=L['fnd'];L['fnd']=[x for a in range(0,len(F_),2) if int(F_[a]) not in vd for x in F_[a:a+2]]
    L['icg'],L['icj'],L['icn'],L['em'],L['nt']=grp,jc,icn,em,nt
    for i in range(len(E)):
        e=E[i];l=arc(P(i))[-1]
        if e[3]+e[4]>l*.96:k=l*.96/(e[3]+e[4]);e[3]*=k;e[4]*=k
        if len(e[6])!=len(e[5])//3:print('br',i,len(e[6]),len(e[5])//3)
    bad=[i for i,e in enumerate(E) if not np.isfinite(np.array(e[5])).all() or len(e[6])!=len(e[5])//3 or e[3]+e[4]>arc(P(i))[-1]];print('이상 간선',len(bad),bad[:10])
    json.dump(L,open('/home/claude/rd/layout1.json','w'),separators=(',',':'),ensure_ascii=False,default=float);print(os.path.getsize('/home/claude/rd/layout1.json'))
