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
function scaleFor(src, L, { minSide, maxSide }) {
  const big = Math.max(src.width, src.height);
  let f = L > 0 ? clamp(TARGET_L / L, 0.3, 3) : big < minSide ? Math.min(3, minSide / big) : 1;
  if (big * f > maxSide) f = maxSide / big;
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
function tidy(words, ratio = 0.28) {
  // 인식기가 가끔 위아래 두 줄에 걸친 큰 상자를 준다(선택 표시가 두 줄 높이로 커진다). 보통 글자 높이로 줄여 둔다.
  const med = median(words.map((w) => w.h));
  words = words.map((w) => (w.h > med * 1.7 ? { ...w, tall: true } : w));
  const sorted = [...words].sort((a, b) => a.y - b.y || a.x - b.x);
  const lines = [];
  for (const w of sorted) {
    const cy = w.y + w.h / 2, hh = w.tall ? med : w.h;   // 큰 상자가 두 줄을 한 줄로 묶지 않게 보통 높이로 본다
    const line = lines.find((l) => Math.abs(l.cy - cy) < Math.max(l.h, hh) * 0.5);
    if (line) { line.items.push(w); line.cy = (line.cy * (line.items.length - 1) + cy) / line.items.length; line.h = Math.max(line.h, hh); }
    else lines.push({ cy, h: hh, items: [w] });
  }
  lines.sort((a, b) => a.cy - b.cy);
  const out = [], text = [];
  for (const l of lines) {
    // 큰 상자는 같은 줄의 보통 낱말 높이·가운데에 맞춘다(보통 낱말이 없으면 자기 가운데에서 보통 높이로).
    const normal = l.items.filter((w) => !w.tall);
    const lh = normal.length ? median(normal.map((w) => w.h)) : med;
    const lc = normal.length ? median(normal.map((w) => w.y + w.h / 2)) : null;
    l.h = normal.length ? Math.max(...normal.map((w) => w.h)) : med;
    l.items = l.items.map((w) => { if (!w.tall) return w; const { tall, ...r } = w; const c = lc ?? w.y + w.h / 2; return { ...r, y: c - lh / 2, h: lh }; });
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
  const xs = [tx, tx + len * c, tx - w.h * s, tx + len * c - w.h * s], ys = [ty, ty + len * s, ty + w.h * c, ty + len * s + w.h * c];
  const X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys);
  const out = { text: w.text, x: X0 / f + x0, y: Y0 / f, w: (X1 - X0) / f, h: (Y1 - Y0) / f };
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
async function readParts(parts, read, { minSide, maxSide, enhance, ratio, unbend }) {
  const words = [], text = [];
  for (const { src, x0, an, mod } of parts) {
    const f = scaleFor(src, an?.L ?? 0, { minSide, maxSide });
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
      return { ...(await readParts(parts, windowsWords, { minSide: 1400, maxSide: 4000, ratio: 0.1, unbend })), engine: "windows" };
    } catch (e) {
      console.warn("Windows 글자 인식을 쓸 수 없어 내장 인식기로 읽습니다:", e);
    }
  }
  return { ...(await readParts(parts, tessWords, { minSide: 1400, maxSide: 3600, enhance: true, ratio: 0.28, unbend })), engine: "tesseract" };
}
