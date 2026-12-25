import sys;sys.path.insert(0,'/home/user/wt-int/w')
from base import *
D='/tmp/claude-0/s/410431808638/scratchpad/int/'
PRE="""const h=HW,x=h.x_,P=h.P;const b=x('is').filter(b=>b.t==='mansion').sort((a,c)=>Math.hypot(a.x-4503,a.z-9083)-Math.hypot(c.x-4503,c.z-9083))[0];
const loc=()=>x('Pn')(b,P.p.x,P.p.z).map(v=>+v.toFixed(2));const st=()=>'loc '+loc()+' y '+(P.p.y-b.y).toFixed(2)+' swim '+P.swim+' gr '+P.gr+' act ['+x('Cw').map(c=>c.k+':'+c.t).join('|')+'] auto '+!!P.auto+' ui '+!!h.G.ui;
const tp=async(lx,lz)=>{const q=x('me')(b,lx,lz);await go(q[0],q[1],b.y)};
const walk=async(lx,lz,n=400,tag='')=>{const o=[];for(let i=0;i<n;i++){const q=x('me')(b,lx,lz),dx=q[0]-P.p.x,dz=q[1]-P.p.z;if(Math.hypot(dx,dz)<.25)break;P.yaw=Math.atan2(dx,dz);kd('KeyW',1);await R(1);if(i%40===0)o.push(tag+' f'+i+' '+st())}kd('KeyW',0);await R(4);o.push(tag+' end '+st());return o};
const top=(lx,lz,H=34)=>{const q=x('me')(b,lx,lz);h.G.cine=(s,o)=>{o.position.set(q[0]+Math.sin(b.h)*H*.75,b.y+H,q[1]+Math.cos(b.h)*H*.75);o.lookAt(q[0],b.y+1,q[1])}};"""
with P() as p:
    start(p,800,450);p.ev(open('/home/user/wt-int/w/bot.js').read())
    def run(js):
        r=p.ev("async()=>{"+PRE+js+"}");print('\n'.join(r) if isinstance(r,list) else r,flush=True)
    def shot(n):p.pg.screenshot(path=D+n+'.png',timeout=120000)
    # 위에서 본 저택 마당
    run("await tp(13,20);top(-2,6,30);await R(30);await shot();return [st()]");shot('m_top')
    # 진입로 → 마당 → 계단 → 데크
    run("h.G.cine=null;await tp(13,20);let o=[st()];o.push(...await walk(13,9,300,'drive'));o.push(...await walk(-4,4.6,500,'yard'));o.push(...await walk(-7,4.6,200,'tostair'));P.pit=.2;await R(5);await shot();return o");shot('m_stair')
    run("let o=await walk(-7,6.95,300,'stair');await R(20);o.push('on deck '+st());await shot();return o");shot('m_deck')
    run("let o=[];const q=x('Hr').x;o.push('action '+x('Cw').map(c=>c.k+':'+c.t).join('|'));if(q){q();for(let i=0;i<8;i++){await R(30);o.push('t'+i+' '+st())}}await shot();return o");shot('m_swim')
    run("let o=[];const q=x('Hr').x;o.push('action '+x('Cw').map(c=>c.k+':'+c.t).join('|'));if(q){q();for(let i=0;i<6;i++){await R(30);o.push('t'+i+' '+st())}}return o")
    # 현관: 문 앞으로 걸어가 행동 확인
    run("let o=await walk(-3,5.0,400,'door');o.push('at door '+st());const q=x('Hr').x;o.push('door action '+x('Cw').map(c=>c.k+':'+c.t).join('|'));if(q){q();for(let i=0;i<8;i++){await R(30);o.push('t'+i+' inside '+(h.G.inside&&h.G.inside.kind)+' '+st())}}await shot();return o");shot('m_in')
