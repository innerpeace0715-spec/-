// 글자 인식(OCR): Tesseract를 처음 쓸 때만 불러오고, 한 일꾼을 계속 재사용한다.
const BASE = new URL("./vendor/tess/", import.meta.url).href;
let workerPromise = null;

function getWorker() {
  return (workerPromise ??= (async () => {
    if (!window.Tesseract) {
      await new Promise((res, rej) => {
        const s = document.createElement("script");
        s.src = BASE + "tesseract.min.js"; s.onload = res; s.onerror = () => rej(new Error("글자 인식 엔진을 불러오지 못했습니다"));
        document.head.append(s);
      });
    }
    return window.Tesseract.createWorker(["kor", "eng"], 1, {
      workerPath: BASE + "worker.min.js", corePath: BASE, langPath: BASE + "lang",
      workerBlobURL: false, gzip: true,
    });
  })().catch((e) => { workerPromise = null; throw e; }));
}

/**
 * 캔버스의 글자를 읽는다.
 * @returns {Promise<{text: string, words: {text: string, x: number, y: number, w: number, h: number}[]}>} 좌표는 캔버스 픽셀
 */
export async function recognize(canvas) {
  const worker = await getWorker();
  const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
  const words = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs ?? []) for (const l of p.lines ?? []) for (const w of l.words ?? []) {
    const t = w.text?.trim();
    if (t) words.push({ text: t, x: w.bbox.x0, y: w.bbox.y0, w: w.bbox.x1 - w.bbox.x0, h: w.bbox.y1 - w.bbox.y0 });
  }
  return { text: (data.text ?? "").trim(), words };
}
