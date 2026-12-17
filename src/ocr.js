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
  const lines = [];
  for (const w of sorted) {
    const cy = w.y + w.h / 2;
    const line = lines.find((l) => Math.abs(l.cy - cy) < Math.max(l.h, w.h) * 0.5);
    if (line) { line.items.push(w); line.cy = (line.cy * (line.items.length - 1) + cy) / line.items.length; line.h = Math.max(line.h, w.h); }
    else lines.push({ cy, h: w.h, items: [w] });
  }
  return lines;
}

function tidy(words, ratio = 0.28) {
  // 인식기가 가끔 위아래 두 줄에 걸친 큰 상자를 준다(선택 표시가 두 줄 높이로 커진다).
  // 보통 낱말의 줄 가운데가 상자 안에 둘 이상 들어 있으면 두 줄에 걸친 것이므로 가까운 줄의 높이로 줄인다.
  // (제목처럼 정말 큰 글자는 그 안에 다른 줄이 없으므로 그대로 둔다.)
  const med = median(words.map((w) => w.h));
  const big = (w) => w.h > med * 1.7;
  words = words.map((w, _, all) => {
    if (!big(w)) return w;
    // 그 상자와 가로로 겹치는(옆 단·쪽 번호가 아닌) 보통 낱말만으로 줄을 본다.
    const near = all.filter((n) => !big(n) && n.x < w.x + w.w + med * 3 && n.x + n.w > w.x - med * 3);
    const rows = groupLines(near).map((l) => ({ c: median(l.items.map((n) => n.y + n.h / 2)), h: median(l.items.map((n) => n.h)) }));
    const inside = rows.filter((r) => r.c > w.y && r.c < w.y + w.h);
    if (inside.length < 2) return w;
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
async function readParts(parts, read, { minSide, maxSide, maxPixels, enhance, ratio, unbend }) {
  const words = [], text = [];
  for (const { src, x0, an, mod } of parts) {
    const f = scaleFor(src, an?.L ?? 0, { minSide, maxSide, maxPixels });
    let cv = null, srcY = null;
    if (unbend && an?.field) try { ({ cv, srcY } = mod.render(src, an, f)); } catch (e) { console.warn("책 펴기 실패:", e); }
    cv ??= fitCanvas(src, f, enhance);
    const t = tidy(await read(cv), ratio);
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
      return { ...(await readParts(parts, windowsWords, { minSide: 1400, maxSide: 10000, maxPixels: 16e6, ratio: 0.1, unbend })), engine: "windows" };
    } catch (e) {
      console.warn("Windows 글자 인식을 쓸 수 없어 내장 인식기로 읽습니다:", e);
    }
  }
  return { ...(await readParts(parts, tessWords, { minSide: 1400, maxSide: 3600, maxPixels: 9e6, enhance: true, ratio: 0.28, unbend })), engine: "tesseract" };
}
