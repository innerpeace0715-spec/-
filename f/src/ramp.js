/* ===== 고속도로 나들목과 분기점 =====
 layout.json 에 적힌 마디 묶음: icg 같은 나들목, icj 분기점의 가지 쪽 마디, icn 본선에서 램프가 갈라지는 마디, em 나들목 사이 본선, nt 요금소 없는 고가 연결로 */
var hxrG={},hxrJ={},hxrOne={},hxrIc=new Set,hxrEm=new Set,hxrNt=new Set;
function hxrSet(Z){Object.assign(hxrG,Z.icg||{});Object.assign(hxrJ,Z.icj||{});for(let i of Z.icn||[])hxrIc.add(i);for(let i of Z.em||[])hxrEm.add(i);for(let i of Z.nt||[])hxrNt.add(i);for(let i of Z.icn||[])hxrOne[hxrG[i]]??=i}
/* 본선 가운데 분리대는 램프가 갈라지는 곳에서도 끊기지 않는다 */
var hxrA=(f,h)=>f.thA&&hxrIc.has(f.a)?0:h,hxrB=(f,u)=>f.thB&&hxrIc.has(f.b)?f.len:u,hxrH=n=>{let a=mn[n].find(q=>q.e.c===3);if(a)return a.e;let i=hxrOne[hxrG[n]];return mn[i].find(q=>q.e.c===3).e};
