// 오피스·한컴·글 파일 등을 화면에 보여 줄 HTML로 바꾼다. (PDF 변환이 안 될 때 쓰는 내장 변환기)
const loaded = {};
export const lib = (src) => (loaded[src] ??= new Promise((res, rej) => {
  const s = document.createElement("script");
  s.src = src; s.onload = res; s.onerror = () => rej(new Error(`${src}을(를) 불러올 수 없습니다.`));
  document.head.append(s);
}));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const unxml = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, "&");

// ───────── 형식 목록 ─────────
export const TEXT_EXT = [
  "txt", "text", "log", "md", "markdown", "csv", "tsv", "json", "jsonc", "json5", "xml", "yml", "yaml", "toml", "ini", "cfg", "conf", "env", "properties",
  "js", "mjs", "cjs", "jsx", "ts", "tsx", "py", "rb", "go", "rs", "c", "cc", "cpp", "cxx", "h", "hpp", "cs", "java", "kt", "kts", "swift", "php", "pl", "lua", "r", "m",
  "sql", "sh", "bash", "zsh", "ps1", "psm1", "bat", "cmd", "vbs", "html", "htm", "xhtml", "css", "scss", "sass", "less", "vue", "svelte",
  "srt", "vtt", "smi", "ass", "tex", "bib", "gradle", "cmake", "dockerfile", "gitignore", "editorconfig", "reg", "inf", "nfo", "diff", "patch", "eml", "ics", "vcf",
];
export const HANCOM_EXT = ["hwp", "hwt", "hwpx", "owpml", "hwpml", "cell", "nxl", "show", "hpt"];
export const WORD_EXT = ["docx", "docm", "dotx", "dotm", "doc", "dot", "rtf", "odt"];
export const SHEET_EXT = ["xlsx", "xlsm", "xlsb", "xltx", "xls", "ods", "numbers"];
export const SLIDE_EXT = ["pptx", "pptm", "ppsx", "potx", "ppt", "pps", "pot", "odp", "key"];
/** 오피스가 깔려 있으면 PDF로 바꿔 연다 */
export const OFFICE_EXT = ["docx", "docm", "dotx", "dotm", "doc", "dot", "rtf", "odt", "xlsx", "xlsm", "xlsb", "xltx", "xls", "ods", "pptx", "pptm", "ppsx", "potx", "ppt", "pps", "pot", "odp"];
export const ARCHIVE_EXT = ["zip", "jar", "apk", "vsix", "nupkg", "xpi", "whl", "epub"];
export const FONT_EXT = ["ttf", "otf", "woff", "woff2"];
/** 내장 변환기로 HTML을 만들 수 있는 형식 */
export const HTML_EXT = [...new Set([...WORD_EXT, ...SHEET_EXT, ...SLIDE_EXT, ...HANCOM_EXT, ...ARCHIVE_EXT, ...FONT_EXT, "pages", ...TEXT_EXT])];

/** 형식을 사람이 읽는 이름으로 */
export function kindName(ext, dir = false) {
  if (dir) return "폴더";
  const e = ext.toLowerCase();
  const map = [
    [["pdf"], "PDF 문서"], [["hwp", "hwt", "hwpx", "owpml", "hwpml"], "한글 문서"], [["cell", "nxl"], "한셀 스프레드시트"], [["show", "hpt"], "한쇼 프레젠테이션"],
    [WORD_EXT, "Word 문서"], [SHEET_EXT, "스프레드시트"], [SLIDE_EXT, "프레젠테이션"], [["png", "jpg", "jpeg", "jfif", "gif", "bmp", "webp", "avif", "svg", "ico", "apng", "heic", "tif", "tiff"], "이미지"],
    [["mp4", "m4v", "webm", "mov", "mkv", "avi", "wmv", "ogv"], "동영상"], [["mp3", "wav", "m4a", "aac", "ogg", "oga", "opus", "flac", "weba", "wma"], "오디오"],
    [FONT_EXT, "글꼴"], [["zip", "jar", "apk", "vsix", "nupkg", "xpi", "whl", "7z", "rar", "tar", "gz", "tgz", "bz2", "xz"], "압축 파일"], [["epub"], "전자책"],
    [["exe", "msi", "msix", "appx"], "응용 프로그램"], [["dll", "sys"], "시스템 파일"], [["lnk", "url"], "바로 가기"], [["iso", "img", "vhd", "vhdx"], "디스크 이미지"],
    [["csv", "tsv"], "CSV 문서"], [["md", "markdown"], "Markdown 문서"], [["json", "jsonc", "json5"], "JSON"], [["html", "htm", "xhtml"], "웹 페이지"],
  ];
  for (const [list, label] of map) if (list.includes(e)) return label;
  if (TEXT_EXT.includes(e)) return e === "txt" || e === "text" || e === "log" ? "텍스트 문서" : "코드";
  return e ? `${e.toUpperCase()} 파일` : "파일";
}

// ───────── 공용 도구 ─────────
export function decodeText(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  if (!utf8.includes("�")) return utf8.replace(/^﻿/, "");
  try { return new TextDecoder("euc-kr").decode(bytes); } catch { return utf8; }
}
/** 앞부분이 글 파일처럼 보이는가(널 문자가 없고 제어 문자가 적다). */
export function looksText(bytes) {
  const n = Math.min(bytes.length, 8000);
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) return true;
  let bad = 0;
  for (let i = 0; i < n; i++) {
    const c = bytes[i];
    if (c === 0) return false;
    if (c < 9 || (c > 13 && c < 32 && c !== 27)) bad++;
  }
  return bad <= n * 0.02;
}

async function cfbRead(bytes) {
  await lib("vendor/xlsx.min.js");
  return window.XLSX.CFB.read(bytes, { type: "array" });
}
/** 압축 파일(zip)·복합 문서(OLE)의 항목: 경로 → 항목 */
async function entries(bytes) {
  const cfb = await cfbRead(bytes);
  const map = new Map();
  cfb.FullPaths.forEach((path, i) => map.set(path.replace(/^Root Entry\//, "").replace(/^\//, ""), cfb.FileIndex[i]));
  return map;
}
const content = (e) => (e?.content instanceof Uint8Array ? e.content : new Uint8Array(e?.content ?? []));
const entryText = (e) => new TextDecoder("utf-8").decode(content(e));
const findEntry = (map, re) => [...map.entries()].find(([k, e]) => re.test(k) && e?.content?.length)?.[1];
const isZip = (b) => b[0] === 0x50 && b[1] === 0x4b;
const isOle = (b) => b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0;

/** 그림 바이트를 data: 주소로 */
function imageUrl(bytes) {
  const b = content({ content: bytes });
  const type = b[0] === 0x89 ? "image/png" : b[0] === 0x47 ? "image/gif" : b[0] === 0x42 ? "image/bmp" : b[0] === 0xff ? "image/jpeg" : "image/png";
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return `data:${type};base64,${btoa(s)}`;
}
function toBase64(b) {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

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
const paras = (list) => list.map((t) => `<p>${esc(t)}</p>`).join("");
const pre = (t) => `<pre>${esc(t)}</pre>`;

// ───────── 형식별 변환 ─────────

/** 구형 Word(.doc): 조각 표(piece table)를 따라 본문 글자를 꺼낸다. */
function docText(map) {
  const wd = content(findEntry(map, /(^|\/)WordDocument$/));
  if (wd.length < 0x200) throw new Error("Word 문서를 읽을 수 없습니다.");
  const dv = new DataView(wd.buffer, wd.byteOffset, wd.byteLength);
  if (dv.getUint16(0, true) !== 0xa5ec) throw new Error("Word 문서를 읽을 수 없습니다.");
  const table = content(findEntry(map, dv.getUint16(0x0a, true) & 0x0200 ? /(^|\/)1Table$/ : /(^|\/)0Table$/));
  const ccp = dv.getInt32(0x4c, true), fcClx = dv.getUint32(0x1a2, true), lcbClx = dv.getUint32(0x1a6, true);
  const tv = new DataView(table.buffer, table.byteOffset, table.byteLength);
  let i = fcClx, out = "";
  while (i < fcClx + lcbClx && table[i] === 0x01) i += 3 + tv.getInt16(i + 1, true);   // Prc 건너뛰기
  if (table[i] !== 0x02) throw new Error("Word 문서를 읽을 수 없습니다.");
  const lcb = tv.getUint32(i + 1, true), base = i + 5, n = (lcb - 4) / 12;
  const cp = (k) => tv.getInt32(base + k * 4, true);
  const cp1252 = new TextDecoder("windows-1252"), u16 = new TextDecoder("utf-16le");
  for (let k = 0; k < n && out.length < ccp; k++) {
    const start = cp(k), end = Math.min(cp(k + 1), ccp);
    if (end <= start) continue;
    const fc = tv.getUint32(base + (n + 1) * 4 + k * 8 + 2, true);
    const compressed = (fc & 0x40000000) !== 0, off = compressed ? (fc & ~0x40000000) / 2 : fc;
    const len = end - start;
    out += compressed ? cp1252.decode(wd.subarray(off, off + len)) : u16.decode(wd.subarray(off, off + len * 2));
  }
  // 필드 코드는 결과만 남기고, 표 칸 표시·특수 문자를 정리한다.
  return out.replace(/\x13[^\x14\x15]*\x14?([^\x15]*)\x15/g, "$1").replace(/\x07/g, "\t").replace(/[\x01\x08\x0c]/g, "").replace(/\r/g, "\n").replace(/\x0b/g, "\n");
}

/** 구형 PowerPoint(.ppt): 슬라이드 목록(SlideListWithText)의 글자 레코드를 모은다. 마스터·노트는 건너뛴다. */
function pptText(map) {
  const s = content(findEntry(map, /(^|\/)PowerPoint Document$/));
  if (!s.length) throw new Error("PowerPoint 문서를 읽을 수 없습니다.");
  const dv = new DataView(s.buffer, s.byteOffset, s.byteLength), u16 = new TextDecoder("utf-16le"), l1 = new TextDecoder("windows-1252");
  const listed = [], drawn = [];
  const stack = [];   // 지금 안에 있는 컨테이너들: [종류, 인스턴스, 끝]
  for (let i = 0; i + 8 <= s.length;) {
    while (stack.length && i >= stack.at(-1)[2]) stack.pop();
    const vi = dv.getUint16(i, true), ver = vi & 0xf, inst = vi >> 4, type = dv.getUint16(i + 2, true), len = dv.getUint32(i + 4, true);
    if (ver === 0xf) {
      stack.push([type, inst, i + 8 + len]);
      if (type === 0x0ff0 && inst === 0) listed.push([]);        // 슬라이드 글 목록 시작
      if (type === 0x03ee) drawn.push([]);                       // 슬라이드 하나(도형 안의 글)
      i += 8; continue;
    }
    const inList = stack.some(([t, n]) => t === 0x0ff0 && n === 0);
    const inSlide = stack.some(([t]) => t === 0x03ee) && !stack.some(([t]) => t === 0x03f8 || t === 0x03f0 || t === 0x0ff0);
    if (inList && type === 0x03f3) listed.at(-1).push([]);       // SlidePersistAtom: 다음 슬라이드
    if (type === 0x0fa0 || type === 0x0fa8) {
      const t = (type === 0x0fa0 ? u16 : l1).decode(s.subarray(i + 8, i + 8 + len));
      if (inList && listed.at(-1).length) listed.at(-1).at(-1).push(t);
      else if (inSlide) drawn.at(-1).push(t);
    }
    i += 8 + len;
  }
  const clean = (slides) => slides.map((t) => t.flatMap((x) => x.split(/[\r\v]/)).filter((x) => x.trim() && x !== "*")).filter((t) => t.length);
  const a = clean(listed.flat()), b = clean(drawn);
  return a.length >= b.length ? a : b;
}

/** RTF → 글 */
function rtfText(bytes) {
  const src = new TextDecoder("latin1").decode(bytes);
  const cp = +(src.match(/\\ansicpg(\d+)/)?.[1] ?? 1252);
  let dec; try { dec = new TextDecoder(cp === 949 ? "euc-kr" : `windows-${cp}`); } catch { dec = new TextDecoder("windows-1252"); }
  let out = "", bytesBuf = [], skip = 0, uc = 1, pendingSkip = 0;
  const stack = [];
  const flush = () => { if (bytesBuf.length) { out += dec.decode(new Uint8Array(bytesBuf)); bytesBuf = []; } };
  const SKIP = /^(fonttbl|colortbl|stylesheet|info|pict|object|header|footer|headerl|headerr|footerl|footerr|listtable|listoverridetable|rsidtbl|generator|xmlnstbl|themedata|colorschememapping|datastore|latentstyles)$/;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "{") { stack.push([skip, uc]); continue; }
    if (c === "}") { [skip, uc] = stack.pop() ?? [0, 1]; continue; }
    if (c === "\\") {
      const m = /^\\([a-z]+)(-?\d+)? ?|^\\'([0-9a-f]{2})|^\\([^a-z])/i.exec(src.slice(i, i + 40));
      if (!m) continue;
      i += m[0].length - 1;
      if (m[3]) { if (!skip) { if (pendingSkip) pendingSkip--; else bytesBuf.push(parseInt(m[3], 16)); } continue; }
      if (m[4]) { if (m[4] === "*") skip = 1; else if (!skip && "\\{}".includes(m[4])) { flush(); out += m[4]; } else if (!skip && m[4] === "~") { flush(); out += " "; } continue; }
      const word = m[1], arg = m[2];
      if (SKIP.test(word)) { skip = 1; continue; }
      if (skip) continue;
      if (word === "uc") uc = +arg;
      else if (word === "u") { flush(); out += String.fromCharCode((+arg + 65536) % 65536); pendingSkip = uc; }
      else if (word === "par" || word === "line" || word === "row") { flush(); out += "\n"; }
      else if (word === "tab" || word === "cell") { flush(); out += "\t"; }
      continue;
    }
    if (skip || c === "\r" || c === "\n") continue;
    if (pendingSkip) { pendingSkip--; continue; }
    bytesBuf.push(c.charCodeAt(0));
  }
  flush();
  return out.trim();
}

/** ODF(.odt/.odp) 본문 글 */
function odfParagraphs(xml) {
  const out = [];
  for (const m of xml.matchAll(/<text:(p|h)\b[^>]*?(?:\/>|>([\s\S]*?)<\/text:\1>)/g)) {
    const t = unxml((m[2] ?? "").replace(/<text:s\b[^>]*\/>/g, " ").replace(/<text:tab\b[^>]*\/>/g, "\t").replace(/<text:line-break\b[^>]*\/>/g, "\n").replace(/<[^>]+>/g, ""));
    if (t.trim()) out.push(t);
  }
  return out;
}

/** CSV/TSV → 표 */
function csvTable(text, sep) {
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; if (rows.length >= 5000) break; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return `<table class="grid"><thead><tr>${(head ?? []).map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}

/** 아주 간단한 Markdown 표시 */
function markdown(md) {
  const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*]+)\*/g, "$1<i>$2</i>").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "<u>$1</u>");
  const lines = md.replace(/\r/g, "").split("\n");
  let html = "", list = null, code = null, para = [];
  const endPara = () => { if (para.length) { html += `<p>${inline(para.join(" "))}</p>`; para = []; } };
  const endList = () => { if (list) { html += `</${list}>`; list = null; } };
  for (const ln of lines) {
    if (code !== null) { if (/^```/.test(ln)) { html += `<pre>${esc(code)}</pre>`; code = null; } else code += (code ? "\n" : "") + ln; continue; }
    if (/^```/.test(ln)) { endPara(); endList(); code = ""; continue; }
    let m;
    if ((m = /^(#{1,6})\s+(.*)/.exec(ln))) { endPara(); endList(); html += `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`; }
    else if ((m = /^\s*([-*+]|\d+\.)\s+(.*)/.exec(ln))) { endPara(); const t = /\d/.test(m[1]) ? "ol" : "ul"; if (list !== t) { endList(); html += `<${t}>`; list = t; } html += `<li>${inline(m[2])}</li>`; }
    else if ((m = /^>\s?(.*)/.exec(ln))) { endPara(); endList(); html += `<blockquote>${inline(m[1])}</blockquote>`; }
    else if (/^\s*([-*_])\1{2,}\s*$/.test(ln)) { endPara(); endList(); html += "<hr>"; }
    else if (!ln.trim()) { endPara(); endList(); }
    else para.push(ln.trim());
  }
  if (code !== null) html += `<pre>${esc(code)}</pre>`;
  endPara(); endList();
  return html;
}

/** 한컴 복합 문서(OLE) 안의 미리보기 그림과 글 */
function hancomPreview(map) {
  const img = findEntry(map, /(^|\/)PrvImage(\.\w+)?$/i);
  const txt = findEntry(map, /(^|\/)PrvText(\.txt)?$/i);
  if (!img && !txt) return null;
  const text = txt ? new TextDecoder("utf-16le").decode(content(txt)) : "";   // 한컴 PrvText는 UTF-16LE
  return `${img ? `<figure class="preview"><img src="${imageUrl(content(img))}" alt=""></figure>` : ""}${text.trim() ? pre(text.trim()) : ""}`;
}

/** 압축 파일 안의 항목 목록 */
function archiveList(map) {
  const rows = [...map.entries()].filter(([k, e]) => k && e && e.type !== 1 && !k.endsWith("/") && !/(^|\/)\u0001Sh33tJ5$/.test(k)).slice(0, 3000);
  const size = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
  return `<table class="grid list"><thead><tr><th>이름</th><th>크기</th></tr></thead><tbody>${rows.map(([k, e]) => `<tr><td>${esc(k)}</td><td class="num">${size(e.size ?? content(e).length)}</td></tr>`).join("")}</tbody></table>`;
}

/** 전자책(EPUB): 차례대로 본문을 잇는다. */
function epubHtml(map) {
  const container = entryText(map.get("META-INF/container.xml"));
  const opfPath = container.match(/full-path="([^"]+)"/)?.[1];
  const opf = opfPath && entryText(map.get(opfPath));
  if (!opf) throw new Error("전자책을 읽을 수 없습니다.");
  const dir = opfPath.includes("/") ? opfPath.replace(/[^/]+$/, "") : "";
  const items = new Map([...opf.matchAll(/<item\b[^>]*>/g)].map((m) => [m[0].match(/\bid="([^"]+)"/)?.[1], m[0].match(/\bhref="([^"]+)"/)?.[1]]));
  const spine = [...opf.matchAll(/<itemref\b[^>]*idref="([^"]+)"/g)].map((m) => items.get(m[1])).filter(Boolean);
  return spine.map((href) => {
    const x = entryText(map.get(dir + decodeURIComponent(href)));
    return `<section class="chapter">${x.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? ""}</section>`;
  }).join("");
}

/** 글꼴 견본 */
function fontSample(bytes, ext) {
  const type = { ttf: "font/ttf", otf: "font/otf", woff: "font/woff", woff2: "font/woff2" }[ext];
  const sizes = [12, 18, 24, 36, 48, 72];
  return `<style>@font-face{font-family:"PreviewFont";src:url(data:${type};base64,${toBase64(bytes)})}</style>
    <div class="font">
      <p class="font-hero">가나다라 Aa</p>
      <p class="font-line">다람쥐 헌 쳇바퀴에 타고파. 한글 글꼴 미리보기</p>
      <p class="font-line">The quick brown fox jumps over the lazy dog. 0123456789 !?&amp;@#</p>
      ${sizes.map((s) => `<p style="font-family:PreviewFont;font-size:${s}px;margin:.25em 0"><span class="dim">${s}</span> 미리보기 Preview</p>`).join("")}
    </div>`;
}

/** @returns {Promise<{html: string, note?: string, raw?: boolean, wide?: boolean}>} */
export async function toHtml(bytes, ext) {
  const r = await convert(bytes, ext);
  // 한컴 문서의 옛한글은 한컴 전용 글자(사용자 정의 영역)로 저장돼 다른 글꼴에서는 네모로 보인다: 첫가끝 자모로 바꾼다.
  // (다른 문서의 사용자 정의 영역 글자는 기호 글꼴 등 다른 뜻일 수 있어 건드리지 않는다.)
  if (HANCOM_EXT.includes(ext.toLowerCase()) && /[\uE0BC-\uF8F7]/.test(r.html)) r.html = (await import("./hypua.js")).fixPuaHtml(r.html);
  return r;
}

async function convert(bytes, ext) {
  ext = ext.toLowerCase();
  // ── Word
  if (["docx", "docm", "dotx", "dotm"].includes(ext)) {
    await lib("vendor/mammoth.min.js");
    const r = await window.mammoth.convertToHtml({ arrayBuffer: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
    return { html: r.value, note: "Word가 없어 간단히 표시합니다. 레이아웃이 원본과 다를 수 있습니다." };
  }
  if (ext === "doc" || ext === "dot") {
    if (isZip(bytes)) return toHtml(bytes, "docx");
    if (!isOle(bytes)) { if (looksText(bytes)) return { html: /\\rtf/.test(new TextDecoder("latin1").decode(bytes.subarray(0, 16))) ? pre(rtfText(bytes)) : pre(decodeText(bytes)) }; throw new Error("Word 문서를 읽을 수 없습니다."); }
    return { html: docText(await entries(bytes)).split("\n").map((t) => (t.trim() ? `<p>${esc(t)}</p>` : "")).join(""), note: "Word가 없어 텍스트만 표시합니다." };
  }
  if (ext === "rtf") return { html: rtfText(bytes).split("\n").map((t) => `<p>${esc(t) || "&nbsp;"}</p>`).join(""), note: "서식 없이 텍스트만 표시합니다." };
  if (ext === "odt") {
    const map = await entries(bytes);
    return { html: paras(odfParagraphs(entryText(map.get("content.xml")))), note: "텍스트만 표시합니다." };
  }
  // ── 스프레드시트
  if (SHEET_EXT.includes(ext) && ext !== "numbers") {
    await lib("vendor/xlsx.min.js");
    const wb = readBook(bytes, { type: "array" });
    const html = wb.SheetNames.map((name) => {
      const table = window.XLSX.utils.sheet_to_html(wb.Sheets[name]).match(/<table[\s\S]*<\/table>/)?.[0] ?? "";
      return `<h2>${esc(name)}</h2>${table.replace("<table", '<table class="grid"')}`;
    }).join("");
    return { html, wide: true, note: "Excel이 없어 간단히 표시합니다. 서식과 차트는 표시되지 않습니다." };
  }
  // ── 프레젠테이션
  if (["pptx", "pptm", "ppsx", "potx"].includes(ext)) {
    const map = await entries(bytes);
    const slides = [...map.keys()].filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort(byNumber);
    if (!slides.length) throw new Error("슬라이드를 찾을 수 없습니다.");
    const html = slides.map((k, i) => {
      const ps = paragraphs(entryText(map.get(k)), "a:p", "a:t");
      return `<section class="slide"><span class="no">${i + 1}</span>${paras(ps) || "<p class='dim'>(텍스트 없음)</p>"}</section>`;
    }).join("");
    return { html, note: "PowerPoint가 없어 텍스트만 표시합니다." };
  }
  if (ext === "ppt" || ext === "pps" || ext === "pot") {
    const slides = pptText(await entries(bytes));
    return { html: slides.map((t, i) => `<section class="slide"><span class="no">${i + 1}</span>${paras(t)}</section>`).join("") || "<p class='dim'>(텍스트 없음)</p>", note: "PowerPoint가 없어 텍스트만 표시합니다." };
  }
  if (ext === "odp") {
    const xml = entryText((await entries(bytes)).get("content.xml"));
    const pages = xml.split(/<draw:page\b/).slice(1);
    return { html: pages.map((p, i) => `<section class="slide"><span class="no">${i + 1}</span>${paras(odfParagraphs(p))}</section>`).join(""), note: "텍스트만 표시합니다." };
  }
  // ── 애플 iWork(Pages·Numbers·Keynote): 안에 든 미리보기 그림
  if (ext === "pages" || ext === "numbers" || ext === "key") {
    const map = await entries(bytes);
    const img = findEntry(map, /(^|\/)(preview|Thumbnail)\.(jpg|jpeg|png)$/i);
    if (!img) throw new Error("미리보기 그림이 없는 문서입니다.");
    return { html: `<figure class="preview"><img src="${imageUrl(content(img))}" alt=""></figure>`, note: "첫 페이지 미리보기만 표시합니다." };
  }
  // ── 한컴
  if (ext === "hwpx" || ext === "owpml") {
    const map = await entries(bytes);
    const secs = [...map.keys()].filter((k) => /^Contents\/section\d+\.xml$/i.test(k)).sort(byNumber);
    if (!secs.length) { const p = hancomPreview(map); if (p) return { html: p }; throw new Error("본문을 찾을 수 없습니다."); }
    return { html: paras(secs.flatMap((k) => paragraphs(entryText(map.get(k)), "hp:p", "hp:t"))), note: "표와 그림 없이 텍스트만 표시합니다." };
  }
  if (ext === "hwpml") return { html: paras(paragraphs(decodeText(bytes), "P", "CHAR")), note: "텍스트만 표시합니다." };
  if (ext === "hwp" || ext === "hwt") {
    if (isZip(bytes)) return toHtml(bytes, "hwpx");
    const note = "일부 서식이 원본과 다를 수 있습니다.";
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;left:-99999px;top:0;width:1000px";
    document.body.append(box);
    try {
      const { Viewer } = await import("./vendor/hwp.js");
      new Viewer(box, bytes, { type: "array" });
      // 뷰어가 만든 머리말(쪽 번호·인쇄 단추)은 빼고 쪽만 가져온다.
      // 쪽 상자만(쪽 안의 감시용 2px 줄은 빼고). 뷰어는 구역(섹션)마다 종이 높이로 고정된 상자 하나를 만들어,
      // 글이 한 쪽을 넘으면 상자 밖으로 넘친다: 높이는 최소 높이로 바꿔 글만큼 늘어나게 하고, 여백을 포함한 크기로 맞춘다.
      const pages = [...box.querySelectorAll("[data-page-number]:not(.hwpjs-observer)")].filter((p) => !p.parentElement?.closest("[data-page-number]"));
      for (const p of pages) {
        p.querySelectorAll(".hwpjs-observer").forEach((n) => n.remove());
        if (p.style.height) { p.style.minHeight = p.style.height; p.style.height = "auto"; }
        p.style.boxSizing = "border-box";
      }
      if (box.innerText.trim()) return { html: `<div class="hwp">${pages.length ? pages.map((p) => p.outerHTML).join("") : box.innerHTML}</div>`, raw: true, note };
    } catch {} finally { box.remove(); }
    // 내장 뷰어가 못 읽는 문서(옛 판, 배포용 등): 파일에 들어 있는 미리보기 그림과 글이라도 보여 준다.
    const p = hancomPreview(await entries(bytes));
    if (!p) throw new Error("이 한글 문서를 열 수 없습니다.");
    return { html: p, note: "문서에 저장된 미리보기만 표시합니다." };
  }
  if (["cell", "nxl", "show", "hpt"].includes(ext)) {
    // 한셀·한쇼: 문서에 들어 있는 첫 페이지 미리보기 그림과 글
    const map = await entries(bytes);
    const p = hancomPreview(map);
    if (!p) throw new Error("미리보기가 저장되지 않은 문서입니다.");
    return { html: p, note: "문서에 저장된 첫 페이지 미리보기를 표시합니다." };
  }
  // ── 압축·전자책·글꼴
  if (ext === "epub") return { html: epubHtml(await entries(bytes)), note: "그림 없이 본문만 표시합니다." };
  if (ARCHIVE_EXT.includes(ext)) return { html: archiveList(await entries(bytes)) };
  if (FONT_EXT.includes(ext)) return { html: fontSample(bytes, ext) };
  // ── 글 파일
  if (TEXT_EXT.includes(ext) || ext === "" || looksText(bytes)) {
    const text = decodeText(bytes);
    if (ext === "csv" || ext === "tsv") return { html: csvTable(text, ext === "tsv" ? "\t" : text.split("\n", 1)[0].includes("\t") && !text.split("\n", 1)[0].includes(",") ? "\t" : ","), wide: true };
    if (ext === "md" || ext === "markdown") return { html: `<article class="md">${markdown(text)}</article>` };
    if (ext === "json" || ext === "jsonc") { try { return { html: `<pre class="code">${esc(JSON.stringify(JSON.parse(text), null, 2))}</pre>` }; } catch {} }
    if (ext === "html" || ext === "htm" || ext === "xhtml") return { html: text.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? text, note: "스크립트 없이 표시합니다." };
    return { html: `<pre class="code">${esc(text)}</pre>` };
  }
  throw new Error("지원하지 않는 파일 형식입니다.");
}

/** 문서에서 온 HTML에서 스크립트·링크 등 동작하는 요소를 걷어 낸다. */
export function sanitize(html) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  doc.querySelectorAll("script,iframe,object,embed,link,meta,base,form,input,button,svg,frame,frameset,noscript,template").forEach((n) => n.remove());
  for (const el of doc.body.querySelectorAll("*")) {
    for (const a of [...el.attributes]) {
      const n = a.name.toLowerCase();
      if (n.startsWith("on") || n === "href" || n === "target" || n === "srcdoc" || n === "srcset" || n === "action" || n === "formaction" || n === "xlink:href" ||
          (n === "src" && !/^(data:image\/|blob:)/i.test(a.value)) || (n === "style" && /url\(/i.test(a.value) && !/url\(\s*["']?data:/i.test(a.value))) el.removeAttribute(a.name);
    }
  }
  // 문서 안의 style 요소는 바깥 주소를 불러오지 못하게 url()을 data: 말고는 지운다.
  for (const st of doc.querySelectorAll("style")) st.textContent = st.textContent.replace(/url\(\s*(?!["']?data:)[^)]*\)/gi, "none").replace(/@import[^;]*;/gi, "");
  return doc.body.innerHTML;
}

export const FRAME_CSS = `
  :root { color-scheme: light; }
  html { background: #f2f2f7; touch-action: pan-x pan-y; }
  body { margin: 0; padding: 28px 24px 40px; font: 15px/1.65 "Segoe UI Variable Text", "Segoe UI", "Malgun Gothic", "맑은 고딕", sans-serif; color: #1d1d1f; -webkit-font-smoothing: antialiased; }
  body > .sheet { background: #fff; max-width: 860px; margin: 0 auto; padding: 52px 60px; border-radius: 14px; box-shadow: 0 1px 2px rgba(0,0,0,.06), 0 8px 30px rgba(0,0,0,.08); overflow-x: auto; }
  body > .sheet.wide { max-width: none; width: max-content; min-width: min(860px, 100%); padding: 28px 32px; }
  h1, h2, h3 { line-height: 1.3; letter-spacing: -.01em; } h2 { font-size: 17px; margin: 28px 0 10px; } h2:first-child { margin-top: 0; }
  table { border-collapse: collapse; margin: 8px 0 20px; font-size: 13.5px; } td, th { border: 1px solid #e3e3e8; padding: 4px 10px; vertical-align: top; }
  table.grid th { background: #f5f5f7; font-weight: 600; position: sticky; top: 0; } table.grid tr:nth-child(even) td { background: #fafafc; }
  table.list { width: 100%; } td.num { text-align: right; white-space: nowrap; color: #6e6e73; font-variant-numeric: tabular-nums; }
  img { max-width: 100%; height: auto; }
  pre { margin: 0; white-space: pre-wrap; word-break: break-word; font: 13px/1.6 "Cascadia Code", Consolas, "D2Coding", "Malgun Gothic", monospace; }
  pre.code { tab-size: 4; }
  code { font: 12.5px "Cascadia Code", Consolas, monospace; background: #f2f2f7; padding: 1px 5px; border-radius: 5px; }
  blockquote { margin: 8px 0; padding: 2px 14px; border-left: 3px solid #d2d2d7; color: #515154; }
  .md h1 { font-size: 26px; } .md h2 { font-size: 21px; } .md h3 { font-size: 17px; } hr { border: 0; border-top: 1px solid #e3e3e8; margin: 20px 0; }
  .slide { position: relative; border: 1px solid #e3e3e8; border-radius: 12px; padding: 22px 26px 14px 58px; margin-bottom: 16px; aspect-ratio: auto; }
  .slide .no { position: absolute; left: 18px; top: 22px; font-size: 12px; font-weight: 600; color: #8e8e93; }
  .slide p:first-of-type { font-size: 18px; font-weight: 600; }
  .dim { color: #8e8e93; }
  figure.preview { margin: 0 0 18px; text-align: center; } figure.preview img { border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,.1), 0 0 0 1px rgba(0,0,0,.06); }
  .font-hero { font-family: PreviewFont; font-size: 84px; line-height: 1.1; margin: 0 0 14px; }
  .font-line { font-family: PreviewFont; font-size: 22px; margin: 0 0 10px; } .font .dim { display: inline-block; width: 34px; font: 11px "Segoe UI", sans-serif; }
  .chapter { margin-bottom: 32px; }
  .ohg { font-family: "함초롬바탕", "HCR Batang", "함초롬돋움", "HCR Dotum", "Malgun Gothic", "맑은 고딕", "Noto Serif KR", "Noto Sans KR", sans-serif; }
  .hwp > [data-page-number] { position: relative; margin: 0 auto 18px !important; box-shadow: 0 1px 2px rgba(0,0,0,.06), 0 8px 30px rgba(0,0,0,.08); border-radius: 4px; }
  @media (prefers-color-scheme: dark) { html { background: #1f1f23; } }
  @media print { html { background: #fff; } body { padding: 0; } body > .sheet { box-shadow: none; padding: 0; max-width: none; border-radius: 0; } }
`;

/**
 * 표 파일을 읽는다. 속이 HTML이나 줄 글인 .xls(은행·행정 사이트에서 내려받은 것)는 읽는 쪽이 값을 어림해 앞자리 0이나 긴 번호를 바꿔 버리므로
 * 적힌 글을 그대로 두고, 틀림없는 수(금액·백분율 포함)만 보이는 꼴을 지켜 수로 바꾼다. wb.asText: 그렇게 읽었는가
 */
export function readBook(bytes, opt) {
  const X = window.XLSX, ole = bytes[0] === 0xd0 && bytes[1] === 0xcf, zip = bytes[0] === 0x50 && bytes[1] === 0x4b, biff = bytes[0] === 9 && bytes[1] <= 8;
  const head = ole || zip || biff ? "" : new TextDecoder("latin1").decode(bytes.subarray(0, 4000)).replace(/\0/g, "");
  if (!head || !looksText(bytes) || /urn:schemas-microsoft-com:office:spreadsheet"/.test(head)) return X.read(bytes, opt);
  const wb = X.read(decodeText(bytes), { ...opt, type: "string", raw: true });   // 완성형(EUC-KR)으로 적힌 것도 많다
  for (const ws of Object.values(wb.Sheets)) for (const c of Object.values(ws)) {
    const m = c?.t === "s" && /^\s*(-?)(0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(\.\d+)?(%?)\s*$/.exec(c.v); if (!m || (m[2] + (m[3] ?? "")).replace(/\D/g, "").length > 15) continue;
    const text = c.v.trim(), v = Number(text.replace(/[,%]/g, ""));
    c.t = "n"; c.v = m[4] ? Number((v / 100).toPrecision(15)) : v; delete c.h; delete c.r; delete c.w;
    if (m[3] || m[4] || m[2].includes(",")) { c.z = (m[2].includes(",") ? "#,##0" : "0") + (m[3] ? "." + "0".repeat(m[3].length - 1) : "") + m[4]; c.w = text; }
  }
  wb.asText = true;
  return wb;
}
