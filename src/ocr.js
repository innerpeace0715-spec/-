// 글자 인식(OCR).
// Windows 앱에서는 Windows에 들어 있는 글자 인식을 먼저 쓴다(한국어 인식률이 높다).
// 그것이 안 되면 함께 넣어 둔 Tesseract로 읽는다.
const BASE = new URL("./vendor/tess/", import.meta.url).href;
const T = window.__TAURI__ ?? null;
let workerPromise = null;

function getWorker() {
  return (workerPromise ??= (async () => {
    if (!window.Tesseract) {
      await new Promise((res, rej) => {
        const s = document.createElement("script");
        s.src = BASE + "tesseract.min.js"; s.onload = res; s.onerror = () => rej(new Error("텍스트 인식 엔진을 불러올 수 없습니다."));
        document.head.append(s);
      });
    }
    const worker = await window.Tesseract.createWorker(["kor", "eng"], 1, {
      workerPath: BASE + "worker.min.js", corePath: BASE, langPath: BASE + "lang",
      workerBlobURL: false, gzip: true,
    });
    await worker.setParameters({ preserve_interword_spaces: "1" });
    return worker;
  })().catch((e) => { workerPromise = null; throw e; }));
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TARGET_L = 72;   // 인식기에 넘길 그림의 줄 간격(픽셀). 글자 높이로는 대략 30~40픽셀: 이보다 크면 계산만 늘고 더 잘 읽지는 않는다.

/** 인식기에 넘길 배율. 줄 간격을 알면 그것에 맞추고(큰 사진은 줄여 계산을 아낀다), 모르면 크기만 보고 정한다. */
function scaleFor(src, L, { minSide, maxSide, maxPixels }) {
  const big = Math.max(src.width, src.height);
  let f = L > 0 ? clamp(TARGET_L / L, 0.3, 3) : big < minSide ? Math.min(3, minSide / big) : 1;
  // 넓이로 상한을 둔다(아주 긴 캡처 화면을 긴 변 기준으로 줄이면 글자가 너무 작아진다).
  if (big * f > maxSide) f = maxSide / big;
  if (src.width * src.height * f * f > maxPixels) f = Math.sqrt(maxPixels / (src.width * src.height));
  const floor = Math.min(big, 1200);   // 아무리 글자가 커도 너무 작게는 줄이지 않는다
  if (big * f < floor) f = floor / big;
  return f;
}

/** f배 한 캔버스를 만든다. enhance면 흑백으로 바꾸고 밝기 범위를 넓힌다. */
function fitCanvas(src, f, enhance = false) {
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(src.width * f)); cv.height = Math.max(1, Math.round(src.height * f));
  const ctx = cv.getContext("2d", { willReadFrequently: enhance });
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, cv.width, cv.height);
  if (enhance) {
    // 흑백으로 바꾸고 밝기 범위를 넓힌다(흐린 스캔·사진의 글자를 또렷하게).
    const img = ctx.getImageData(0, 0, cv.width, cv.height), d = img.data;
    const hist = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) { const g = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; d[i] = g; hist[g]++; }
    const total = d.length / 4;
    // 양 끝 0.05%의 튀는 값만 빼고 가장 어두운 값~가장 밝은 값을 0~255로 편다. 이미 또렷하면 그대로 둔다.
    let lo = 0, hi = 255, acc = 0;
    for (acc = hist[0]; lo < 255 && acc < total * 0.0005; acc += hist[++lo]);
    for (acc = hist[255]; hi > 0 && acc < total * 0.0005; acc += hist[--hi]);
    const span = hi - lo;
    for (let i = 0; i < d.length; i += 4) {
      const v = span > 30 && span < 235 ? Math.max(0, Math.min(255, ((d[i] - lo) * 255) / span)) : d[i];
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
  }
  return cv;
}

const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const isHangul = (c) => /[ㄱ-ㆎ가-힣]/.test(c);

/** 한 글자씩 떨어져 나온 한글 낱말을 간격을 보고 다시 붙이고, 줄 단위 글을 만든다. */
function groupLines(words) {
  const sorted = [...words].sort((a, b) => a.y - b.y || a.x - b.x);
  // 줄을 가를 때 높이는 보통 글자 높이의 1.3배까지만 본다(큰 상자 하나가 위아래 줄을 한 줄로 끌어모으지 않게).
  const cap = median(words.map((w) => w.h)) * 1.3 || Infinity;
  const lines = [];
  for (const w of sorted) {
    const cy = w.y + w.h / 2, hh = Math.min(w.h, cap);
    const line = lines.find((l) => Math.abs(l.cy - cy) < Math.max(l.h, hh) * 0.5);
    if (line) { line.items.push(w); line.cy = (line.cy * (line.items.length - 1) + cy) / line.items.length; line.h = Math.max(line.h, hh); }
    else lines.push({ cy, h: hh, items: [w] });
  }
  return lines;
}

function tidy(words, ratio = 0.28) {
  // 인식기가 가끔 아래위 줄까지 걸친 큰 상자를 준다(선택 표시가 두 줄 높이로 커진다).
  // 바로 옆 보통 낱말들의 줄 가운데가 상자 안에 들어 있으면 그 줄의 낱말이므로 가까운 줄의 높이로 줄인다.
  // (제목처럼 정말 큰 글자는 그 줄에 보통 낱말이 없어 그대로 둔다.)
  const med = median(words.map((w) => w.h));
  const big = (w) => w.h > med * 1.7;
  words = words.map((w, _, all) => {
    if (!big(w)) return w;
    // 그 상자와 가로로 겹치는(옆 단·쪽 번호가 아닌) 보통 낱말만으로 줄을 본다.
    const near = all.filter((n) => !big(n) && n.x < w.x + w.w + med * 3 && n.x + n.w > w.x - med * 3);
    const rows = groupLines(near).map((l) => ({ c: median(l.items.map((n) => n.y + n.h / 2)), h: median(l.items.map((n) => n.h)) }));
    const inside = rows.filter((r) => r.c > w.y && r.c < w.y + w.h);
    if (!inside.length) return w;
    const cy = w.y + w.h / 2, r = inside.reduce((a, b) => (Math.abs(b.c - cy) < Math.abs(a.c - cy) ? b : a));
    return { ...w, y: r.c - r.h / 2, h: r.h };
  });
  const lines = groupLines(words);
  lines.sort((a, b) => a.cy - b.cy);
  const out = [], text = [];
  for (const l of lines) {
    l.items.sort((a, b) => a.x - b.x);
    const merged = [];
    for (const w of l.items) {
      const p = merged[merged.length - 1];
      const gap = p ? w.x - (p.x + p.w) : Infinity;
      if (p && gap < l.h * ratio && isHangul(p.text.at(-1)) && isHangul(w.text[0])) {
        const y0 = Math.min(p.y, w.y), y1 = Math.max(p.y + p.h, w.y + w.h);
        p.text += w.text; p.w = w.x + w.w - p.x; p.y = y0; p.h = y1 - y0;
      } else merged.push({ ...w });
    }
    out.push(...merged);
    text.push(merged.map((w) => w.text).join(" "));
  }
  return { words: out, text: text.join("\n") };
}

const pngBytes = (cv) => new Promise((res, rej) => cv.toBlob(async (b) => (b ? res(new Uint8Array(await b.arrayBuffer())) : rej(new Error("그림을 만들지 못했습니다"))), "image/png"));

async function windowsWords(cv) {
  const r = await T.core.invoke("ocr_image", await pngBytes(cv));
  return r.words.filter((w) => w.t.trim()).map((w) => ({ text: w.t.trim(), x: w.x, y: w.y, w: w.w, h: w.h }));
}
async function tessWords(cv) {
  const worker = await getWorker();
  const { data } = await worker.recognize(cv, {}, { text: true, blocks: true });
  const words = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs ?? []) for (const l of p.lines ?? []) for (const w of l.words ?? []) {
    const t = w.text?.trim();
    if (t && (w.confidence ?? 100) > 25) words.push({ text: t, conf: w.confidence, x: w.bbox.x0, y: w.bbox.y0, w: w.bbox.x1 - w.bbox.x0, h: w.bbox.y1 - w.bbox.y0 });
  }
  return words;
}

/** 편 그림 기준 낱말 상자를 원래 그림 좌표로 되돌린다. 휜 곳의 낱말은 기운 상자(q)도 함께 준다(선택 표시가 글줄을 따라가게). */
function toSrc(w, srcY, f, x0) {
  if (!srcY) return { text: w.text, x: w.x / f + x0, y: w.y / f, w: w.w / f, h: w.h / f };
  const ym = w.y + w.h / 2, ya = srcY(w.x, ym), yb = srcY(w.x + w.w, ym);
  const a = Math.atan2(yb - ya, w.w), c = Math.cos(a), s = Math.sin(a), len = Math.hypot(w.w, yb - ya);
  const tx = w.x + (s * w.h) / 2, ty = ya - (c * w.h) / 2;   // 기운 상자의 왼쪽 위
  const xs = [tx, tx + len * c, tx - w.h * s, tx + len * c - w.h * s];
  const X0 = Math.min(...xs), X1 = Math.max(...xs);
  // x/y/w/h(찾기 표시·누르기·영역 글 모으기에 쓰는 곧은 상자)는 낱말 가운데 높이에 글자 높이만큼만 둔다.
  // 기운 상자를 다 덮게 키우면 제본 쪽에서 위아래 줄과 겹친다. 기운 모양은 q로 그린다.
  const out = { text: w.text, x: X0 / f + x0, y: ((ya + yb) / 2 - w.h / 2) / f, w: (X1 - X0) / f, h: w.h / f };
  if (Math.abs(a) > 0.03) out.q = { x: tx / f + x0, y: ty / f, w: len / f, h: w.h / f, a };
  return out;
}

/**
 * 줄 끝(특히 제본 쪽)의 낱말은 눌리고 흐려 인식기가 통째로 건너뛰기 쉽다.
 * 줄마다 첫 낱말 앞·끝 낱말 뒤에 아직 읽지 않은 글자 자국이 있으면 그 작은 조각만 키워 한 번 더 읽는다(전체를 다시 읽지 않아 가볍다).
 */
const STRETCH = 1.5;
async function fillEdges(cv, words, read, maxCrops = 40) {
  if (words.length < 6) return words;
  const med = median(words.map((w) => w.h));
  if (!(med > 3)) return words;
  const W = cv.width, H = cv.height;
  const d = cv.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const lum = (x, y) => { const i = (y * W + x) * 4; return (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; };
  const lines = groupLines(words).filter((l) => l.items.length);
  // 종이 밝기(줄 사이 바탕): 글자 자국은 이보다 확실히 어둡다.
  const paper = median(lines.slice(0, 20).map((l) => { const y = clamp(Math.round(l.cy), 0, H - 1), v = []; for (let x = 0; x < W; x += 7) v.push(lum(x, y)); v.sort((a, b) => a - b); return v[Math.floor(v.length * 0.8)]; }));
  const dark = paper * 0.62;
  /** [x0, x1) 범위에서 글자 자국이 있는 가장 바깥 두 세로줄. 없으면 null. */
  const inkSpan = (x0, x1, y0, y1) => {
    let a = -1, b = -1;
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x1)); x++) {
      let n = 0;
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, Math.ceil(y1)); y++) if (lum(x, y) < dark) n++;
      if (n >= 2) { if (a < 0) a = x; b = x; }
    }
    return a < 0 || b - a < med * 0.6 ? null : [a, b + 1];
  };
  const crops = [];
  for (const l of lines) {
    const items = [...l.items].sort((a, b) => a.x - b.x), first = items[0], last = items[items.length - 1];
    const y0 = l.cy - med * 0.55, y1 = l.cy + med * 0.55;
    const left = inkSpan(first.x - med * 6, first.x - med * 0.4, y0, y1);
    if (left) crops.push([left[0], first.x - 1, l.cy]);
    const right = inkSpan(last.x + last.w + med * 0.4, last.x + last.w + med * 6, y0, y1);
    if (right) crops.push([last.x + last.w + 1, right[1], l.cy]);
  }
  const extra = [];
  for (const [x0, x1, cy] of crops.slice(0, maxCrops)) {
    // 제본 쪽 글자는 비스듬히 보여 가로로 눌려 있다: 가로를 더 늘려(kx) 네모난 글자 모양으로 돌려 놓고 읽는다.
    const pad = Math.round(med * 0.5), k = clamp(40 / med, 1, 2), kx = k * STRETCH;   // 글자 높이 40픽셀 정도면 충분하다
    const sx = Math.max(0, Math.floor(x0 - pad)), ex = Math.min(W, Math.ceil(x1 + pad));
    const sy = Math.max(0, Math.floor(cy - med * 1.1)), ey = Math.min(H, Math.ceil(cy + med * 1.1));
    const c = document.createElement("canvas");
    c.width = Math.round((ex - sx + pad * 2) * kx); c.height = Math.round((ey - sy + pad * 2) * k);
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = "high";
    g.drawImage(cv, sx, sy, ex - sx, ey - sy, pad * kx, pad * k, (ex - sx) * kx, (ey - sy) * k);
    let got = [];
    try { got = await read(c); } catch {}
    for (const w of got) {
      const q = { ...w, x: w.x / kx - pad + sx, y: w.y / k - pad + sy, w: w.w / kx, h: w.h / k };
      const qc = q.y + q.h / 2;
      // 다른 줄을 잘못 잡았거나 이미 있는 낱말과 겹치면 버린다.
      if (Math.abs(qc - cy) > med * 0.6 || q.h > med * 1.8 || q.h < med * 0.4) continue;
      // 이미 읽은 낱말과 크게 겹치면 버린다(조각 끝에 걸친 옆 낱말). 같은 조각을 두 번 읽은 것도 버린다.
      const over = (o) => Math.abs(o.y + o.h / 2 - qc) < med * 0.6 && Math.min(o.x + o.w, q.x + q.w) - Math.max(o.x, q.x) > Math.min(o.w, q.w) * 0.4;
      const hit = words.find(over) ?? extra.find((o) => o.text === q.text && over(o));
      if (hit) continue;
      extra.push(q);
    }
  }
  return extra.length ? [...words, ...extra] : words;
}

/** 읽을 조각을 정한다: 두 쪽 펼침이면 제본에서 나누고, 조각마다 줄 간격·휜 정도를 잰다(작은 그림으로 빠르게). */
async function plan(canvas, unbend) {
  let mod = null;
  try { mod = await import("./dewarp.js"); } catch (e) { console.warn("책 펴기를 불러오지 못했습니다:", e); }
  let gx = null;
  try { gx = unbend && mod ? mod.findGutter(canvas) : null; } catch {}
  const cuts = gx ? [[0, gx], [gx, canvas.width]] : [[0, canvas.width]];
  return cuts.map(([x0, x1]) => {
    let src = canvas;
    if (x1 - x0 !== canvas.width) { src = document.createElement("canvas"); src.width = x1 - x0; src.height = canvas.height; src.getContext("2d").drawImage(canvas, -x0, 0); }
    let an = null;
    try { an = mod?.analyze(src) ?? null; } catch (e) { console.warn("책 펴기 실패:", e); }
    return { src, x0, an, mod };
  });
}

/** 조각마다 한 번씩만 읽는다(휘었으면 편 그림, 아니면 원래 그림). 줄 정리는 곧은 좌표에서 하고 마지막에 원래 좌표로 되돌린다. */
async function readParts(parts, read, { minSide, maxSide, maxPixels, enhance, ratio, unbend, maxCrops }) {
  const words = [], text = [];
  for (const { src, x0, an, mod } of parts) {
    const f = scaleFor(src, an?.L ?? 0, { minSide, maxSide, maxPixels });
    let cv = null, srcY = null;
    if (unbend && an?.field) try { ({ cv, srcY } = mod.render(src, an, f)); } catch (e) { console.warn("책 펴기 실패:", e); }
    cv ??= fitCanvas(src, f, enhance);
    const t = tidy(await fillEdges(cv, await read(cv), read, maxCrops), ratio);
    words.push(...t.words.map((w) => toSrc(w, srcY, f, x0)));
    if (t.text) text.push(t.text);
  }
  return { words, text: text.join("\n") };
}

/**
 * 캔버스의 글자를 읽는다.
 * @returns {Promise<{text: string, words: {text: string, x: number, y: number, w: number, h: number, q?: {x: number, y: number, w: number, h: number, a: number}}[], engine: string}>}
 *   좌표는 넘겨받은 캔버스의 픽셀. q는 휜 글줄에서 기운 낱말 상자(왼쪽 위 꼭짓점, 길이, 높이, 기울기 라디안).
 */
export async function recognize(canvas, { unbend = true } = {}) {
  const parts = await plan(canvas, unbend);
  if (T) {
    try {
      return { ...(await readParts(parts, windowsWords, { minSide: 1400, maxSide: 10000, maxPixels: 16e6, ratio: 0.1, unbend, maxCrops: 40 })), engine: "windows" };
    } catch (e) {
      console.warn("Windows 글자 인식을 쓸 수 없어 내장 인식기로 읽습니다:", e);
    }
  }
  return { ...(await readParts(parts, tessWords, { minSide: 1400, maxSide: 3600, maxPixels: 9e6, enhance: true, ratio: 0.28, unbend, maxCrops: 12 })), engine: "tesseract" };
}
