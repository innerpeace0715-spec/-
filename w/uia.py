from base import *
import sys,time
W,H=(int(sys.argv[1]),int(sys.argv[2]));T=sys.argv[3];only=sys.argv[4] if len(sys.argv)>4 else '0123456'
with P() as p:
  if '0' in only:p.dpr(W,H,1);p.load();time.sleep(1.2);p.shot(T+'0');print(0,flush=True)
  start(p,W,H);p.ev("()=>{HW.G.q=.5;HW.G.hold=true}");p.ev(open('bot.js').read())
  def do(n,js):
    if n not in only:return
    try:p.ev("async()=>{"+js+";HW.G.noR=false;await R(2);HW.G.noR=true;await sl(500)}");p.shot(T+n);print(n,flush=True)
    except Exception as e:print(n,str(e)[:400],flush=True)
  do('1',"const h=HW,x=h.x_;const c=await car('car_sed');c.v.set(Math.sin(c.h)*20,0,Math.cos(c.h)*20);await R(30);h.G.want=2.2;x('An')(35e4,'work','시험',!1);x('ot')('정비소에 도착했습니다.');x('ht').ob='항구로 가세요';x('ht').sub='남은 거리 420m'")
  p.ev("async()=>{if(HW.G.mode==='car')await foot()}")
  do('2',"HW.x_('Lt')({title:'정비소',sub:'해원 모터스 · 세단',items:[{h:'손보기'},{t:'엔진',d:'출력을 높입니다',r:'320만원'},{t:'타이어',d:'접지력이 달라집니다',r:'140만원'},{t:'도색',sw:'#c8281e',r:'24만원'},{h:'그 밖에'},{t:'수리',r:'무료',off:1},{t:'나가기'}],pane:()=>'<h3>세단</h3><p>차분한 가족용 차입니다.</p>'+HW.x_('mc')([['최고속',.6,'241',.72],['접지력',.5,'1.65g'],['가속',.4,'6.1초',.6]])});await sl(500);kd('ArrowDown',1);await R(2);kd('ArrowDown',0);await R(2)")
  do('3',"HW.x_('qt')();const x=HW.x_;for(const k of ['k2','awm','g17'])x('Pe')()[k]=90;x('hxwO')()")
  do('4',"document.querySelector('#arm .x')?.click();await sl(100);HW.x_('Yo')('jian','오늘 저녁에 시간 있어? 보여 주고 싶은 차가 있는데.',{ch:['있어. 어디로 갈까?','오늘은 바빠.','무슨 차인데?']});await R(4);const q=HW.x_('Xe');q.n=q.t.length;HW.x_('GL')()")
