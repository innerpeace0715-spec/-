// 빠른 추가: "내일 오후 3시 수학학원", "금요일 14:00-15:30 상담", "12/25 크리스마스"
import { dayNum, wday, ymd } from './time.js';
const WD = '일월화수목금토';

export function parseQuick(text, base, today) {
  let s = ' ' + text.trim() + ' ', day = base, min = null, end = null;
  const cut = (re, fn) => { const m = re.exec(s); if (!m || fn(m) === false) return false; s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); return true; };
  const t = ymd(today), valid = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= 31 && ymd(dayNum(y, m, d)).d === d;
  const near = (m, d) => { let y = t.y; if (dayNum(y, m, d) < today - 60) y++; if (!valid(y, m, d)) return false; day = dayNum(y, m, d); };

  cut(/\s(\d{4})[-./년]\s?(\d{1,2})[-./월]\s?(\d{1,2})일?(?=\s)/, m => (valid(+m[1], +m[2], +m[3]) ? void (day = dayNum(+m[1], +m[2], +m[3])) : false))
    || cut(/\s(\d{1,2})월\s?(\d{1,2})일(?:에)?(?=\s)/, m => near(+m[1], +m[2]))
    || cut(/\s(\d{1,2})\/(\d{1,2})(?=\s)/, m => near(+m[1], +m[2]))
    || cut(/\s(오늘|내일모레|내일|모레|글피)(?=\s)/, m => void (day = today + { 오늘: 0, 내일: 1, 모레: 2, 내일모레: 2, 글피: 3 }[m[1]]))
    || cut(/\s(?:(이번|다음|다다음)\s?주\s?)?([일월화수목금토])요일(?:에)?(?=\s)/, m => {
      const w = WD.indexOf(m[2]);
      // 한국식으로 한 주는 월요일에 시작한다
      if (m[1]) day = today - ((wday(today) + 6) % 7) + { 이번: 0, 다음: 7, 다다음: 14 }[m[1]] + ((w + 6) % 7);
      else day = today + ((w - wday(today) + 7) % 7);
    })
    || cut(/(?<!\d월)\s(\d{1,2})일(?:에)?(?=\s)(?!\s(?:이내|전|후|뒤|간|동안|연속|만에|째|차))/, m => { const b = ymd(base); return valid(b.y, b.m, +m[1]) ? void (day = dayNum(b.y, b.m, +m[1])) : false; });

  const AP = '(오전|오후|아침|낮|저녁|밤|새벽)?\\s?', H = '(?:(\\d{1,2}):(\\d{2})|(\\d{1,2})시(?:\\s?(\\d{1,2})분|\\s?(반))?)';
  const clock = (ap, h, mi, prev) => {
    h = +h; mi = +mi || 0; if (h > 24 || mi > 59) return null;
    if (/오후|낮|저녁|밤/.test(ap || '') && h < 12) { if (!(ap === '낮' && h === 11)) h += 12; }
    else if (/밤/.test(ap || '') && h === 12) h = 24;
    else if (/오전|아침|새벽/.test(ap || '') && h === 12) h = 0;
    else if (!ap && prev != null) { if (h < 12 && h * 60 + mi <= prev) h += 12; }
    return h * 60 + mi;
  };
  cut(new RegExp('\\s' + AP + H + '(?:\\s?[-~]\\s?' + AP + H + ')?(?:부터|에)?(?=\\s)'), m => {
    const colon = m[2] != null; let a = clock(m[1], m[2] ?? m[4], colon ? m[3] : m[6] ? 30 : m[5]);
    if (a == null) return false;
    // "3시"처럼 오전/오후가 없으면 1~6시는 오후로 본다 ("14:00", "03:00" 처럼 숫자로 쓴 시각은 그대로)
    if (!m[1] && !colon && a >= 60 && a < 420) a += 720;
    if (a >= 1440) { a -= 1440; day++; }
    min = a;
    if (m[8] != null || m[10] != null) { const b = clock(m[7], m[8] ?? m[10], m[8] != null ? m[9] : m[12] ? 30 : m[11], a); if (b != null && b > a && b < 1440) end = b;
      else { const n = clock(m[7], m[8] ?? m[10], m[8] != null ? m[9] : m[12] ? 30 : m[11]); if (n != null && n < a && n + 1440 - a <= 720) end = n + 1440; } } // 밤 11시-1시: 다음 날에 끝난다
  });
  const title = s.replace(/\s+/g, ' ').trim();
  return { title: title || text.trim(), day, min, end };
}
