from base import *
with P() as p:
  start(p,640,360)
  print(p.ev("""async()=>{const h=HW,x=h.x_,out=[],S=h.P,c=document.createElement('canvas');c.width=600;c.height=320;const o=c.getContext('2d'),B=x('B');
  h.S.money=1e9;
  for(const n of ['hwfBJg','hwfRLg','hwfSLg']){try{const g_=x(n)();let r;for(let t=0;t<900;t++){const k=g_.keys[Math.floor(Math.random()*g_.keys.length)].k;if(t%14===0)g_.press?.(k);r=g_.step?.(1/30);if(t%60===0)g_.draw(o);if(r!==void 0&&r!==null)break}out.push(n+' ok money '+h.S.money+' r='+r+' info:'+(typeof g_.info==='function'?g_.info():''))}catch(e){out.push(n+' ERR '+e.message)}}
  for(const n of ['hwfFg']){try{const g_=x(n)();let r;for(let t=0;t<900;t++){if(t%50===0)g_.press('a');B.b.a=t%3===0;r=g_.step(1/30);g_.draw(o);if(r!==void 0&&r!==null)break}out.push(n+' ok r='+r+' '+g_.info())}catch(e){out.push(n+' ERR '+e.message)}}
  // 크레인
  let sc=x('Sc');x('(globalThis.__sc=Sc,Sc=async G=>{globalThis.__g=G;let r;try{for(let t=0;t<2500;t++){if(t%60===0)G.press?.("a");r=G.step?.(1/30);if(t%100===0)G.draw?.(globalThis.__o);if(r!==void 0&&r!==null)break}}catch(e){globalThis.__e=e.message}return .92})');globalThis.__o=o;
  try{await x('hwfCr')().run();out.push('crane ok '+(globalThis.__e||''))}catch(e){out.push('crane '+e.message)}
  // 습격
  x('(globalThis.__act=hwxAct,hwxAct=async(L,t,l,f,q)=>{globalThis.__log=(globalThis.__log||"")+"|"+t+" x"+L.length;for(const p of L){S.p.set(p.x,p.y||S.p.y,p.z);if(q&&q.sub)q.sub();f&&f()}},hwxGo=async H=>{const b=hwfS().casino.b;oa(b)},Ci=async(a,t)=>{globalThis.__log+="|가기 "+t},Pi=async t=>{globalThis.__log+="|"+t},hwxEsc=async w=>{globalThis.__log+="|도주 "+w})');
  const H=x('HWH').find(k=>k.id==='casino');const m0=h.S.money;let done=0;const pr=x('hwfH')(H).then(()=>{done=1},e=>{done='ERR '+e.message});for(let i=0;i<60&&!done;i++){await R(2);await sl(60);if(i===25&&h.G.inside)x('xs')(true)}
  out.push('heist '+done+' +'+(h.S.money-m0)+' '+globalThis.__log);return [out.join('\\n'),h.G.errN]}"""))
