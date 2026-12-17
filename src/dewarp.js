// 휘어진 책 사진 펴기(글자 인식 전처리).
// 책을 펼쳐 찍으면 가운데(제본)로 갈수록 글줄이 휘어 글자 인식기가 줄을 잘못 나눈다.
// 그림을 세로 띠 여러 개로 나누고, 이웃한 띠끼리 글줄 높이(가로 방향 글자 농도)가 어긋난 만큼을 찾아
// 띠마다·높이마다 위아래로 얼마나 밀렸는지 지도를 만든 뒤, 그만큼 되돌려 글줄을 곧게 편다.
// 같이 그림자·종이 색 차이도 고르게 펴서(배경 나누기) 제본 쪽 어두운 부분의 글자도 또렷하게 한다.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** 캔버스를 회색 값 배열로(배경 밝기로 나눠 그림자를 없앤 값). */
function flatGray(cv, info) {
  const { width: w, height: h } = cv;
  const d = cv.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) / 256;
  // 배경(종이) 밝기: 칸마다 밝은 쪽 값(글자는 어두우므로 빠진다)을 잡고 부드럽게 이어 붙인다.
  const cs = Math.max(8, Math.round(Math.max(w, h) / 60));
  const cw = Math.ceil(w / cs), ch = Math.ceil(h / cs);
  const bg = new Float32Array(cw * ch);
  const tmp = [];
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    tmp.length = 0;
    const y1 = Math.min(h, (cy + 1) * cs), x1 = Math.min(w, (cx + 1) * cs);
    for (let y = cy * cs; y < y1; y += 2) for (let x = cx * cs; x < x1; x += 2) tmp.push(g[y * w + x]);
    tmp.sort((a, b) => a - b);
    bg[cy * cw + cx] = tmp[Math.floor(tmp.length * 0.9)] ?? 255;   // 위쪽 10%: 종이
  }
  // 칸끼리 한 번 더 이웃 최댓값·평균으로 글자가 많던 칸을 메운다.
  const bg2 = new Float32Array(bg.length);
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    let m = 0, s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= cw || y >= ch) continue;
      const v = bg[y * cw + x]; m = Math.max(m, v); s += v; n++;
    }
    bg2[cy * cw + cx] = (m + s / n) / 2;
  }
  if (info) Object.assign(info, { bg2, cs, cw, ch });
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = clamp((y + 0.5) / cs - 0.5, 0, ch - 1), y0 = Math.floor(fy), y1 = Math.min(ch - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = clamp((x + 0.5) / cs - 0.5, 0, cw - 1), x0 = Math.floor(fx), x1 = Math.min(cw - 1, x0 + 1), tx = fx - x0;
      const b = (bg2[y0 * cw + x0] * (1 - tx) + bg2[y0 * cw + x1] * tx) * (1 - ty) + (bg2[y1 * cw + x0] * (1 - tx) + bg2[y1 * cw + x1] * tx) * ty;
      out[y * w + x] = clamp((g[y * w + x] / Math.max(b, 24)) * 255, 0, 255);
    }
  }
  return out;
}

/** 줄 간격(글줄 하나의 높이 주기)을 자기상관으로 구한다. 못 찾으면 0. */
function linePeriod(prof) {
  const n = prof.length;
  let mean = 0;
  for (const v of prof) mean += v;
  mean /= n;
  const z = prof.map((v) => v - mean);
  let e0 = 0;
  for (const v of z) e0 += v * v;
  if (e0 <= 0) return 0;
  const maxLag = Math.min(Math.floor(n / 4), 400);
  const ac = new Float32Array(maxLag + 1);
  for (let lag = 4; lag <= maxLag; lag++) {
    let s = 0;
    for (let i = 0; i + lag < n; i++) s += z[i] * z[i + lag];
    ac[lag] = s / e0;
  }
  // 처음으로 0 아래로 내려갔다가 다시 올라온 봉우리
  let lag = 4;
  while (lag < maxLag && ac[lag] > 0) lag++;
  let best = 0, bestV = 0.08;
  for (; lag < maxLag; lag++) if (ac[lag] > bestV && ac[lag] >= ac[lag - 1] && ac[lag] >= ac[lag + 1]) { best = lag; bestV = ac[lag]; break; }
  return best;
}

/** a와 b를 k만큼 어긋나게 겹쳤을 때 닮은 정도(정규화 상관). b[y + k] ~ a[y] */
function ncc(a, b, y0, y1, k) {
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0;
  for (let y = y0; y < y1; y++) {
    const yb = y + k;
    if (yb < 0 || yb >= b.length) continue;
    const va = a[y], vb = b[yb];
    sa += va; sb += vb; saa += va * va; sbb += vb * vb; sab += va * vb; n++;
  }
  if (n < 4) return -1;
  const cov = sab - (sa * sb) / n, va = saa - (sa * sa) / n, vb = sbb - (sb * sb) / n;
  return va > 1e-6 && vb > 1e-6 ? cov / Math.sqrt(va * vb) : -1;
}

/**
 * 그림을 작게 줄여 글줄 간격과 휜 정도를 잰다(빠르다). 펴기·배율 정하기에 함께 쓴다.
 * @returns {{A: number, L: number, bend: number, field: object | null}}
 *   A: 분석 배율, L: 원래 그림 기준 줄 간격(못 찾으면 0), bend: 원래 그림 기준 휜 정도, field: 펼 만큼 휘었으면 펴기 정보
 */
export function analyze(cv) {
  const W = cv.width, H = cv.height;
  if (W < 200 || H < 200) return { A: 1, L: 0, bend: 0, field: null };
  const A = Math.min(1, 1100 / Math.max(W, H));
  const aw = Math.max(1, Math.round(W * A)), ah = Math.max(1, Math.round(H * A));
  const small = document.createElement("canvas");
  small.width = aw; small.height = ah;
  const sctx = small.getContext("2d", { willReadFrequently: true });
  sctx.fillStyle = "#fff"; sctx.fillRect(0, 0, aw, ah);
  sctx.drawImage(cv, 0, 0, aw, ah);
  const bgInfo = {};
  const g = flatGray(small, bgInfo);
  // 글자 농도(0~1)
  const ink = new Float32Array(aw * ah);
  for (let i = 0; i < ink.length; i++) ink[i] = clamp((200 - g[i]) / 140, 0, 1);

  const S = clamp(Math.round(aw / 45), 10, 28);   // 세로 띠 수
  const sw = aw / S;
  const prof = [];
  for (let s = 0; s < S; s++) {
    const x0 = Math.floor(s * sw), x1 = Math.floor((s + 1) * sw);
    const p = new Float32Array(ah);
    for (let y = 0; y < ah; y++) { let t = 0; for (let x = x0; x < x1; x++) t += ink[y * aw + x]; p[y] = t; }
    const q = new Float32Array(ah);
    for (let y = 0; y < ah; y++) q[y] = (p[Math.max(0, y - 1)] + 2 * p[y] + p[Math.min(ah - 1, y + 1)]) / 4;
    prof.push(q);
  }
  // 줄 간격: 좁은 띠마다 따로 재서 가운데 값을 쓴다(글이 조금 기울어도 넓게 더하면 줄이 뭉개져 두세 배로 잘못 잰다).
  const total = prof.map((p) => p.reduce((a, b) => a + b, 0));
  const busy = [...total].sort((a, b) => b - a)[Math.floor(S / 4)] || 0;
  const Ls = [];
  let tried = 0;
  for (let s = 0; s < S; s++) if (total[s] > busy * 0.3) { tried++; const l = linePeriod(prof[s]); if (l) Ls.push(l); }
  Ls.sort((a, b) => a - b);
  let L = Ls.length >= 3 ? Ls[Math.floor(Ls.length / 2)] : 0;
  // 글줄이라면 띠 대부분이 같은 간격을 낸다. 제각각이면(사진·그림) 글이 아니다.
  if (L && Ls.filter((l) => Math.abs(l - L) <= L * 0.15).length < tried * 0.5) L = 0;
  // 가운데 쪽 띠를 모두 더한 것이 비슷하게 나오면 그것을 쓴다(잡음이 적다).
  const mid = new Float32Array(ah);
  for (let s = Math.floor(S * 0.2); s < Math.ceil(S * 0.8); s++) for (let y = 0; y < ah; y++) mid[y] += prof[s][y];
  const Lm = linePeriod(mid);
  if (L && Lm && Math.abs(Lm - L) < L * 0.15) L = Lm;   // 띠들이 합의한 간격이 없으면 글이 아닌 것으로 본다
  if (!L || L < 5) return { A, L: 0, bend: 0, field: null };
  const K = Math.max(2, Math.floor(L * 0.45));     // 이웃 띠 사이에서 찾을 최대 어긋남(다음 줄로 건너뛰지 않게)
  const step = Math.max(3, Math.round(L / 2));      // 높이 방향 표본 간격
  const win = Math.round(L * 1.6);                  // 비교할 창의 절반 높이
  const NY = Math.ceil(ah / step) + 1;
  const ys = Array.from({ length: NY }, (_, i) => Math.min(ah - 1, i * step));
  const energy = (p, y0, y1) => { let t = 0; for (let y = Math.max(0, y0); y < Math.min(p.length, y1); y++) t += p[y]; return t; };
  const minInk = sw * L * 0.04;
  // 이웃 띠 s→s+1의 어긋남 k[s][i] (띠 s의 높이 ys[i] 기준). 모르면 NaN.
  const kk = [], okRate = [];
  for (let s = 0; s + 1 < S; s++) {
    const a = prof[s], b = prof[s + 1], row = new Float32Array(NY);
    let ok = 0;
    for (let i = 0; i < NY; i++) {
      const y0 = ys[i] - win, y1 = ys[i] + win;
      if (energy(a, y0, y1) < minInk * 2 || energy(b, y0, y1) < minInk * 2) { row[i] = NaN; continue; }
      let best = -2, bk = 0;
      const c = [];
      for (let k = -K; k <= K; k++) { const v = ncc(a, b, Math.max(0, y0), Math.min(ah, y1), k); c.push(v); if (v > best) { best = v; bk = k; } }
      if (best < 0.35) { row[i] = NaN; continue; }
      const j = bk + K, l = c[j - 1], r = c[j + 1];
      const den = l !== undefined && r !== undefined ? l - 2 * c[j] + r : 0;
      row[i] = bk + (den < 0 ? clamp((0.5 * (l - r)) / den, -0.5, 0.5) : 0);
      ok++;
    }
    okRate.push(ok / NY);
    fillGaps(row);
    kk.push(row);
  }
  // 가장자리(제본 쪽) 띠는 글자가 적어 어긋남을 못 찾는 일이 많다. 그럴 땐 안쪽 띠의 기울기 변화를 그대로 이어 간다
  // (책 면은 제본으로 갈수록 더 가파르게 휜다).
  const extend = (s, n1, n2) => {
    for (let i = 0; i < NY; i++) kk[s][i] = clamp(2 * kk[n1][i] - kk[n2][i], -K, K);
  };
  // 이어 가는 것은 잰 띠 바로 옆 두 칸까지만(그 너머는 여백·책상이라 지어낸 휨이 커질 뿐이다).
  const measured = okRate.map((r) => r >= 0.15), solid = measured.slice(), run = new Int8Array(kk.length);
  for (let s = 2; s < kk.length; s++) if (!solid[s] && solid[s - 1] && solid[s - 2] && run[s - 1] < 2) { extend(s, s - 1, s - 2); solid[s] = true; run[s] = run[s - 1] + 1; }
  run.fill(0);
  for (let s = kk.length - 3; s >= 0; s--) if (!solid[s] && solid[s + 1] && solid[s + 2] && run[s + 1] < 2) { extend(s, s + 1, s + 2); solid[s] = true; run[s] = run[s + 1] + 1; }

  // 가운데 띠를 기준(0)으로 양옆으로 쌓아 간다: D[s][i] = 기준 높이 ys[i]의 글줄이 띠 s에서 있는 높이 - ys[i]
  const c0 = Math.floor(S / 2);
  const D = Array.from({ length: S }, () => new Float32Array(NY));
  const at = (row, y) => { const f = clamp(y / step, 0, NY - 1), i = Math.floor(f), j = Math.min(NY - 1, i + 1); return row[i] * (1 - (f - i)) + row[j] * (f - i); };
  for (let s = c0 + 1; s < S; s++) for (let i = 0; i < NY; i++) { const y = ys[i] + D[s - 1][i]; D[s][i] = D[s - 1][i] + (at(kk[s - 1], y) || 0); }
  for (let s = c0 - 1; s >= 0; s--) for (let i = 0; i < NY; i++) { const y = ys[i] + D[s + 1][i]; D[s][i] = D[s + 1][i] - (at(kk[s], y) || 0); }
  // 띠 방향·높이 방향으로 부드럽게(튀는 값 줄이기). 끝은 기울기를 이어 붙여 가장자리의 휨이 깎이지 않게 한다.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < NY; i++) {
      const col = D.map((r) => r[i]);
      const get = (s) => (s < 0 ? 2 * col[0] - col[1] : s >= S ? 2 * col[S - 1] - col[S - 2] : col[s]);
      for (let s = 0; s < S; s++) D[s][i] = (get(s - 1) + 2 * col[s] + get(s + 1)) / 4;
    }
    for (let s = 0; s < S; s++) {
      const r = D[s].slice();
      for (let i = 0; i < NY; i++) D[s][i] = (r[Math.max(0, i - 1)] + 2 * r[i] + r[Math.min(NY - 1, i + 1)]) / 4;
    }
  }
  // 펼지 말지는 실제로 잰 띠들만 보고 정한다(이어 붙인 가장자리 값으로 평평한 쪽을 휜 것으로 보지 않게).
  // 이어 붙인 가장자리 띠도 글자가 있으면 넣는다(제본 쪽 첫 낱말만 급하게 꺾인 사진은 그 띠에만 휨이 있다).
  const near = (arr, s) => (s > 0 && arr[s - 1]) || (s < S - 1 && arr[s]);
  const real = Array.from({ length: S }, (_, s) => near(measured, s) || (near(solid, s) && total[s] > busy * 0.15));
  let bend = 0;
  for (let i = 0; i < NY; i++) {
    let a = Infinity, b = -Infinity;
    for (let s = 0; s < S; s++) if (real[s]) { a = Math.min(a, D[s][i]); b = Math.max(b, D[s][i]); }
    if (a > b) continue;
    bend = Math.max(bend, b - a);
  }
  const res = { A, L: L / A, bend: bend / A, field: null };
  if (bend < L * 0.25) return res;   // 거의 곧다: 펴지 않는다

  res.field = { S, sw, step, NY, D, at, bg: bgInfo };
  return res;
}

/**
 * 분석 결과대로 그림을 편다. f배로 키우거나 줄인 그림을 바로 만든다(따로 줄이고 펴지 않아 빠르다).
 * 책 면은 제본 쪽으로 휘어도 세로 방향은 그대로라서, 높이만 옮기면 글줄과 글자가 함께 곧게 선다.
 * @returns {{cv: HTMLCanvasElement, srcY: (x: number, y: number) => number}}
 *   srcY: 편 그림의 (x, y)가 f배 한 원래 그림에서 몇 번째 줄(y)이었는지
 */
export function render(cv, an, f = 1) {
  const fd = an.field;
  const W = Math.max(1, Math.round(cv.width * f)), H = Math.max(1, Math.round(cv.height * f));
  const full = document.createElement("canvas");
  full.width = W; full.height = H;
  const fctx = full.getContext("2d", { willReadFrequently: true });
  fctx.fillStyle = "#fff"; fctx.fillRect(0, 0, W, H);
  fctx.imageSmoothingQuality = "high";
  fctx.drawImage(cv, 0, 0, W, H);
  const d = fctx.getImageData(0, 0, W, H).data;
  // 그림자 펴기: 분석할 때 잰 종이 밝기를 그대로 키워 쓴다(큰 그림에서 다시 재지 않는다).
  const r = an.A / f;   // 이 그림 → 분석 그림 배율
  const { bg2, cs, cw, ch } = fd.bg;
  const gray = new Float32Array(W * H);
  const X0 = new Int32Array(W), X1 = new Int32Array(W), TX = new Float32Array(W), row = new Float32Array(cw);
  for (let x = 0; x < W; x++) { const fx = clamp(((x + 0.5) * r) / cs - 0.5, 0, cw - 1); X0[x] = Math.floor(fx); X1[x] = Math.min(cw - 1, X0[x] + 1); TX[x] = fx - X0[x]; }
  for (let y = 0; y < H; y++) {
    const fy = clamp(((y + 0.5) * r) / cs - 0.5, 0, ch - 1), y0 = Math.floor(fy), y1 = Math.min(ch - 1, y0 + 1), ty = fy - y0;
    for (let c = 0; c < cw; c++) row[c] = Math.max(24, bg2[y0 * cw + c] * (1 - ty) + bg2[y1 * cw + c] * ty);
    for (let x = 0, i = y * W * 4, j = y * W; x < W; x++, i += 4, j++) {
      const b = row[X0[x]] * (1 - TX[x]) + row[X1[x]] * TX[x];
      const v = ((d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) / b) * (255 / 256);
      gray[j] = v > 255 ? 255 : v;
    }
  }
  const { S, sw, D, at } = fd;
  // 띠마다 높이별 세로 이동량을 미리 구해 두고 가로로 섞는다(픽셀마다 계산하지 않게).
  const shift = Array.from({ length: S }, (_, s) => { const a = new Float32Array(H); for (let y = 0; y < H; y++) a[y] = at(D[s], y * r) / r; return a; });
  const strip = (x) => { const fx = clamp((x * r) / sw - 0.5, 0, S - 1), s0 = Math.floor(fx); return [s0, Math.min(S - 1, s0 + 1), fx - s0]; };
  const srcY = (x, y) => { const yy = clamp(Math.round(y), 0, H - 1), [s0, s1, t] = strip(x); return y + shift[s0][yy] * (1 - t) + shift[s1][yy] * t; };
  const out = fctx.createImageData(W, H), o = out.data;
  const S0 = new Int32Array(W), S1 = new Int32Array(W), TT = new Float32Array(W);
  for (let x = 0; x < W; x++) [S0[x], S1[x], TT[x]] = strip(x);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const t = TT[x], sy = y + shift[S0[x]][y] * (1 - t) + shift[S1[x]][y] * t;
      let v = 255;
      if (sy >= 0 && sy <= H - 1) { const y0 = Math.floor(sy), y1 = Math.min(H - 1, y0 + 1), ty = sy - y0; v = gray[y0 * W + x] * (1 - ty) + gray[y1 * W + x] * ty; }
      const k = (y * W + x) * 4;
      o[k] = o[k + 1] = o[k + 2] = v; o[k + 3] = 255;
    }
  }
  fctx.putImageData(out, 0, 0);
  return { cv: full, srcY };
}

/** 예전 방식 그대로 한 번에: 휘었으면 같은 크기로 편 그림, 아니면 null. */
export function dewarp(cv) {
  const an = analyze(cv);
  if (!an.field) return null;
  return { ...render(cv, an, 1), bend: an.bend, period: an.L };
}

function fillGaps(row) {
  const n = row.length;
  let any = false;
  for (const v of row) if (!Number.isNaN(v)) { any = true; break; }
  if (!any) { row.fill(0); return; }
  for (let i = 0; i < n; i++) {
    if (!Number.isNaN(row[i])) continue;
    let a = i - 1; while (a >= 0 && Number.isNaN(row[a])) a--;
    let b = i + 1; while (b < n && Number.isNaN(row[b])) b++;
    row[i] = a < 0 ? row[b] : b >= n ? row[a] : row[a] + ((row[b] - row[a]) * (i - a)) / (b - a);
  }
}

/** 두 쪽을 펼쳐 찍은 사진이면 가운데 제본(글자가 없는 세로 골)의 x를 준다. 아니면 null. */
export function findGutter(cv) {
  const W = cv.width, H = cv.height;
  if (W < 400 || W < H * 0.9) return null;   // 가로로 긴 사진만
  const A = Math.min(1, 900 / Math.max(W, H));
  const aw = Math.round(W * A), ah = Math.round(H * A);
  const small = document.createElement("canvas");
  small.width = aw; small.height = ah;
  const c = small.getContext("2d", { willReadFrequently: true });
  c.fillStyle = "#fff"; c.fillRect(0, 0, aw, ah); c.drawImage(cv, 0, 0, aw, ah);
  const g = flatGray(small);
  const col = new Float32Array(aw);
  for (let y = Math.floor(ah * 0.05); y < ah * 0.95; y++) for (let x = 0; x < aw; x++) col[x] += clamp((200 - g[y * aw + x]) / 140, 0, 1);
  const r = Math.max(2, Math.round(aw / 150));
  const sm = col.map((_, x) => { let t = 0, n = 0; for (let k = -r; k <= r; k++) if (x + k >= 0 && x + k < aw) { t += col[x + k]; n++; } return t / n; });
  const total = sm.reduce((a, b) => a + b, 0);
  if (total <= 0) return null;
  const textCols = [...sm].sort((a, b) => b - a).slice(0, Math.floor(aw * 0.3));
  const busy = textCols[Math.floor(textCols.length / 2)] || 0;   // 글자가 있는 세로줄의 보통 농도
  let best = null;
  for (let x = Math.floor(aw * 0.3); x < aw * 0.7; x++) {
    if (sm[x] > busy * 0.08) continue;
    let a = x; while (a > 0 && sm[a - 1] <= busy * 0.08) a--;
    let b = x; while (b < aw - 1 && sm[b + 1] <= busy * 0.08) b++;
    const mid = (a + b) / 2, score = (b - a + 1) - Math.abs(mid - aw / 2) * 0.2;
    if (!best || score > best.score) best = { x: mid, score };
    x = b;
  }
  if (!best) return null;
  let left = 0;
  for (let x = 0; x < best.x; x++) left += sm[x];
  if (left < total * 0.2 || left > total * 0.8) return null;   // 한쪽에만 글자가 있다
  return Math.round(best.x / A);
}
