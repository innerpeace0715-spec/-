/* ===== 정비소 전용 무늬 ===== */
var HWW={
"tune0":["지안모터스",[["휘날리는 체커기",48e5],["새벽 질주선",56e5],["지안 별무리",64e5]]],
"tune1":["한길카센터",[["청해파 물결",52e5],["조각보",68e5],["구름 두루마리",58e5]]],
"tune2":["명장정비",[["금 간 도자기",98e5],["접쇠 물결강",88e5],["리벳 장갑판",62e5]]],
"tune3":["바퀴와 엔진",[["맞물린 톱니",54e5],["빛나는 회로 기판",92e5],["푸른 번개",84e5]]],
"tune4":["네거리 카센터",[["도시 야경",86e5],["픽셀 위장",46e5],["안전 사선",38e5]]],
"tuneb0":["타이어 뱅크로드",[["타이어 자국",42e5],["모래 언덕",48e5],["진흙 랠리",44e5]]],
"tuneb1":["손세차 반짝",[["물방울",52e5],["비눗방울 무지개",96e5],["벚꽃잎",74e5]]],
"tuneb2":["오토랩 튜닝",[["네온 그리드",108e5],["홀로그램 조각",128e5],["은하수",138e5]]],
"tuneb3":["속도공방",[["불꽃",72e5],["용 비늘",94e5],["발톱 자국",58e5]]]};
var hwxWs={},hwxGs=null;{let i=12;for(let k in HWW)for(let w of HWW[k][1]){iy.push([w[0],w[1]]);hwxWs[i++]=k}}
var hwxGk=e=>e&&(e.t==="s_tune"||e.t==="s_tuneb")?e.t.slice(2)+(e.br%(e.t==="s_tune"?5:4)):null;
function hwxWI(e,g,l){let k=hwxGk(g),mk=ks=>({name:d=>iy[d][0]+(hwxWs[d]?` (${HWW[hwxWs[d]][0]})`:""),val:d=>d,has:d=>e.wraps.includes(d),got:d=>{e.wraps.includes(d)||e.wraps.push(d)}}),r=[];
 r.push();if(k){let L=Object.keys(hwxWs).filter(i=>hwxWs[i]===k).map(Number);r.push({t:`${HWW[k][0]} 전용 무늬`,d:"이 정비소에서만 그려 줍니다",r:hwxWs[e.wrap]===k?iy[e.wrap][0]:`${L.length}가지`,act:()=>l(`${HWW[k][0]} 전용 무늬`,"wrap",[0,...L],d=>iy[d][1],mk())})}
 r.push({t:"다른 정비소 전용 무늬 알아보기",d:"아홉 곳이 저마다 다른 무늬를 그립니다",act:()=>Lt({title:"정비소별 전용 무늬",sub:"누르면 가장 가까운 지점으로 길을 안내합니다",items:Object.keys(HWW).map(q=>({t:HWW[q][0],d:HWW[q][1].map(w=>w[0]).join(", "),act:()=>{let b_=null,d=1e18;for(let o of Nn)if(hwxGk(o)===q){let c=(o.x-S.p.x)**2+(o.z-S.p.z)**2;c<d&&(d=c,b_=o)}if(!b_)return ot("가까운 곳에 없습니다.");let o=ds(b_);_n({x:o.x,z:o.z,n:b_.nm});qt();ot(`${b_.nm}, 길 안내를 시작합니다.`)}}))})});return r}
