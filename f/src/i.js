/* ===== 가게 주인의 기억: 저장되고, 상황에 맞는 말만 한다 ===== */
var hwiS={t:0,o:null},hwiM=o=>{let m=(M.mem||={})[o.i];if(!m){let k=Object.keys(M.mem);if(k.length>400){let a=k.sort((a,b)=>(M.mem[a].d||0)-(M.mem[b].d||0)).slice(0,60);for(let q of a)delete M.mem[q]}m=M.mem[o.i]={n:0,d:0,x:0,b:0,k:[]}}return m};
/* 규칙을 위에서부터 보고, 처음 맞는 말을 고른다. 최근에 한 말은 건너뛴다 */
function hwiSay(o,m,c){let h=M.min/60|0,dd=M.day-(m.d||M.day),r=[
["rob",m.x>0&&m.x>=M.day-6,()=>m.x>=M.day-1?"…또 오셨네요. 이번엔 그냥 물건만 사 가세요, 제발.":"지난번 일, 아직 못 잊었습니다. 얌전히 보고 가세요."],
["blk",(g.blk||0)>.5,()=>"정전이라 카드가 안 돼요. 현금만 받을게요. 촛불 조심하시고요."],
["want",g.want>=2,()=>"밖에 경찰차가 잔뜩인데… 혹시 손님 때문은 아니죠?"],
["gun",(()=>{let w=ri();return ee[w]?.gun&&(S.aim||S.fireT>0)})(),()=>"그, 그거 내려놓고 말씀하세요."],
["hurt",(S.hp??100)<45,()=>"어디 다치셨어요? 병원부터 가셔야 할 것 같은데."],
["s2",M.s2?.done&&!m.k.includes("s2"),()=>M.s2.ends?.at(-1)==="C"?"정전 원인을 끝내 못 밝혔대요. 이상하죠?":"그 방송 봤어요. 불 켜 준 분 맞죠? 오늘은 제가 뭐라도 챙겨 드릴게요."],
["champ",M.flags.champ&&!m.k.includes("champ"),()=>"챔피언이 우리 가게에! 벽에 사인 하나만 해 주세요."],
["back",m.n>=3&&dd>=5,()=>`${dd}일 만이네요. 어디 멀리 다녀오셨어요?`],
["bus",m.b>=5&&!m.k.includes("bus"),()=>"많이 사 가신 분은 제가 얼굴로 외워요. 고맙습니다."],
["reg",m.n===10||m.n===25,()=>`이제 단골이라고 불러도 되죠? 벌써 ${m.n}번째예요.`],
["rain",g.rain>.5,()=>m.n>2?"비 오는데 또 와 주셨네요. 우산은 저기 꽂아 두세요.":"비 많이 오죠? 바닥 미끄러우니 조심하세요."],
["snow",(Se.snow||0)>.4,()=>"눈길에 오느라 고생하셨어요. 몸 좀 녹이고 가세요."],
["night",h>=23||h<5,()=>m.n>2?"이 시간에 또 오셨네요. 잠은 주무시는 거죠?":"늦은 시간이네요. 필요한 거 있으면 말씀하세요."],
["morn",h>=6&&h<10,()=>m.n>2?"일찍 나오셨네요. 늘 이 시간이시네.":"좋은 아침이에요."],
["car",g.own&&g.own.p.distanceTo(S.p)<22&&(ie[g.own.m]?.p||0)>25e7,()=>`밖에 ${ie[g.own.m].n}, 손님 차예요? 동네 애들이 다 구경하고 있어요.`],
["first",m.n<=1,()=>`어서 오세요. ${o.nm?o.nm+Zo(o.nm,"은","는"):"저희 가게는"} 처음이시죠?`],
["again",m.n>1&&dd<=1&&m.n<=4,()=>"어제도 오셨죠? 마음에 드셨나 봐요."],
["known",m.n>4,()=>"오셨어요? 늘 보던 걸로 보시면 되죠?"]];
 let q=r.filter(a=>a[1]),p=q.find(a=>!m.k.slice(-2).includes(a[0]))||q[0];if(!p)return;m.k.push(p[0]);m.k.length>8&&m.k.shift();Ot(c,p[2]())}
function hwiTick(e){let u=hwiS;if((u.t-=e)>0)return;u.t=.5;if(g.mode!=="foot"||g.track){u.o=null;return}
 if(!u.o){for(let o of Uo){if(!o.shop)continue;let[a,b]=Pn(o,S.p.x,S.p.z);if(Math.abs(a)<o.w/2-.3&&Math.abs(b)<o.d/2-.3&&Math.abs(S.p.y-o.y)<2.6){u.o=o;u.c=hwxClk(o);u.w=g.want;u.m=M.money;u.said=0;u.in=g.t;let m=hwiM(o);if(m.d!==M.day||g.t-(u.lt?.[o.i]||-999)>90)m.n++;(u.lt||={})[o.i]=g.t;break}}return}
 let o=u.o,m=hwiM(o),[a,b]=Pn(o,S.p.x,S.p.z);if(Math.abs(a)>o.w/2+1||Math.abs(b)>o.d/2+1.5){m.d=M.day;if(!M.cheat&&M.money<u.m)m.b++;u.o=null;return}
 u.c||=hwxClk(o);if(!u.said&&g.t-u.in>1.1&&u.c&&!g.talk&&!g.ui&&!S.hwo){u.said=1;hwiSay(o,m,u.c)}
 if(g.want>Math.max(u.w,.9)||u.c&&(u.c.dead||u.c.st==="down"))m.x=M.day,u.w=g.want}
/* ===== 차 조작: 방향지시등과 비상등 ===== */
function hwiCar(e){let c=g.mode==="car"&&g.car;if(!c||g.track){return}let k=(n,f)=>{if(ks[n]){if(!hwiS[n]){hwiS[n]=1;f()}}else hwiS[n]=0};if(g.ui||/INPUT|TEXTAREA/.test(document.activeElement?.tagName||""))return;
 k("Comma",()=>{c.sgn=c.sgn===-1?0:-1;c.sgh=c.h;V("tick")});k("Period",()=>{c.sgn=c.sgn===1?0:1;c.sgh=c.h;V("tick")});k("Semicolon",()=>{c.sgn=c.sgn===2?0:2;V("tick")});
 if(c.sgn){let on=g.t*1.5%1<.55;if(on!==hwiS.on){hwiS.on=on;V("tick",null,.25)}if(Math.abs(c.sgn)===1&&Math.abs(ke(c.h-c.sgh))>.9&&Math.abs(c.st)<.12)c.sgn=0}}
