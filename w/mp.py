from base import *
FAKE="""()=>{const bc=new BroadcastChannel('fk'),me=Math.random().toString(36).slice(2,12);window.claude={use:async n=>n!=='room'?null:{join:async name=>{const P=new Map([[me,{peer:me,by:null,isMe:true,sameTab:true,kind:'viewer',guest:false,presence:{},updatedAt:0}]]),H=new Set,C=new Set;let mine={};const fire=(j,l,u)=>{const c={peers:[...P.values()],joined:j,left:l,updated:u};H.forEach(f=>f(c))};const send=()=>setTimeout(()=>bc.postMessage(JSON.stringify({name,me,d:mine})),60+Math.random()*60);
bc.onmessage=e=>{const m=JSON.parse(e.data);if(m.name!==name||m.me===me)return;if(m.bye){const p=P.get(m.me);P.delete(m.me);p&&fire([],[p],[]);return}const old=P.get(m.me),p={peer:m.me,by:null,isMe:false,sameTab:false,kind:'viewer',guest:false,presence:m.d||{},updatedAt:Date.now()};P.set(m.me,p);fire(old?[]:[p],[],old?[p]:[]);if(!old)send()};
send();return {name,presence:async p=>{for(const k in p)p[k]===null?delete mine[k]:mine[k]=p[k];const s=JSON.stringify(mine).length;window.mxp=Math.max(window.mxp||0,s);send()},peers:()=>[...P.values()],onPeers:f=>{H.add(f);setTimeout(()=>f({peers:[...P.values()],joined:[...P.values()],left:[],updated:[]}),0);return()=>H.delete(f)},onConnection:f=>{setTimeout(()=>f(true),0);return()=>{}},connected:()=>true,leave:async()=>{bc.postMessage(JSON.stringify({name,me,bye:1}))}}}}}}"""
import time
with P() as p:
    start(p,900,506); p.ev(FAKE)
    a=p.pg; b=p.c.new_page()
    try:
        q=P.__new__(P); q.pg=b; q.c=p.c; q.err=[]; b.on('pageerror',lambda e:q.err.append(str(e)[:300])); start(q,900,506); q.ev(FAKE)
        for z in(p,q): z.ev("async()=>{HW.x_('hwuNm');HW.S.opt.nick='%s';await HW.x_('hwuJoin')('test1');return 1}"%('하늘' if z is p else '바다'))
        time.sleep(.6)
        def both(n):
            for i in range(n):
                p.ev("()=>R(10)"); q.ev("()=>R(10)"); time.sleep(.03)
        # q 걷기, p 옆에
        pos=p.ev("()=>[HW.P.p.x,HW.P.p.y,HW.P.p.z]")
        q.ev("async()=>{await go(%f,%f,%f);HW.x_('ks').KeyW=1}"%(pos[0]+3,pos[2]+4,pos[1]))
        both(20)
        J="()=>{const u=HW.x_('hwu');return [[...u.P.values()].map(p=>[p.n,p.m,p.d|0,p.st,p.sn.length,!!p.ped,!!p.car,p.ped&&p.ped.v]),u.log.map(l=>l.n+':'+l.s),HW.G.errN||0,window.mxp]}"
        print(p.ev(J)); print(q.ev(J))
        print('차이',p.ev("()=>{const w=[...HW.x_('hwu').P.values()][0];return [w.x,w.y,w.z]}"),q.ev("()=>[HW.P.p.x,HW.P.p.y,HW.P.p.z]"))
        q.ev("()=>{HW.x_('ks').KeyW=0;HW.x_('hwuSay')('안녕! 같이 달리자 <b>x</b>')}")
        both(8)
        pp=q.ev("()=>[HW.P.p.x,HW.P.p.z]")
        p.ev("async()=>{const f=[%f,%f];const h=HW;h.G.cine=(e,k)=>{k.position.set(f[0]+3,h.P.p.y+2,f[1]+4);k.up.set(0,1,0);k.lookAt(f[0],h.P.p.y+1.2,f[1])};await R(10);await shot();h.G.cine=null}"%tuple(pp)); p.shot('m0')
        q.ev("async()=>{await car('car_por');HW.G.car.on=true;HW.x_('ks').KeyW=1}")
        both(14); print('차',p.ev(J)[0])
        # 경주
        p.ev("()=>HW.x_('hwuRace')()"); both(4); print('초대',q.ev("()=>{const o=HW.x_('hwuOf')();if(o)HW.x_('hwuYes')(o);return o&&o.k}")); both(3); print('참가',p.ev("()=>document.querySelector('#hwu .o').textContent"))
        q.ev("()=>{HW.x_('ks').KeyW=0}"); p.ev("()=>HW.x_('hwuGo')()"); both(40)
        m0=q.ev("()=>HW.S.money")
        q.ev("async()=>{const R_=HW.x_('hwu').race;R_.t=60;await go(R_.x+5,R_.z);await R(20)}"); both(6)
        print('경주',q.ev("()=>{const r=HW.x_('hwu').race;return r&&[r.go,r.fin,r.t]}"),p.ev("()=>{const r=HW.x_('hwu').race;return [r&&r.go,r&&r.t,HW.x_('ht').ob]}"),q.ev("()=>HW.S.money")-m0)
        # 이상한 값
        p.ev("""()=>{const u=HW.x_('hwu');HW.x_('hwuPe')({left:[],joined:[{peer:'zz',sameTab:false,kind:'viewer',presence:{n:'<img src=x onerror=alert(1)>',s:{p:[1e99,'a',null],v:NaN,m:'x',t:5,q:[1,2],c:['__proto__','url(x)',5]},lk:{m:'../x',a:[1,2]},g:{i:'q',s:{}},rc:{id:7},co:5}},{peer:'z2',sameTab:false,kind:'viewer',presence:{s:{p:[HW.P.p.x+2,HW.P.p.y,HW.P.p.z],m:1,t:9,c:['car_nope','red',9,1]}}}],updated:[]})}"""); both(5); print('이상한 값',p.ev(J))
        q.ev("()=>HW.x_('hwuLeave')()"); both(4); print('나간 뒤',p.ev(J)[0],p.ev("()=>HW.x_('hwx'+'PS').length"))
        print('ERRq',q.err)
    finally: b.close()
