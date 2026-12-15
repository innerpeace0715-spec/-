// 오피스·한글·글 파일을 화면에 보여 줄 HTML로 바꾼다. (PDF 변환이 안 될 때 쓰는 내장 변환기)
const loaded = {};
const lib = (src) => (loaded[src] ??= new Promise((res, rej) => {
  const s = document.createElement("script");
  s.src = src; s.onload = res; s.onerror = () => rej(new Error(`${src} 불러오기 실패`));
  document.head.append(s);
}));
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const unxml = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

export const TEXT_EXT = ["txt", "md", "log", "csv", "json", "xml", "yml", "yaml", "ini", "js", "ts", "py", "c", "cpp", "h", "java", "rs", "html", "css", "srt", "tex"];
export const OFFICE_EXT = ["docx", "doc", "xlsx", "xls", "pptx", "ppt"];   // 오피스가 깔려 있으면 PDF로 바꿔 연다
export const HTML_EXT = ["docx", "xlsx", "xls", "pptx", "hwp", "hwpx", ...TEXT_EXT];

function decodeText(bytes) {
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  if (!utf8.includes("�")) return utf8;
  try { return new TextDecoder("euc-kr").decode(bytes); } catch { return utf8; }
}

async function zipEntries(bytes) {
  await lib("vendor/xlsx.min.js");
  const cfb = window.XLSX.CFB.read(bytes, { type: "array" });
  const map = new Map();
  cfb.FullPaths.forEach((path, i) => map.set(path.replace(/^Root Entry\//, "").replace(/^\//, ""), cfb.FileIndex[i]));
  return map;
}
const entryText = (e) => new TextDecoder("utf-8").decode(e.content instanceof Uint8Array ? e.content : new Uint8Array(e.content));

/** XML에서 문단 태그(pTag)마다 글자 태그(tTag) 내용을 모아 문단 목록을 만든다. */
function paragraphs(xml, pTag, tTag) {
  const out = [];
  const pRe = new RegExp(`<${pTag}[ >][\\s\\S]*?</${pTag}>`, "g"), tRe = new RegExp(`<${tTag}(?: [^>]*)?>([^<]*)</${tTag}>`, "g");
  for (const p of xml.match(pRe) ?? []) {
    const text = [...p.matchAll(tRe)].map((m) => unxml(m[1])).join("");
    if (text.trim()) out.push(text);
  }
  return out;
}
const byNumber = (a, b) => parseInt(a.match(/\d+/g).pop()) - parseInt(b.match(/\d+/g).pop());

/** @returns {Promise<{html: string, note?: string}>} */
export async function toHtml(bytes, ext) {
  if (ext === "docx") {
    await lib("vendor/mammoth.min.js");
    const r = await window.mammoth.convertToHtml({ arrayBuffer: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
    return { html: r.value, note: "워드가 없어 간이 보기로 열었습니다. 배치가 원본과 다를 수 있습니다." };
  }
  if (ext === "xlsx" || ext === "xls") {
    await lib("vendor/xlsx.min.js");
    const wb = window.XLSX.read(bytes, { type: "array" });
    const html = wb.SheetNames.map((name) => {
      const table = window.XLSX.utils.sheet_to_html(wb.Sheets[name]).match(/<table[\s\S]*<\/table>/)?.[0] ?? "";
      return `<h2>${esc(name)}</h2>${table}`;
    }).join("");
    return { html, note: "엑셀이 없어 간이 보기로 열었습니다. 서식과 차트는 표시되지 않습니다." };
  }
  if (ext === "pptx") {
    const zip = await zipEntries(bytes);
    const slides = [...zip.keys()].filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort(byNumber);
    if (!slides.length) throw new Error("슬라이드를 찾지 못했습니다");
    const html = slides.map((k, i) => {
      const ps = paragraphs(entryText(zip.get(k)), "a:p", "a:t");
      return `<section class="slide"><h2>슬라이드 ${i + 1}</h2>${ps.map((t) => `<p>${esc(t)}</p>`).join("") || "<p class='dim'>(글자 없음)</p>"}</section>`;
    }).join("");
    return { html, note: "파워포인트가 없어 슬라이드의 글자만 표시합니다." };
  }
  if (ext === "hwpx") {
    const zip = await zipEntries(bytes);
    const secs = [...zip.keys()].filter((k) => /^Contents\/section\d+\.xml$/i.test(k)).sort(byNumber);
    if (!secs.length) throw new Error("본문을 찾지 못했습니다");
    const html = secs.flatMap((k) => paragraphs(entryText(zip.get(k)), "hp:p", "hp:t")).map((t) => `<p>${esc(t)}</p>`).join("");
    return { html, note: "HWPX는 글자만 표시합니다. 표와 그림은 나오지 않습니다." };
  }
  if (ext === "hwp") {
    const note = "한글 문서는 내장 뷰어로 표시합니다. 일부 서식은 원본과 다를 수 있습니다.";
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;left:-99999px;top:0;width:1000px";
    document.body.append(box);
    try {
      const { Viewer } = await import("./vendor/hwp.js");
      new Viewer(box, bytes, { type: "array" });
      // 뷰어가 만든 머리말(쪽 번호·인쇄 단추)은 빼고 쪽만 가져온다.
      const pages = [...box.querySelectorAll("[data-page-number]")];
      if (box.innerText.trim()) return { html: `<div class="hwp">${pages.length ? pages.map((p) => p.outerHTML).join("") : box.innerHTML}</div>`, raw: true, note };
    } catch {} finally { box.remove(); }
    // 내장 뷰어가 못 읽는 문서(옛 판, 배포용 등): 파일에 들어 있는 미리보기 글자라도 보여 준다.
    const zip = await zipEntries(bytes);
    const prv = [...zip.entries()].find(([k]) => /(^|\/)PrvText$/.test(k))?.[1];
    if (!prv?.content?.length) throw new Error("이 한글 문서는 읽을 수 없습니다");
    const text = new TextDecoder("utf-16le").decode(prv.content instanceof Uint8Array ? prv.content : new Uint8Array(prv.content));
    return { html: `<pre>${esc(text)}</pre>`, note: "이 한글 문서는 앞부분의 글자만 표시합니다(문서에 저장된 미리보기 글)." };
  }
  if (TEXT_EXT.includes(ext)) return { html: `<pre>${esc(decodeText(bytes))}</pre>` };
  throw new Error("지원하지 않는 파일입니다");
}

/** 문서에서 온 HTML에서 스크립트·링크 등 동작하는 요소를 걷어 낸다. */
export function sanitize(html) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  doc.querySelectorAll("script,iframe,object,embed,link,meta,base,form,input,button,svg").forEach((n) => n.remove());
  for (const el of doc.body.querySelectorAll("*")) {
    for (const a of [...el.attributes]) {
      const n = a.name.toLowerCase();
      if (n.startsWith("on") || n === "href" || n === "target" || n === "srcdoc" || (n === "src" && !/^(data:image\/|blob:)/i.test(a.value))) el.removeAttribute(a.name);
    }
  }
  return doc.body.innerHTML;
}

export const FRAME_CSS = `
  html { background: #e9e9e9; }
  body { margin: 0; padding: 24px; font: 15px/1.6 "Segoe UI", "Malgun Gothic", "맑은 고딕", sans-serif; color: #1b1b1b; }
  body > .sheet { background: #fff; max-width: 860px; margin: 0 auto; padding: 48px 56px; box-shadow: 0 2px 6px rgba(0,0,0,.1), 0 0 1px rgba(0,0,0,.18); border-radius: 2px; overflow-x: auto; }
  body > .sheet.wide { max-width: none; width: max-content; min-width: min(860px, 100%); }
  h1, h2, h3 { line-height: 1.3; } h2 { font-size: 18px; margin: 28px 0 10px; } h2:first-child { margin-top: 0; }
  table { border-collapse: collapse; margin: 8px 0 20px; } td, th { border: 1px solid #c8c8c8; padding: 3px 8px; vertical-align: top; }
  img { max-width: 100%; height: auto; } pre { margin: 0; white-space: pre-wrap; word-break: break-word; font: 13px/1.55 Consolas, "D2Coding", "Malgun Gothic", monospace; }
  .slide { border-bottom: 1px solid #ddd; padding-bottom: 12px; margin-bottom: 20px; } .dim { color: #888; }
  .hwp [data-page-number] { position: relative; margin: 0 auto 16px !important; box-shadow: 0 0 0 1px #ddd; }
  @media print { html { background: #fff; } body { padding: 0; } body > .sheet { box-shadow: none; padding: 0; max-width: none; } }
`;
