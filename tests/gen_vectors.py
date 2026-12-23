"""반복 규칙 정답지를 python-dateutil(독립 구현)로 만든다 → tests/vectors.json. JS와 Kotlin 구현을 같은 정답으로 검사한다."""
import json, random, datetime as D
from dateutil.rrule import rrule, DAILY, WEEKLY, MONTHLY, YEARLY, MO, TU, WE, TH, FR, SA, SU
WD=[SU,MO,TU,WE,TH,FR,SA]; random.seed(7); out=[]
sun=lambda d:(d.weekday()+1)%7
for n in range(600):
    s=D.date(2024,1,1)+D.timedelta(days=random.randrange(900)); f='DWMY'[n%4]; i=random.choice([1,1,1,2,3,5]); r={'f':f,'i':i}
    if n%37==0: s=D.date(2024,2,29)
    if n%41==0: s=D.date(2025,1,31)
    kw=dict(dtstart=D.datetime(s.year,s.month,s.day),interval=i)
    if f=='D': q=DAILY
    elif f=='W':
        q=WEEKLY; d=sorted(random.sample(range(7),random.randint(1,4))); r['d']=d; kw['byweekday']=[WD[x] for x in d]; kw['wkst']=SU
    elif f=='M':
        q=MONTHLY
        if random.random()<.5:
            k=(s.day-1)//7+1; k=-1 if k==5 or random.random()<.2 and s.day>24 else k
            r['n']=k; kw['byweekday']=WD[sun(s)](k)
        else: kw['bymonthday']=s.day
    else: q=YEARLY; kw['bymonth']=s.month; kw['bymonthday']=s.day
    if random.random()<.4:
        u=s+D.timedelta(days=random.randrange(0,800)); r['u']=u.isoformat(); kw['until']=D.datetime(u.year,u.month,u.day)
    a=s+D.timedelta(days=random.randrange(-60,1500)); b=a+D.timedelta(days=random.choice([0,6,41,400]))
    e=[x.date().isoformat() for x in rrule(q,**kw).between(D.datetime(a.year,a.month,a.day),D.datetime(b.year,b.month,b.day),inc=True)]
    out.append(dict(s=s.isoformat(),r=r,a=a.isoformat(),b=b.isoformat(),e=e))
json.dump({'recur':out},open('tests/vectors.json','w'),separators=(',',':'))
print(len(out),sum(len(x['e']) for x in out))
