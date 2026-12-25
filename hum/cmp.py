from sk import *
import scipy.sparse as sp,scipy.sparse.csgraph as cg
def item(k,i):return next(x for x in CAT[k] if x['id']==i)
def comps(q):
    n=len(q['V']);a=[];b=[]
    for f in q['F']:
        for i in range(len(f)):a.append(f[i]);b.append(f[(i+1)%len(f)])
    c,l=cg.connected_components(sp.coo_matrix((np.ones(len(a)),(a,b)),(n,n)),directed=False)
    fl=np.array([l[f[0]] for f in q['F']]);return c,l,fl
if __name__=='__main__':
    for k,i in [('outfits',x) for x in ('male_casualsuit01','male_casualsuit02','male_casualsuit03','male_casualsuit04','male_casualsuit05','male_casualsuit06','male_elegantsuit01','female_casualsuit01','female_casualsuit02','female_elegantsuit01','female_sportsuit01','toigo_female_suit','toigo_halter_dress_midi','wdg_mycenaean_tunic','toigo_male_double-breasted_suit','male_worksuit01')]+[('shoes',x['id']) for x in CAT['shoes']]:
        it=item(k,i);q=prox(it['file'],PF if 'emale' in i or 'dress' in i else PM);c,l,fl=comps(q);print(i,c,it.get('tags'))
        for j in range(c):
            v=q['V'][l==j]/10;m=(fl==j).sum()
            if m>20:print('   ',j,'faces',m,'y %.2f..%.2f x %.2f z %.2f..%.2f'%(v[:,1].min(),v[:,1].max(),abs(v[:,0]).max(),v[:,2].min(),v[:,2].max()),'uv',q['uv'][np.concatenate([q['U'][z] for z in np.nonzero(fl==j)[0]])].min(0).round(2),q['uv'][np.concatenate([q['U'][z] for z in np.nonzero(fl==j)[0]])].max(0).round(2))
