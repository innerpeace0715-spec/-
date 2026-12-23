// 과목 편성: 학기별 과목, 1·2로 나뉘는 공통과목, 글자 한도, 작성안을 과목에 맞추는 규칙
const Subjects = (() => {
  const TERMS = ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'], GRADES = [1, 2, 3];
  const label = t => t.length === 1 ? `${t}학년` : `${t[0]}학년 ${t[2]}학기`;
  // 두 과목을 합쳐 500자. 학기마다 절반인 250자(750바이트)를 기준으로 삼는다.
  const PAIR = /^(공통국어|공통수학|공통영어|한국사|통합사회|통합과학|과학탐구실험)([12])$/;
  const split = s => (s || '').split(',').map(x => x.trim()).filter(Boolean);
  const GROUPS = {
    국어: '공통국어1,공통국어2,화법과 언어,문학,독서 토론과 글쓰기,주제 탐구 독서,독서와 작문,언어생활 탐구,문학과 영상,문장론',
    수학: '공통수학1,공통수학2,미적분Ⅰ,미적분Ⅱ,확률과 통계,대수,기하,전문 수학,수학과제 탐구',
    영어: '공통영어1,공통영어2,영어Ⅰ,영어Ⅱ,영어 발표와 토론,영어 독해와 작문,심화 영어 독해와 작문,심화 영어Ⅰ,심화 영어Ⅱ',
    사회: '한국사1,한국사2,통합사회1,통합사회2,한국 사회의 이해,동아시아 역사 기행,사회와 문화,현대사회와 윤리,여행지리,법과 사회,윤리와 사상,기후변화와 지속가능한 세계,인문학과 윤리,금융과 경제생활,세계시민과 지리,사회과제연구,윤리문제 탐구,국제 관계의 이해,한국지리 탐구,사회문제 탐구',
    과학: '통합과학1,통합과학2,과학탐구실험1,과학탐구실험2,기후변화와 환경생태,물리학,화학,생명과학,지구과학,역학과 에너지,화학 반응의 세계,생물의 유전,지구시스템과학,고급 화학,고급 생명과학,전자기와 양자,물질과 에너지,세포와 물질대사,행성우주과학,고급 물리학,고급 지구과학,융합과학 탐구,과학의 역사와 문화,과학과제 연구,지구과학 실험',
    예체능: '체육1,체육2,스포츠 문화,스포츠 과학,스포츠 생활1,스포츠 생활2,미술,미술 창작,음악,음악 감상과 비평',
    교양: '일본어,중국어,심화 일본어,심화 중국어,인간과 경제활동,논리와 사고,소프트웨어와 생활,정보,진로와 직업,인간과 철학,인공지능 기초,인간과 심리,창의융합과제연구,창의적 문제 해결 연습,주제탐구기초(R&E),주제탐구심화(R&E),비판적 질문과 창의적 해결'
  };
  const FIXED = {
    '1-1': '공통국어1,공통수학1,공통영어1,한국사1,통합사회1,통합과학1,과학탐구실험1,체육1,미술,음악',
    '1-2': '공통국어2,공통수학2,공통영어2,한국사2,통합사회2,통합과학2,과학탐구실험2,체육2,미술 창작,음악 감상과 비평',
    '2-1': '스포츠 문화', '2-2': '스포츠 과학', '3-1': '스포츠 생활1', '3-2': '스포츠 생활2'
  };
  const BOTH = '화법과 언어,문학,독서 토론과 글쓰기,미적분Ⅰ,미적분Ⅱ,확률과 통계,영어Ⅰ,영어Ⅱ,영어 발표와 토론,한국 사회의 이해,동아시아 역사 기행,기후변화와 환경생태,문장론,인간과 경제활동,논리와 사고,소프트웨어와 생활';
  const EXTRA = '주제탐구기초(R&E),주제탐구심화(R&E),비판적 질문과 창의적 해결';
  const POOL = {
    '1-1': '일본어,중국어,' + EXTRA, '1-2': '심화 일본어,심화 중국어,' + EXTRA,
    '2-1': BOTH + ',주제 탐구 독서,대수,영어 독해와 작문,사회와 문화,현대사회와 윤리,여행지리,물리학,화학,생명과학,지구과학,정보,진로와 직업,인간과 철학,' + EXTRA,
    '2-2': BOTH + ',독서와 작문,기하,심화 영어 독해와 작문,법과 사회,윤리와 사상,기후변화와 지속가능한 세계,역학과 에너지,화학 반응의 세계,생물의 유전,지구시스템과학,고급 화학,고급 생명과학,인공지능 기초,인간과 심리,창의융합과제연구,' + EXTRA,
    '3-1': BOTH + ',언어생활 탐구,전문 수학,심화 영어Ⅰ,인문학과 윤리,금융과 경제생활,세계시민과 지리,사회과제연구,전자기와 양자,물질과 에너지,세포와 물질대사,행성우주과학,고급 물리학,고급 지구과학,융합과학 탐구',
    '3-2': BOTH + ',문학과 영상,수학과제 탐구,심화 영어Ⅱ,윤리문제 탐구,국제 관계의 이해,한국지리 탐구,사회문제 탐구,과학의 역사와 문화,과학과제 연구,지구과학 실험,창의적 문제 해결 연습'
  };
  const AREAS = [['자율·자치활동', 1500, /^(자율|자치)/], ['동아리활동', 1500, /^동아리/], ['진로활동', 1500, /^진로(활동)?$/], ['행동특성 및 종합의견', 900, /^(행동특성|행특)/]];
  const byName = {}; for (const [g, s] of Object.entries(GROUPS)) for (const n of split(s)) byName[n] = g;
  const norm = s => String(s || '').normalize('NFKC').replace(/[\s·ㆍ・]/g, '').replace(/II$/, '2').replace(/I$/, '1').toLowerCase();
  const group = n => byName[n] || (AREAS.some(a => a[0] === n) ? '창체' : '기타');
  const limit = n => PAIR.test(n) ? 750 : AREAS.find(a => a[0] === n)?.[1] || 1500;
  const base = n => (n.match(PAIR) || [])[1] || null;

  // saved: 앱에서 직접 고친 학기별 목록, mine: 처음에 채워 둘 선택과목
  const list = (t, saved, mine) => saved?.[t] || [...split(FIXED[t]), ...(mine?.[t] || [])];
  const pool = t => [...split(FIXED[t]), ...split(POOL[t])];
  function plan(g, saved, mine) {
    const slot = (t, name) => ({ term: t, name, limit: limit(name), group: group(name), base: base(name) });
    const sem = [1, 2].map(s => list(`${g}-${s}`, saved, mine).map(n => slot(`${g}-${s}`, n)));
    const pairs = [], done = new Set();
    for (const s of sem.flat()) if (s.base) {
      let p = pairs.find(x => x.base === s.base); if (!p) pairs.push(p = { base: s.base, group: s.group, halves: [] });
      p.halves.push(s); done.add(s);
    }
    pairs.forEach(p => p.halves.sort((a, b) => a.name.localeCompare(b.name)));
    return { grade: g, pairs, terms: sem.map(l => l.filter(s => !done.has(s))), areas: AREAS.map(([n]) => slot(String(g), n)) };
  }
  const slots = p => [...p.pairs.flatMap(x => x.halves), ...p.terms.flat(), ...p.areas];
  // 자유롭게 적은 과목 이름과 학기를 과목 칸에 맞춘다. 맞는 칸이 없으면 null
  function match(subject, term, plans) {
    const g = +String(term || '')[0], p = plans.find(x => x.grade === g); if (!p) return null;
    const all = slots(p), n = norm(subject), sem = (String(term).match(/(\d)학기/) || [])[1];
    const same = all.filter(s => norm(s.name) === n);
    if (same.length) return same.find(s => s.term[2] === sem) || same[0];
    const half = all.find(s => /\d$/.test(norm(s.name)) && norm(s.name).slice(0, -1) === n && s.term[2] === sem); if (half) return half;
    const a = AREAS.find(x => x[2].test(n)); return a ? p.areas.find(s => s.name === a[0]) : null;
  }
  // 3월에 학년이 바뀐다.
  const gradeNow = (entry, d = new Date()) => entry ? Math.min(3, Math.max(1, d.getFullYear() - (d.getMonth() < 2 ? 1 : 0) - entry + 1)) : 1;
  return { TERMS, GRADES, label, list, pool, plan, slots, match, group, limit, base, gradeNow, AREAS, GROUPS: Object.keys(GROUPS) };
})();
if (typeof module !== 'undefined') module.exports = Subjects;
