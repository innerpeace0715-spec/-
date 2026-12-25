"""들어가기 시험: 저택 진입로·수영장, 내 단독주택·저택, 남의 저택. 끝에 OK/FAIL 을 찍는다."""
from base import *
import sys,os
D=os.path.dirname(os.path.abspath(__file__))+'/'
PRE="""const h=HW,x=h.x_,P=h.P;const man=()=>x('is').filter(b=>b.t==='mansion').sort((a,c)=>Math.hypot(a.x-4503,a.z-9083)-Math.hypot(c.x-4503,c.z-9083))[0];let b=man();
const loc=()=>x('Pn')(b,P.p.x,P.p.z).map(v=>+v.toFixed(2));const acts=()=>x('Cw').map(c=>c.t).join('|');
const st=()=>'loc '+loc()+' y '+(P.p.y-b.y).toFixed(2)+' swim '+!!P.swim+' act ['+acts()+'] inside '+(h.G.inside&&h.G.inside.kind);
const tp=async(lx,lz)=>{const q=x('me')(b,lx,lz);await go(q[0],q[1],b.y);await R(8)};
const walk=async(lx,lz,n=400)=>{for(let i=0;i<n;i++){const q=x('me')(b,lx,lz),dx=q[0]-P.p.x,dz=q[1]-P.p.z;if(Math.hypot(dx,dz)<.25)break;P.yaw=Math.atan2(dx,dz);kd('KeyW',1);await R(1)}kd('KeyW',0);await R(4)};
const press=async(t,w=60)=>{await R(4);const i=x('Cw').findIndex(c=>c.t.includes(t));if(i<0)return 'NO ACTION '+t+' ['+acts()+']';x('Hr')[x('Cw')[i].k]();for(let k=0;k<w;k++){await R(6);await sl(60)}return 'pressed '+t};
const out=async()=>{if(h.G.inside){x('xs')(true);await R(20);await sl(200);await R(10)}};
const own=async k=>{await out();h.S.homes.includes(k)||h.S.homes.push(k);h.S.home=k;h.G.homeB={};b=x('qo')();const d=x('ds')(b);await go(d.x+Math.sin(b.h)*1.5,d.z+Math.cos(b.h)*1.5,d.y);await R(10)};"""
ok=1
def chk(name,cond,info):
    global ok;print(('OK   ' if cond else 'FAIL ')+name+' :: '+str(info)[:300],flush=True)
    if not cond:ok=0
with P() as p:
    start(p,800,450);p.ev(open(D+'bot.js').read())
    def run(js):return p.ev("async()=>{"+PRE+js+"}")
    def shot(n):p.pg.screenshot(path=D+n+'.png',timeout=120000)
    h0=run("return h.S.home")
    r=run("await tp(13,20);await walk(13,9,420);return [loc(),P.p.y-b.y]");chk('진입로로 마당에 올라간다',r[0][1]<9.6 and abs(r[1]-.05)<.1,r)
    r=run("await walk(-4,4.6,500);await walk(-7,4.6,200);await walk(-7,6.95,300);await R(10);return [loc(),P.p.y-b.y,acts()]");chk('계단으로 데크에 올라가면 들어가기가 뜬다',abs(r[1]-1.3)<.1 and '수영장에 들어가기' in r[2],r)
    r=run("const a=await press('수영장에 들어가기',40);await R(120);const L=loc();await shot();return [a,L,P.p.y-b.y,!!P.swim,acts()]");shot('ent_pool')
    run("P.yaw+=2.2;P.pit=.35;await R(40);await shot();return 1");shot('ent_pool2')
    chk('물에 들어가 머문다',r[3] and -12.6<r[1][0]<-1.4 and 7.4<r[1][1]<12.6 and '나오기' in r[4],r)
    r=run("kd('KeyD',1);await R(90);kd('KeyD',0);kd('KeyW',1);await R(120);kd('KeyW',0);await R(10);const L=loc();return [L,!!P.swim,P.p.y-b.y]");chk('헤엄쳐도 수영장 안에 있다',r[1] and -12.6<r[0][0]<-1.4 and 7.4<r[0][1]<12.6,r)
    r=run("const a=await press('수영장에서 나오기',40);await R(60);return [a,loc(),P.p.y-b.y,!!P.swim]");chk('나오면 데크 위다',(not r[3]) and abs(r[2]-1.3)<.15,r)
    r=run("await tp(-3,5.2);const a=await press('들어가기',50);const k=h.G.inside&&h.G.inside.kind;const sp=h.G.inside?h.G.inside.spots.map(s=>s.act).join(','):'';await R(60);await shot();return [a,k,sp,h.G.inside&&h.G.inside.kind]");shot('ent_mansion_other')
    chk('남의 저택은 집 내부로 들어가진다',r[1]=='home' and r[3]=='home',r)
    for k,nm in (('house','단독주택'),('mansion','저택')):
        r=run("await own('%s');const a0=acts();const a=await press('우리 집으로',50);const k1=h.G.inside&&h.G.inside.kind;await R(120);await sl(300);await R(60);const k2=h.G.inside&&h.G.inside.kind;const sp=h.G.inside?h.G.inside.spots.map(s=>s.act+':'+s.label).join(','):'';await shot();return [a0,a,k1,k2,sp]"%k);shot('ent_own_'+k)
        chk('내 '+nm+'에 들어가 머문다',r[2]=='own' and r[3]=='own',r)
        r=run("b=x('qo')();const I=h.G.inside;if(!I)return ['not inside'];const s=I.spots.find(s=>s.act==='exit');if(!s)return ['no exit spot'];const q=x('me')(b,s.lx,s.lz);P.p.x=q[0];P.p.z=q[1];await R(6);const a=await press('나가기',50);return [a,h.G.inside&&h.G.inside.kind,acts()]");chk('내 '+nm+'에서 나온다',r[0].startswith('pressed') and r[1] is None,r)
    run("await out();h.S.home='%s';h.G.homeB={};return 1"%h0)
print('ent.py',"ALL OK" if ok else "SOME FAILED")
