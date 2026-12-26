// 마우스 끌기: 글자 고르기(가까운 줄·글자를 따라간다)와 화면 옮기기(빈 곳, 가운데 단추, Space를 누른 채).
// 브라우저의 기본 글자 선택은 쪽 위에 흩어 놓은 글자 조각 사이의 빈틈에 닿을 때마다 쪽 전체로 튄다. 그래서 직접 고른다.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** 낱낱의 글자 조각({x,y,w,h})을 한 줄씩 묶는다. 단이 나뉘거나 칸이 떨어져 있으면 다른 줄로 본다. */
export function toLines(items) {
  const lines = [];
  for (const it of [...items].sort((a, b) => a.x - b.x || a.y - b.y)) {
    let best = null, bo = 0.5;
    for (const l of lines) {
      const q = l.items[l.items.length - 1], h = Math.min(q.h, it.h), gap = it.x - l.x1;
      if (gap > Math.max(q.h, it.h) * 1.6 || gap < -h * 1.2) continue;
      const o = (Math.min(q.y + q.h, it.y + it.h) - Math.max(q.y, it.y)) / h;
      if (o > bo) { bo = o; best = l; }
    }
    if (best) { best.items.push(it); best.x1 = Math.max(best.x1, it.x + it.w); best.y0 = Math.min(best.y0, it.y); best.y1 = Math.max(best.y1, it.y + it.h); }
    else lines.push({ items: [it], x0: it.x, x1: it.x + it.w, y0: it.y, y1: it.y + it.h });
  }
  return lines;
}

/**
 * 줄들을 읽는 차례로 늘어놓는다. 좌우 단을 한 줄씩 번갈아 적은 쪽만 왼쪽 단을 끝까지 읽고 오른쪽 단으로 가게 바꾼다.
 * 표는 줄마다 읽는 것이 맞고, 이미 단 차례로 적힌 쪽은 손대지 않는다. 확실하지 않으면 적힌 차례를 따른다. 바꿀 것이 없으면 null.
 * @param at 조각 → 문서에 적힌 차례
 */
export function readOrder(lines, at) {
  if (lines.length < 6) return null;
  const from = (l) => { let m = Infinity; for (const i of l.items) m = Math.min(m, at.get(i)); return m; };
  lines = gutters(lines).map((l) => [from(l), l]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const order = new Map(lines.map((l, i) => [l, i])), cy = (l) => (l.y0 + l.y1) / 2, wd = (l) => l.x1 - l.x0;
  const med = (l) => l.sort((a, b) => a - b)[l.length >> 1], bySource = (a, b) => order.get(a) - order.get(b);
  const tall = med(lines.map((l) => l.y1 - l.y0));
  let split = false;
  const go = (ls, deep) => {
    if (ls.length < 6 || deep > 4) return ls;
    const h = med(ls.map((l) => l.y1 - l.y0)), grid = new Map();   // 높이마다 묶어 두고 나란한 줄을 찾는다
    for (const l of ls) { const k = Math.round(cy(l) / h); (grid.get(k) ?? grid.set(k, []).get(k)).push(l); }
    const near = new Map(), level = (c) => {
      let out = near.get(c); if (out) return out;
      near.set(c, out = []);
      for (let y = cy(c), k = Math.round(y / h), d = -1; d < 2; d++) for (const l of grid.get(k + d) ?? []) if (l !== c && Math.abs(cy(l) - y) < h * 0.5) out.push(l);
      return out;
    };
    // 사이 띠 후보: 넓은 줄들의 왼쪽 끝. 가장 많은 줄을 나누는 것을 고른다.
    let best = null;
    const tried = new Set();
    for (const w of ls) {
      if (wd(w) < h * 5) continue;
      const g = Math.round(w.x0 / (h * 0.5)); if (tried.has(g) || tried.size > 120) continue; tried.add(g);
      const x = w.x0 - h * 0.35, L = [], R = []; let X = [];
      for (const l of ls) (l.x1 <= x ? L : l.x0 >= x ? R : X).push(l);
      if (L.length < 3 || R.length < 3 || X.length > ls.length * 0.4 || (best && L.length + R.length <= best.n)) continue;
      // 가로지르는 줄이 거듭 옆 칸과 나란하면 단 사이에 낀 표의 줄이다: 그 줄의 칸은 모두 한데 묶는다
      const side = X.map(level).filter((b) => b.length), row = new Set(side.length >= 2 ? side.flat() : []);
      X = [...new Set([...X, ...row])];
      if (ls.length - X.length <= (best?.n ?? 5)) continue;
      // 가로지르는 줄(제목 등)로 위아래를 끊은 토막마다 두 단인지 본다
      const cuts = X.map(cy).sort((a, b) => a - b), bands = Array.from({ length: cuts.length + 1 }, () => ({ L: [], R: [] }));
      const band = (l) => { let a = 0, b = cuts.length; while (a < b) { const m = (a + b) >> 1; if (cuts[m] < cy(l)) a = m + 1; else b = m; } return bands[a]; };
      for (const l of L) if (!row.has(l)) band(l).L.push(l);
      for (const l of R) if (!row.has(l)) band(l).R.push(l);
      let n = 0;
      for (const b of bands) {
        b.head = []; b.foot = [];
        if (b.L.length < 3 || b.R.length < 3) continue;
        trim(b, h);
        b.two = columns(b.L, b.R, h);
        if (b.two) n += b.L.length + b.R.length;
      }
      if (n && (!best || n > best.n)) best = { n, X, bands };
    }
    if (!best) return ls;
    split = true;
    const out = [], X = [...best.X].sort((a, b) => (Math.abs(cy(a) - cy(b)) < h * 0.5 ? bySource(a, b) : cy(a) - cy(b)));
    best.bands.forEach((b, i) => {
      if (b.two) out.push(...b.head, ...go(b.L, deep + 1), ...go(b.R, deep + 1), ...b.foot);
      else out.push(...[...b.head, ...b.L, ...b.R, ...b.foot].sort(bySource));
      if (X[i]) out.push(X[i]);
    });
    return out;
  };
  /** 두 단의 위아래로 떨어져 홀로 있는 줄(머리말·쪽 번호)을 떼어 둔다. */
  function trim(b, h) {
    const all = [...b.L, ...b.R].sort((p, q) => cy(p) - cy(q)), drop = (l) => { b.L = b.L.filter((x) => x !== l); b.R = b.R.filter((x) => x !== l); };
    while (all.length > 6 && cy(all[1]) - cy(all[0]) > h * 2.2) { const l = all.shift(); b.head.push(l); drop(l); }
    while (all.length > 6 && cy(all.at(-1)) - cy(all.at(-2)) > h * 2.2) { const l = all.pop(); b.foot.unshift(l); drop(l); }
  }
  /** 같은 높이의 줄(나란한 보기 따위)을 한 가로줄로 묶는다. */
  function rowsOf(g, h) {
    const out = [];
    for (const l of [...g].sort((p, q) => cy(p) - cy(q) || p.x0 - q.x0)) {
      const r = out.at(-1);
      if (r && cy(l) - r.c < h * 0.5) { r.n++; if (l.x0 < r.x0) { r.x0 = l.x0; r.a = l; } if (l.x1 > r.x1) { r.x1 = l.x1; r.z = l; } } else out.push({ c: cy(l), n: 1, x0: l.x0, x1: l.x1, a: l, z: l });
    }
    return out;
  }
  /** 나란한 두 무리가 번갈아 적힌 두 단인가 */
  function columns(L, R, h) {
    if (L.length < 3 || R.length < 3) return false;
    const P = rowsOf(L, h), Q = rowsOf(R, h); if (P.length < 3 || Q.length < 3) return false;
    // 번갈아 적혀 있지 않으면 이미 단 차례다
    const l = new Set(L), seq = [...L, ...R].sort(bySource).map((x) => l.has(x)); let turns = 0;
    for (let i = 1; i < seq.length; i++) if (seq[i] !== seq[i - 1]) turns++;
    const top = Math.max(P[0].c, Q[0].c), end = Math.min(P.at(-1).c, Q.at(-1).c), shared = (g) => g.filter((r) => r.c >= top - h && r.c <= end + h).length;
    if (turns < 1.2 * Math.min(shared(P), shared(Q)) || turns < 4) return false;
    // 높이가 겹치고 사이가 벌어져 있는가
    const wide = (g) => Math.max(...g.map((r) => r.x1 - r.x0)), a = wide(P), b = wide(Q), gap = Math.min(...R.map((r) => r.x0)) - Math.max(...L.map((r) => r.x1));
    if (end - top < 0.4 * Math.min(P.at(-1).c - P[0].c, Q.at(-1).c - Q[0].c) || gap < h * 0.4) return false;
    if (Math.min(a, b) < h * 5) return false;
    // 문항이나 항목의 번호가 왼쪽을 다 돌고 오른쪽으로 이어진다
    if (follows(P, Q, /^[(\[<【]?\s*(\d{1,3})\s*(?:[.)\]>】번]|\s|$)/, "a", 2) || follows(P, Q, /(?:^|[\s.·…_])(\d{1,3})$/, "z", 5)) return true;
    if (gap > Math.max(h * 5, 0.55 * Math.min(a, b))) return false;   // 너무 멀면 성긴 표다
    const steps = (g) => { const s = []; for (let i = 1; i < g.length; i++) s.push(g[i].c - g[i - 1].c); return s; }, lead = (g) => med(steps(g));
    if (Math.max(lead(P), lead(Q)) > h * 3.2) return false;
    // 줄 높이가 서로 어긋난다: 표의 칸이면 나란하다
    const off = (g, o) => { const s = g.filter((r) => r.c >= top - h && r.c <= end + h); return s.filter((r) => !o.some((q) => Math.abs(q.c - r.c) < h * 0.2)).length / Math.max(1, s.length); };
    const loose = Math.min(off(P, Q), off(Q, P));
    if (Math.min(P.length, Q.length) >= 5 && loose > 0.35 && Math.min(a, b) >= h * 7) return true;
    // 글줄이 단 너비를 채우며 이어지는가
    const flow = (g, w, x0, x1) => { let run = 0, most = 0, full = 0; for (const r of g) { const f = x1(r) - x0(r) >= w - Math.max(w * 0.14, h * 3); full += f; run = f ? run + 1 : 0; most = Math.max(most, run); } return w < h * 9 ? 0 : most >= 4 && full >= g.length * 0.6 ? 2 : most >= 3 && full >= g.length * 0.45 ? 1 : 0; };   // 2 틀림없다, 1 그런 편이다
    const prose = (g, w) => {
      const one = flow(g, w, (r) => (r.n === 1 ? r.x0 : 0), (r) => (r.n === 1 ? r.x1 : 0)), more = g.filter((r) => r.n > 1);
      if (one === 2 || more.length < g.length * 0.6) return one;
      const part = (k) => { const v = Math.max(...more.map((r) => wd(r[k]))); return v < h * 11 ? 0 : flow(more, v, (r) => r[k].x0, (r) => r[k].x1); };   // 그 안이 다시 여러 단이다
      return Math.max(one, Math.min(part("a"), part("z")));
    };
    const p = prose(P, a), q = prose(Q, b), exam = quiz(P, a) && quiz(Q, b);
    // 줄이 촘촘히 붙어 길게 이어지면 들쑥날쑥해도 글이다(표는 줄 사이를 띄운다)
    const solid = (g, w) => w >= h * 14 && g.length >= 12 && g.every((r) => r.n === 1) && lead(g) <= h * 1.45 && med(g.map((r) => r.x1 - r.x0)) >= w * 0.65;
    if (exam || (solid(P, a) && solid(Q, b))) return true;
    if (p < 2 && q < 2 && !(p && q && P.length + Q.length >= 60)) return false;
    // 줄이 바뀐 칸이 섞인 표: 벌어진 틈(칸의 경계)이 좌우 같은 높이에서 거듭 나온다
    const starts = (g) => { const s = steps(g), base = [...s].sort((x, y) => x - y)[Math.floor(s.length * 0.2)]; return g.slice(1).filter((r, i) => s[i] > base * 1.2).map((r) => r.c); };
    const u = starts(P), v = starts(Q), both = u.filter((y) => v.some((z) => Math.abs(y - z) < h * 0.25)).length;
    if (both >= 3 && both >= 0.7 * Math.min(u.length, v.length)) return false;
    // 줄마다 짝이 맞는데 줄이 적거나 한쪽만 글줄이면 표다
    const pairs = P.length === Q.length && !off(P, Q);
    return p && q ? !pairs || P.length >= 12 : Math.min(P.length, Q.length) >= 8 && !pairs;
  }
  /** 두 단에 적힌 번호가 저마다 커지고, 오른쪽 번호가 왼쪽 번호에서 이어지는가 */
  function follows(P, Q, re, end, least) {
    const list = (g) => g.map((r) => re.exec(textOf(r[end]))?.[1]).filter(Boolean).map(Number);
    const p = list(P), q = list(Q), step = end === "z" ? [0, 99] : [1, 4], up = (v) => v.length >= least && v.filter((n, i) => i && (n - v[i - 1] < step[0] || n - v[i - 1] > step[1])).length <= v.length * 0.1;
    return up(p) && up(q) && p.at(-1) > p[0] && q.at(-1) > q[0] && med([...q]) > Math.max(...p) - (end === "z" ? 1 : 0) && q[0] >= p.at(-1) && q[0] - p.at(-1) <= (end === "z" ? Math.max(8, p.at(-1) - p[0]) : 4);
  }
  /** 시험지의 한 단인가: 단 너비를 채우는 물음 줄과, 한 줄에 여럿 놓인 보기가 섞여 있다. */
  function quiz(r, w) {
    const x = Math.min(...r.map((q) => q.x0));
    return w >= tall * 9 && r.filter((q) => q.n > 1).length >= 3 && r.filter((q) => q.n === 1 && q.x1 - q.x0 >= w * 0.7).length >= Math.max(4, r.length * 0.2) && r.filter((q) => q.x0 - x < tall * 3).length >= r.length * 0.8;
  }
  const out = go(lines, 0);
  return split ? out : null;
}
const textOf = (l) => [...l.items].sort((a, b) => a.x - b.x).map((i) => i.t ?? i.node?.data ?? "").join(" ").trim();

/** 단 사이가 좁아 한 줄로 묶인 줄들을 나눈다: 같은 자리에 빈틈이 있는 줄이 많으면 그 자리가 단 사이다. */
function gutters(lines) {
  for (let round = 0; round < 3; round++) {
    const gaps = [];
    for (const l of lines) {
      const it = [...l.items].sort((a, b) => a.x - b.x); let end = it[0].x + it[0].w;
      for (let i = 1; i < it.length; i++) { if (it[i].x - end > it[i].h * 0.45) gaps.push({ l, a: end, b: it[i].x }); end = Math.max(end, it[i].x + it[i].w); }
    }
    if (!gaps.length) return lines;
    // 이미 나뉘어 있는 이웃 줄 사이의 틈도 근거로 센다
    for (const l of lines) {
      let r = null; for (const o of lines) if (o.x0 > l.x1 && Math.min(o.y1, l.y1) - Math.max(o.y0, l.y0) > (l.y1 - l.y0) * 0.5 && (!r || o.x0 < r.x0)) r = o;
      if (r) gaps.push({ l: null, a: l.x1, b: r.x0 });
    }
    if (gaps.length < 5) return lines;
    let best = null;
    const tried = new Set();
    for (const g of gaps) {
      if (!g.l) continue;
      const x = (g.a + g.b) / 2, k = Math.round(x / 3); if (tried.has(k) || tried.size > 400) continue; tried.add(k);
      const at = gaps.filter((q) => q.a < x && q.b > x), own = new Set(at.filter((q) => q.l).map((q) => q.l));
      if (at.length < 5 || (best && at.length <= best.n)) continue;
      const across = lines.filter((l) => l.x0 < x && l.x1 > x && !own.has(l)).length;
      if (at.length < across * 2) continue;
      // 양쪽 모두 글줄다운 너비여야 단이다(줄 끝 낱말 앞의 빈틈이 우연히 겹친 것이 아니라)
      const mid = (f) => { const v = [...own].map(f).sort((p, q) => p - q); return v[v.length >> 1]; };
      if (mid((l) => Math.min(x - l.x0, l.x1 - x) / (l.y1 - l.y0)) > 7) best = { x, own, n: at.length };
    }
    if (!best) return lines;
    const part = (items) => ({ items, x0: Math.min(...items.map((i) => i.x)), x1: Math.max(...items.map((i) => i.x + i.w)), y0: Math.min(...items.map((i) => i.y)), y1: Math.max(...items.map((i) => i.y + i.h)) });
    lines = lines.flatMap((l) => (best.own.has(l) ? [part(l.items.filter((i) => i.x < best.x)), part(l.items.filter((i) => i.x >= best.x))] : [l]));
  }
  return lines;
}

/** 줄에서 가로로 가장 가까운 조각과 거리 */
function near(line, x) {
  let best = null, bd = Infinity;
  for (const it of line.items) {
    const d = x < it.x ? it.x - x : x > it.x + it.w ? x - it.x - it.w : 0;
    if (d < bd || (d === bd && best && Math.abs(x - it.x - it.w / 2) < Math.abs(x - best.x - best.w / 2))) { bd = d; best = it; }
  }
  return { it: best, dx: bd };
}

/** 가리킨 곳에 가장 알맞은 줄·조각. 단이 나뉜 쪽에서 옆 단으로 넘어가지 않고, 짧은 줄의 오른쪽 빈 곳은 그 줄의 끝으로 본다. */
export function pickLine(lines, x, y) {
  const all = lines.map((l) => {
    const { it, dx } = near(l, x), cy = it.y + it.h / 2;
    const dy = Math.max(0, Math.abs(y - cy) - it.h * 0.95);   // 줄 간격의 절반쯤까지는 그 줄로 친다
    return { l, it, dx, dy, c: Math.abs(y - cy) / it.h, cy, over: x >= l.x0 - it.h * 0.5 && x <= l.x1 + it.h * 0.5 };
  });
  if (!all.length) return null;
  const hit = all.filter((a) => a.over && !a.dy).sort((a, b) => a.c - b.c)[0];
  if (hit) return hit;
  const over = all.filter((a) => a.over);
  const up = over.filter((a) => a.cy <= y).sort((a, b) => b.cy - a.cy)[0], down = over.filter((a) => a.cy > y).sort((a, b) => a.cy - b.cy)[0];
  const sameColumn = (a) => {
    const col = [up, down].filter(Boolean);
    return !col.length || col.some((o) => Math.min(o.l.x1, a.l.x1) - Math.max(o.l.x0, a.l.x0) > (a.l.x1 - a.l.x0) * 0.3);
  };
  const row = all.filter((a) => !a.dy && sameColumn(a)).sort((a, b) => a.dx - b.dx || a.c - b.c)[0];
  if (row) return row;
  if (over.length) return over.sort((a, b) => a.dy - b.dy)[0];
  return all.sort((a, b) => a.dx + a.dy * 3 - b.dx - b.dy * 3)[0];
}

// 90도씩 돌아간 글자는 가로로 읽히는 방향으로 좌표를 돌려서 다룬다.
const TURN = { 0: (x, y) => [x, y], 90: (x, y) => [y, -x], 180: (x, y) => [-x, -y], 270: (x, y) => [-y, x] };
const turnRect = (f, l, t, r, b) => { const [ax, ay] = f(l, t), [bx, by] = f(r, b); return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) }; };
const isWord = (c) => /[\p{L}\p{N}_]/u.test(c ?? "");

/**
 * @param o { S, viewer, pagesEl, inset: 위쪽 막대 높이, onHand(p, e, q): 표시를 잡았으면 true, onTap(p, q, e): 끌지 않고 눌렀을 때, busy(): 다른 끌기 중인가 }
 */
export function installDrag(o) {
  const { S, viewer, pagesEl } = o;
  let mode = null, spin = 0, spaceHeld = false;

  // ───── 쪽의 글자 줄 ─────
  /** 쪽 안의 글자 조각 위치(쪽 왼쪽 위 기준 화면 픽셀). 확대나 글자 층이 바뀌면 다시 잰다. */
  function layout(p) {
    const tl = p.tl, key = tl ? `${tl.childElementCount}|${p.el.offsetWidth}` : "";
    if (!tl) return null;
    if (p.lay?.tl === tl && p.lay.key === key) return p.lay;
    const pr = p.el.getBoundingClientRect(), spans = [];
    for (const n of tl.querySelectorAll("span")) if (n.firstChild?.nodeType === 3 && n.textContent.trim()) spans.push(n);
    const votes = {};
    for (const n of spans) { const a = (((Math.round(parseFloat(/rotate\((-?[\d.]+)deg/.exec(n.style.transform)?.[1] ?? 0) / 90) * 90) % 360) + 360) % 360; n._a = a; votes[a] = (votes[a] ?? 0) + n.textContent.length; }
    const base = +(tl.dataset.mainRotation || 0);   // 돌아간 쪽: pdf.js가 글자 층을 통째로 돌려 놓는다
    const own = +(Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0), turn = (own + base) % 360, f = TURN[turn];
    const items = [];
    for (const n of spans) {
      if (n._a !== own) continue;
      const r = n.getBoundingClientRect();
      if (r.width < 0.5 || r.height < 0.5) continue;
      const it = turnRect(f, r.left - pr.left, r.top - pr.top, r.right - pr.left, r.bottom - pr.top);
      it.node = n.firstChild; it.len = n.textContent.trimEnd().length;
      if (it.len < n.textContent.length && turn === 0) it.w = Math.max(1, edge(it, it.len, pr, f) - it.x);   // 끝의 빈칸은 뺀다
      items.push(it);
    }
    return (p.lay = { tl, key, items, lines: toLines(items), f });
  }
  /** 글자 층의 조각들을 읽는 차례로 다시 놓는다. 두 단을 한 줄씩 번갈아 적은 PDF에서 옆 단이 함께 골라지지 않게. */
  function arrange(p) {
    const lay = layout(p), order = lay && lay.items.length < 6000 && readOrder(lay.lines, new Map(lay.items.map((it, i) => [it, i])));
    if (!order) return;
    const nodes = order.flatMap((l) => l.items.map((it) => it.node.parentNode));
    let ok = true;
    for (let i = 1; ok && i < nodes.length; i++) ok = !!(nodes[i - 1].compareDocumentPosition(nodes[i]) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (ok) return;   // 이미 그 차례로 적혀 있다
    p.tl.append(...nodes);
    p.lay = null;
  }
  /** 조각의 앞에서 n글자까지의 끝 위치 */
  function edge(it, n, pr, f) {
    if (n <= 0) return it.x;
    const g = document.createRange(); g.setStart(it.node, 0); g.setEnd(it.node, n);
    const r = g.getBoundingClientRect(), q = turnRect(f, r.left - pr.left, r.top - pr.top, r.right - pr.left, r.bottom - pr.top);
    return q.x + q.w;
  }
  function pageAt(x, y) {
    let best = null, bd = Infinity;
    for (const p of S.pages) {
      if (!p.tl) continue;
      const r = p.el.getBoundingClientRect(), d = Math.max(0, r.top - y, y - r.bottom);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  /** 화면 좌표에 가장 가까운 글자 자리. near=true면 글자 가까이일 때만(아니면 null). */
  function caretAt(x, y, onlyNear = false) {
    const p = pageAt(x, y), lay = p && layout(p);
    if (!lay?.lines.length) return null;
    const pr = p.el.getBoundingClientRect(), [px, py] = lay.f(x - pr.left, y - pr.top);
    const a = pickLine(lay.lines, px, py);
    if (!a) return null;
    if (onlyNear && (a.dx > Math.max(28, a.it.h * 1.8) || Math.abs(py - a.cy) > a.it.h * 0.95)) return null;
    let lo = 0, hi = a.it.len;
    while (lo < hi) { const m = (lo + hi) >> 1; if ((edge(a.it, m, pr, lay.f) + edge(a.it, m + 1, pr, lay.f)) / 2 < px) lo = m + 1; else hi = m; }
    return { node: a.it.node, off: lo, it: a.it, line: a.l, p };
  }
  const before = (a, b) => (a.node === b.node ? a.off <= b.off : !!(a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING));
  /** 두 번 누르면 낱말, 세 번 누르면 줄로 넓힌다. */
  function unit(c, kind) {
    if (kind === "char") return [c, c];
    const items = c.line.items;
    if (kind === "line") { const a = items[0], b = items[items.length - 1]; return [{ node: a.node, off: 0 }, { node: b.node, off: b.len }]; }
    let i = items.indexOf(c.it), j = i, s = c.off, e = c.off;
    const text = (k) => items[k].node.data.slice(0, items[k].len);
    if (!isWord(text(i)[s]) && s > 0 && isWord(text(i)[s - 1])) s--, e--;
    if (!isWord(text(i)[s])) return [{ node: c.node, off: s }, { node: c.node, off: Math.min(s + 1, items[i].len) }];
    for (;;) { while (s > 0 && isWord(text(i)[s - 1])) s--; const q = items[i - 1]; if (s > 0 || !q || items[i].x - q.x - q.w > q.h * 0.15 || !isWord(text(i - 1)[q.len - 1])) break; i--; s = q.len; }
    for (;;) { while (e < items[j].len && isWord(text(j)[e])) e++; const q = items[j + 1]; if (e < items[j].len || !q || q.x - items[j].x - items[j].w > q.h * 0.15 || !isWord(text(j + 1)[0])) break; j++; e = 0; }
    return [{ node: items[i].node, off: s }, { node: items[j].node, off: e }];
  }
  function setSel(a, b) { try { getSelection().setBaseAndExtent(a.node, a.off, b.node, b.off); } catch {} }
  function selectTo(x, y) {
    const c = caretAt(x, y);
    if (!c || !mode?.from || !mode.from[0].node.isConnected) return;
    const [f0, f1] = unit(c, mode.kind), [a0, a1] = mode.from;
    // 빨리 지나쳐 아직 글자 층이 없는 사이 쪽들도 고른 범위에 들도록 만든다
    const i0 = S.pages.findIndex((p) => p.tl?.contains(a0.node));
    if (i0 >= 0) for (let i = Math.min(i0, c.p.i) + 1; i < Math.max(i0, c.p.i) && i < i0 + 400; i++) if (!S.pages[i].tl) o.needText?.(S.pages[i]);
    if (before(a0, f0)) setSel(a0, before(f1, a1) ? a1 : f1); else setSel(a1, f0);
  }

  /** 고른 글자를 줄·띄어쓰기를 살려 글로 만든다(조각마다 줄이 바뀌지 않게). */
  function selectedText() {
    const sel = getSelection();
    if (!sel.rangeCount || sel.isCollapsed) return "";
    const g = sel.getRangeAt(0);
    let out = "", last = null;
    for (const p of S.pages) {
      if (!p.tl || !g.intersectsNode(p.tl)) continue;
      const lay = layout(p), info = new Map();
      lay.lines.forEach((l) => l.items.forEach((it) => info.set(it.node, { l, it })));
      const w = document.createTreeWalker(p.tl, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!g.intersectsNode(n)) continue;
        const t = n.data.slice(n === g.startContainer ? g.startOffset : 0, n === g.endContainer ? g.endOffset : undefined);
        if (!t) continue;
        const at = info.get(n);
        if (!at) { if (!t.trim()) { if (out && !/\s$/.test(out)) out += " "; } else out += t; continue; }
        if (last) {
          if (last.l !== at.l) out = out.replace(/[ \t]+$/, "") + (last.l && at.l && Math.abs(last.it.y - at.it.y) < at.it.h * 0.5 && last.p === p ? "\t" : "\n");
          else if (at.it.x - last.it.x - last.it.w > at.it.h * 0.18 && !/\s$/.test(out)) out += " ";
        }
        out += t; last = { ...at, p };
      }
    }
    return out.replace(/[ \t]+$/, "");
  }
  document.addEventListener("copy", (e) => {
    if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    const n = getSelection().anchorNode;
    if (!n || !pagesEl.contains(n)) return;
    const t = selectedText();
    if (t) { e.clipboardData.setData("text/plain", t); e.preventDefault(); }
  });

  // ───── 화면 옮기기 ─────
  function startPan(e, tap = null) {
    mode = { type: "pan", x: e.clientX, y: e.clientY, sl: viewer.scrollLeft, st: viewer.scrollTop, moved: false, track: [], tap, id: e.pointerId };
    viewer.classList.add("panning");
  }
  function glide(vx, vy) {
    let t = performance.now();
    let x = viewer.scrollLeft, y = viewer.scrollTop;
    const step = (now) => {
      const dt = Math.min(40, now - t); t = now;
      x += vx * dt; y += vy * dt;
      viewer.scrollLeft = x; viewer.scrollTop = y;
      const f = Math.pow(0.995, dt); vx *= f; vy *= f;
      const stuck = Math.abs(viewer.scrollTop - y) > 2 && Math.abs(viewer.scrollLeft - x) > 2;
      spin = Math.hypot(vx, vy) > 0.03 && !stuck ? requestAnimationFrame(step) : 0;
    };
    spin = requestAnimationFrame(step);
  }
  const stopGlide = () => { cancelAnimationFrame(spin); spin = 0; };
  viewer.addEventListener("wheel", stopGlide, { passive: true });

  /** 고르다가 화면 끝에 닿으면 저절로 넘긴다. */
  function edgeScroll() {
    if (mode?.type !== "text") return;
    const r = viewer.getBoundingClientRect(), { lx, ly } = mode, M = 26;
    const top = r.top + o.inset;
    const v = (d) => Math.sign(d) * Math.min(26, 2 + Math.abs(d) * 0.35);
    const dy = ly < top + M ? v(ly - top - M) : ly > r.bottom - M ? v(ly - r.bottom + M) : 0;
    const dx = lx < r.left + M ? v(lx - r.left - M) : lx > r.right - M ? v(lx - r.right + M) : 0;
    if (dx || dy) {
      const a = viewer.scrollTop, b = viewer.scrollLeft;
      viewer.scrollBy(dx, dy);
      if (viewer.scrollTop !== a || viewer.scrollLeft !== b) selectTo(lx, ly);
      mode.raf = requestAnimationFrame(edgeScroll);
    } else mode.raf = 0;
  }

  const onBar = (e) => e.target === viewer && (e.offsetX > viewer.clientWidth || e.offsetY > viewer.clientHeight);
  viewer.addEventListener("pointerdown", (e) => {
    if (!S.pages.length || onBar(e) || o.busy()) return;
    if (e.pointerType === "touch") {
      if (!o.fingerPan?.(e)) return;   // 손가락은 브라우저가 화면을 옮긴다. 펜을 쓰는 중의 그리기 도구에서만 직접 옮긴다.
      stopGlide(); e.preventDefault(); e.stopPropagation(); viewer.setPointerCapture(e.pointerId);
      return startPan(e);
    }
    stopGlide();
    const grab = e.button === 1 || (e.button === 0 && spaceHeld);
    if (!grab && (e.button !== 0 || S.tool !== "hand" || e.target.tagName === "TEXTAREA")) return;
    const ae = document.activeElement;
    if (/^(INPUT|TEXTAREA)$/.test(ae?.tagName) || ae?.isContentEditable) ae.blur();
    e.preventDefault(); e.stopPropagation();
    viewer.setPointerCapture(e.pointerId);
    if (grab) return startPan(e);
    const pg = e.target.closest?.(".page"), p = pg && S.pages[pg.dataset.i];
    const c = caretAt(e.clientX, e.clientY, true);
    // 여러 번 누르기: 두 번은 낱말, 세 번은 줄
    const now = performance.now(), again = last && now - last.t < 450 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 5;
    last = { t: now, x: e.clientX, y: e.clientY, n: again ? (last.n % 3) + 1 : 1 };
    if (p && o.onHand(p, e, !!c)) { getSelection().removeAllRanges(); return; }
    const tap = () => p && o.onTap(p, e);
    if (!c) { getSelection().removeAllRanges(); return startPan(e, tap); }
    const kind = ["char", "word", "line"][last.n - 1];
    const s = getSelection();
    if (e.shiftKey && s.anchorNode && pagesEl.contains(s.anchorNode)) {
      const a = { node: s.anchorNode, off: s.anchorOffset };
      mode = { type: "text", kind: "char", from: [a, a], moved: true };
      selectTo(e.clientX, e.clientY);
    } else {
      mode = { type: "text", kind, from: unit(c, kind), moved: false, tap };
      setSel(...mode.from);
    }
    Object.assign(mode, { lx: e.clientX, ly: e.clientY, x: e.clientX, y: e.clientY, raf: 0 });
    viewer.classList.add("selecting");
  }, true);
  let last = null;
  // 브라우저의 기본 선택·가운데 단추 스크롤이 끼어들지 않게 한다.
  viewer.addEventListener("mousedown", (e) => { if (mode || e.button === 1) e.preventDefault(); }, true);
  viewer.addEventListener("selectstart", (e) => { if (mode) e.preventDefault(); });
  viewer.addEventListener("dragstart", (e) => e.preventDefault());

  viewer.addEventListener("pointermove", (e) => {
    if (!mode) return hover(e);
    e.stopPropagation();
    if (!mode.moved && Math.hypot(e.clientX - mode.x, e.clientY - mode.y) < 3) return;
    if (mode.type === "pan") {
      mode.moved = true;
      viewer.scrollLeft = mode.sl - (e.clientX - mode.x); viewer.scrollTop = mode.st - (e.clientY - mode.y);
      mode.track.push([performance.now(), e.clientX, e.clientY]); if (mode.track.length > 6) mode.track.shift();
    } else {
      mode.moved = true; mode.lx = e.clientX; mode.ly = e.clientY;
      selectTo(e.clientX, e.clientY);
      if (!mode.raf) mode.raf = requestAnimationFrame(edgeScroll);
    }
  }, true);
  function end(e) {
    if (!mode) return;
    const m = mode; mode = null;
    e?.stopPropagation?.();
    cancelAnimationFrame(m.raf);
    viewer.classList.remove("panning", "selecting");
    if (e?.type !== "pointerup") return;
    if (!m.moved) return m.tap?.();
    if (m.type === "pan") {
      const t = m.track, a = t[0], b = t[t.length - 1];
      if (a && b && performance.now() - b[0] < 60 && b[0] > a[0]) { const vx = -(b[1] - a[1]) / (b[0] - a[0]), vy = -(b[2] - a[2]) / (b[0] - a[0]); if (Math.hypot(vx, vy) > 0.25) glide(clamp(vx, -6, 6), clamp(vy, -6, 6)); }
    }
  }
  viewer.addEventListener("scroll", () => { if (mode?.type === "text" && mode.moved && !mode.raf) selectTo(mode.lx, mode.ly); }, { passive: true });   // 고르면서 휠을 굴려도 따라온다
  // 손가락: 화면 옮기기와 길게 눌러 고르기는 브라우저에 맡기고, 살짝 누른 것만 받는다(링크·표시 고르기)
  viewer.addEventListener("click", (e) => { const pg = e.pointerType === "touch" && S.tool === "hand" && !o.busy() && e.target.closest?.(".page"), p = pg && S.pages[pg.dataset.i]; if (p) o.onTap(p, e); });
  viewer.addEventListener("pointerup", end, true);
  viewer.addEventListener("pointercancel", end, true);
  viewer.addEventListener("lostpointercapture", end);

  // 커서: 글자 가까이면 글자 고르기, 빈 곳이면 손
  let hv = 0;
  function hover(e) {
    if (hv || e.pointerType === "touch" || e.buttons) return;
    const { clientX: x, clientY: y, target } = e;
    hv = requestAnimationFrame(() => {
      hv = 0;
      if (mode) return;
      let c = "";
      if (S.pages.length && S.tool === "hand" && target.tagName !== "TEXTAREA") {
        const pg = target.closest?.(".page"), p = pg && S.pages[pg.dataset.i];
        c = (p && o.cursorAt(p, e)) || (caretAt(x, y, true) ? "text" : viewer.scrollHeight > viewer.clientHeight + 1 || viewer.scrollWidth > viewer.clientWidth + 1 ? "grab" : "default");
      }
      viewer.style.setProperty("--cur", c || "default");
    });
  }
  const typing = (e) => /^(INPUT|TEXTAREA|BUTTON|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable;
  window.addEventListener("keydown", (e) => {
    if (e.code !== "Space" || e.ctrlKey || e.altKey || e.metaKey || !S.pages.length || typing(e) || document.querySelector("dialog[open]")) return;
    e.preventDefault();
    if (!spaceHeld) { spaceHeld = true; document.body.classList.add("space"); }
  });
  const up = () => { spaceHeld = false; document.body.classList.remove("space"); };
  window.addEventListener("keyup", (e) => { if (e.code === "Space") up(); });
  window.addEventListener("blur", up);
  return { selectedText, arrange, cancel: () => end({}), panning: () => !!mode };
}
