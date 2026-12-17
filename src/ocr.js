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

/** 글자가 작으면 키우고 너무 크면 줄여, 인식기가 읽기 좋은 크기의 캔버스를 만든다. f = 원본 대비 배율. */
function fitCanvas(src, { minSide = 1400, maxSide = 3600, enhance = false } = {}) {
  const big = Math.max(src.width, src.height);
  let f = 1;
  if (big < minSide) f = Math.min(3, minSide / big);
  if (big * f > maxSide) f = maxSide / big;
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
  return { cv, f };
}

const isHangul = (c) => /[ㄱ-ㆎ가-힣]/.test(c);

/** 한 글자씩 떨어져 나온 한글 낱말을 간격을 보고 다시 붙이고, 줄 단위 글을 만든다. */
function tidy(words, ratio = 0.28) {
  const sorted = [...words].sort((a, b) => a.y - b.y || a.x - b.x);
  const lines = [];
  for (const w of sorted) {
    const cy = w.y + w.h / 2;
    const line = lines.find((l) => Math.abs(l.cy - cy) < Math.max(l.h, w.h) * 0.5);
    if (line) { line.items.push(w); line.cy = (line.cy * (line.items.length - 1) + cy) / line.items.length; line.h = Math.max(line.h, w.h); }
    else lines.push({ cy, h: w.h, items: [w] });
  }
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

/** 인식 결과가 얼마나 그럴듯한가: 두 글자 이상 낱말의 글자 수(한글·영문·숫자). 신뢰도가 있으면 곱한다. */
function score(words) {
  let t = 0;
  for (const w of words) {
    const n = (w.text.match(/[가-힣A-Za-z0-9]/g) ?? []).length;
    if (n >= 2) t += n * (w.conf != null ? w.conf / 100 : 1);
  }
  return t;
}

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

/** 휘어진 책 사진이면 펴서도 읽어 보고 더 잘 읽힌 쪽을 쓴다. 좌표는 cv 기준. */
async function readFlat(cv, read, unbend = true, split = true) {
  if (!unbend) return read(cv);
  let mod = null;
  try { mod = await import("./dewarp.js"); } catch (e) { console.warn("책 펴기를 불러오지 못했습니다:", e); return read(cv); }
  // 두 쪽 펼침: 제본에서 나눠 쪽마다 따로 편다(양쪽 글줄 높이가 달라 한 줄로 섞이지 않게).
  const gx = split ? mod.findGutter(cv) : null;
  if (gx) {
    const half = (x0, x1) => { const c = document.createElement("canvas"); c.width = x1 - x0; c.height = cv.height; c.getContext("2d").drawImage(cv, -x0, 0); return c; };
    const [l, r] = await Promise.all([readFlat(half(0, gx), read, true, false), readFlat(half(gx, cv.width), read, true, false)]);
    return [...l, ...r.map((w) => ({ ...w, x: w.x + gx }))];
  }
  let dw = null;
  try { dw = mod.dewarp(cv); } catch (e) { console.warn("책 펴기 실패:", e); }
  if (!dw) return read(cv);
  const strong = dw.bend > dw.period * 0.7;   // 확실히 휘었다: 편 것만 읽는다
  const [a, b] = await Promise.all([strong ? null : read(cv), read(dw.cv)]);
  const back = b.map((w) => {
    const cx = w.x + w.w / 2, y0 = dw.srcY(cx, w.y), y1 = dw.srcY(cx, w.y + w.h);
    return { ...w, y: Math.min(y0, y1), h: Math.abs(y1 - y0) };
  });
  return !a || score(b) >= score(a) * 0.9 ? back : a;
}

/**
 * 캔버스의 글자를 읽는다.
 * @returns {Promise<{text: string, words: {text: string, x: number, y: number, w: number, h: number}[], engine: string}>} 좌표는 넘겨받은 캔버스의 픽셀
 */
export async function recognize(canvas, { unbend = true } = {}) {
  const scaleBack = (words, f) => words.map((w) => ({ text: w.text, x: w.x / f, y: w.y / f, w: w.w / f, h: w.h / f }));
  if (T) {
    try {
      const { cv, f } = fitCanvas(canvas, { maxSide: 6000 });
      return { ...tidy(scaleBack(await readFlat(cv, windowsWords, unbend), f), 0.1), engine: "windows" };
    } catch (e) {
      console.warn("Windows 글자 인식을 쓸 수 없어 내장 인식기로 읽습니다:", e);
    }
  }
  const { cv, f } = fitCanvas(canvas, { enhance: true });
  return { ...tidy(scaleBack(await readFlat(cv, tessWords, unbend), f)), engine: "tesseract" };
}
