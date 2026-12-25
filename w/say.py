from base import *
import json
Q=["안녕하세요","이름이 뭐예요?","저는 민수예요","무슨 일 하세요?","왜요?","더 얘기해 주세요","병원이 어디예요?","네 찍어 주세요","오늘 날씨 어때요","지금 몇 시예요?","재개발 어떻게 생각하세요?","왜?","요즘 고민 있어요?","힘내세요 괜찮을 거예요","취미가 뭐예요?","저는 드론 날려요","돈 좀 빌려줘","돈 좀 줘","맛집 추천해 주세요","됐어요","양자역학에 대해 어떻게 생각해요?","고래가 하늘을 날았어","ㅋㅋㅋ","재밌는 소문 있어요?","제 차 어때요?","제가 누군지 알아요?","ㅎㅎ","바보 멍청이","미안해요","농담 하나 해 주세요","농담 하나 해 주세요","주유소 근처에 있나요","배고파서 식당 가고 싶어요","당신 npc죠?","사랑해요","안녕히 계세요 잘 가요"]
with P() as p:
    start(p)
    r=p.ev("""async(Q)=>{const h=HW,x=h.x_,o=[];for(let k=0;k<2;k++){const e=x('vs')(h.P.p.x+2+k,h.P.p.y,h.P.p.z,0,{});o.push('--- '+x('Q0')(e)+' '+JSON.stringify(x('hxvP')(e)).slice(0,200));for(const q of Q){let r=x('hxvR')(e,q);r=typeof r==='string'?r:r.t+' ['+Object.keys(r).join()+']';o.push(q+'  →  '+r)}}
    const e=x('vs')(h.P.p.x+2,h.P.p.y,h.P.p.z,0,{});for(const q of ["죽여버린다","씨발 꺼져","개새끼야","진짜 병신이네","돈 내놔"]){let r=x('hxvR')(e,q);o.push(q+' → '+(r.t||r)+' '+JSON.stringify(r))}return o}""",Q)
    print('\n'.join(r))
