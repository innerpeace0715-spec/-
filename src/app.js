// 미리보기: PDF·이미지·문서·동영상을 열고, 보고, 표시하는 뷰어.
import * as pdfjs from "./vendor/pdf.min.js";
import { toHtml, sanitize, FRAME_CSS, OFFICE_EXT, HTML_EXT, TEXT_EXT, kindName, looksText } from "./docs.js";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdf.worker.min.js", import.meta.url).href;
const VENDOR = new URL("./vendor/", import.meta.url).href;

const T = window.__TAURI__ ?? null;          // 브라우저에서 열면 null (시험용 대체 경로 사용)
const PEEK = new URLSearchParams(location.search).has("peek");   // 빠른 미리보기 창
const BASE = 96 / 72;                        // 100%에서 PDF 1pt가 차지하는 CSS 픽셀
const MAX_PIXELS = 16e6;                     // 쪽 하나에 쓰는 캔버스 픽셀 상한
const FONT = '"Segoe UI", "Malgun Gothic", "맑은 고딕", sans-serif';
const LINE = 1.3;
const HL_ALPHA = 0.4;
const COLOR_NAME = { "#1b1b1b": "검정", "#e5484d": "빨강", "#f76b15": "주황", "#ffd60a": "노랑", "#30a46c": "초록", "#0090ff": "파랑", "#8e4ec6": "보라" };
const COLORS = ["#1b1b1b", "#e5484d", "#f76b15", "#ffd60a", "#30a46c", "#0090ff", "#8e4ec6"];
const IMAGE_EXT = ["png", "jpg", "jpeg", "jfif", "pjpeg", "webp", "gif", "bmp", "dib", "avif", "apng", "svg", "ico", "cur"];
const VIDEO_EXT = ["mp4", "m4v", "webm", "mov", "mkv", "ogv", "3gp", "ts", "m2ts", "mpg", "mpeg", "avi", "wmv"];
const AUDIO_EXT = ["mp3", "wav", "m4a", "m4b", "aac", "ogg", "oga", "opus", "flac", "weba", "wma"];
const MEDIA_EXT = [...VIDEO_EXT, ...AUDIO_EXT];
const ALL_EXT = ["pdf", ...IMAGE_EXT, ...new Set([...OFFICE_EXT, ...HTML_EXT]), ...MEDIA_EXT];

const $ = (id) => document.getElementById(id);
const viewer = $("viewer"), pagesEl = $("pages"), side = $("side"), frame = $("frame"), video = $("video");

const S = {
  kind: null, doc: null, bytes: null, name: "", path: null, locked: false,
  pages: [], zoom: 1, tool: "hand", current: 0,
  undo: [], redo: [], dirty: false,
  cfg: { pen: { color: "#1b1b1b", width: 3 }, hl: { color: "#ffd60a", width: 14 }, text: { color: "#1b1b1b", width: 6 }, eraser: { mode: localStorage.getItem("eraser") === "pixel" ? "pixel" : "stroke", width: 10 } },
  hits: [], hitIdx: -1, findToken: 0, docToken: 0,
  keys: { hand: "v", pen: "p", hl: "h", eraser: "e", text: "t", sign: "g", region: "q" },
};
const TOOL_LABEL = { hand: "선택", pen: "펜", hl: "형광펜", eraser: "지우개", text: "텍스트", sign: "서명", region: "서클 투 서치" };
/* 메뉴 단축키. 값은 "C-KeyS"처럼 조합 키(C=Ctrl, A=Alt, S=Shift) + 키 코드. */
const ACTIONS = {
  open: ["열기", "C-KeyO"], save: ["저장", "C-KeyS"], find: ["찾기", "C-KeyF"], print: ["인쇄", "C-KeyP"], ocr: ["텍스트 인식", "C-KeyR"],
  side: ["사이드바", "C-KeyB"], undo: ["실행 취소", "C-KeyZ"], redo: ["다시 실행", "C-KeyY"],
  zoomIn: ["확대", "C-Equal"], zoomOut: ["축소", "C-Minus"], fit: ["너비 맞춤", "C-Digit0"], actual: ["실제 크기", "C-Digit1"],
  full: ["전체 화면", "F11"], main: ["메인으로 전환", "C-KeyM"], close: ["창 닫기", "C-KeyW"], keys: ["단축키", "C-Comma"],
};
const EXTRA_COMBO = { "CS-KeyZ": "redo", "C-NumpadAdd": "zoomIn", "CS-Equal": "zoomIn", "C-NumpadSubtract": "zoomOut" };
const RESERVED_COMBO = ["C-KeyC", "C-KeyV", "C-KeyX", "C-KeyA", "F5", "S-F5", "C-F5", "A-F4"];
const BROWSER_COMBO = ["C-KeyR", "CS-KeyR", "C-KeyF", "C-KeyG", "CS-KeyG", "C-KeyP", "CS-KeyP", "C-KeyJ", "C-KeyU", "C-KeyH", "CS-KeyI", "F3", "S-F3", "F7", "F12"];
S.akeys = Object.fromEntries(Object.entries(ACTIONS).map(([k, v]) => [k, v[1]]));
const TOOL_KEYS = { ...S.keys };
function loadKeys() {
  Object.assign(S.keys, TOOL_KEYS);
  for (const k of Object.keys(ACTIONS)) S.akeys[k] = ACTIONS[k][1];
  try { Object.assign(S.keys, JSON.parse(localStorage.getItem("keys") ?? "{}")); } catch {}
  try { const a = JSON.parse(localStorage.getItem("akeys") ?? "{}"); for (const k of Object.keys(S.akeys)) if (typeof a[k] === "string") S.akeys[k] = a[k]; } catch {}
}
loadKeys();
window.addEventListener("storage", () => { loadKeys(); applyKeys(); });   // 다른 창(빠른 미리보기)에도 바로 반영
/** 도구별 굵기 단계(굿노트처럼 세 가지 중에서 고른다) */
const SIZES = { pen: [1.5, 3, 6], hl: [9, 14, 22], text: [3, 6, 12], eraser: [4, 10, 18] };
try {
  const saved = JSON.parse(localStorage.getItem("cfg") ?? "{}");
  for (const t of ["pen", "hl", "text", "eraser"]) if (saved[t]) {
    if (/^#[0-9a-f]{6}$/i.test(saved[t].color ?? "")) S.cfg[t].color = saved[t].color;
    if (SIZES[t].includes(saved[t].width)) S.cfg[t].width = saved[t].width;
  }
} catch {}
const saveCfg = () => localStorage.setItem("cfg", JSON.stringify(S.cfg));
window.__app = S; // 시험 스크립트용
if (PEEK) document.body.classList.add("peek", "noside");

// ───────────────────────── 공통 도우미 ─────────────────────────
let toastTimer;
function toast(msg, ms = 3200) {
  const el = $("toast");
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer);
  if (ms) toastTimer = setTimeout(() => (el.hidden = true), ms);
}
const scale = () => S.zoom * BASE;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const extOf = (name) => (name.match(/\.([^.\\/]+)$/)?.[1] ?? "").toLowerCase();
const baseName = (p) => p.replace(/[\\/]+$/, "").replace(/^.*[\\/]/, "") || p;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/** 대화상자를 띄우고 누른 단추의 값을 돌려준다. Esc는 null. */
function dialog({ title, body = [], buttons }) {
  const dlg = $("dlg");
  return new Promise((resolve) => {
    const done = (v) => { dlg.close(); dlg.replaceChildren(); resolve(v); };
    const foot = el("div", { className: "foot" }, ...buttons.map((b) => el("button", {
      className: "tb" + (b.accent ? " accent" : ""), textContent: b.label, onclick: () => done(typeof b.value === "function" ? b.value() : b.value),
    })));
    dlg.replaceChildren(el("h3", { textContent: title }), el("div", { className: "body" }, ...body), foot);
    dlg.oncancel = (e) => { e.preventDefault(); done(null); };
    dlg.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter" && !e.isComposing && e.target.tagName !== "BUTTON") { e.preventDefault(); foot.querySelector(".accent")?.click(); }
    };
    dlg.showModal();
    (dlg.querySelector("input") ?? foot.querySelector(".accent"))?.focus();
  });
}

async function confirmDiscard() {
  if (!S.dirty || PEEK) return true;
  const msg = "저장하지 않은 변경 사항이 있습니다. 저장하지 않고 계속하시겠습니까?";
  if (T) return await T.dialog.ask(msg, { title: "미리보기", kind: "warning" });
  return confirm(msg);
}

function setDirty(v) {
  S.dirty = v;
  const title = S.name ? `${v ? "● " : ""}${S.name} - 미리보기` : "미리보기";
  document.title = title;
  T?.window.getCurrentWindow().setTitle(title).catch(() => {});
}

function openExternal(url) {
  if (T?.opener) T.opener.openUrl(url).catch((e) => toast(`브라우저를 열 수 없습니다. (${e})`));
  else window.open(url, "_blank", "noopener");
}

// ───────────────────────── 열기 ─────────────────────────
async function pickAndOpen() {
  if (!T) return $("filePick").click();
  const path = await T.dialog.open({ multiple: false, filters: [{ name: "모든 파일", extensions: ["*"] }, { name: "문서·이미지·미디어", extensions: ALL_EXT }] });
  if (path) await openPath(path);
}

const MB = 1048576;
const readPath = async (path, max) => new Uint8Array(await T.core.invoke("read_file", { path, max }));
/** 여는 요청의 순번. 여는 도중 다른 파일을 열면 앞선 요청은 화면에 반영하지 않는다. */
let openSeq = 0;
class Stale extends Error {}
const fresh = (seq) => { if (seq !== openSeq) throw new Stale(); };

/** 파일 앞부분으로 알아보는 형식 */
function sniff(h) {
  const at = (i, ...v) => v.every((x, k) => h[i + k] === x);
  if (new TextDecoder("latin1").decode(h.subarray(0, 1024)).includes("%PDF-")) return "pdf";
  if (at(0, 0x89, 0x50, 0x4e, 0x47) || at(0, 0xff, 0xd8, 0xff) || at(0, 0x47, 0x49, 0x46, 0x38) || (at(0, 0x42, 0x4d) && [12, 40, 52, 56, 108, 124].includes(h[14] | (h[15] << 8))) || (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50))) return "image";
  if (at(0, 0x50, 0x4b, 0x03, 0x04)) return "zip";
  if (at(0, 0xd0, 0xcf, 0x11, 0xe0)) return "ole";
  return looksText(h) ? "text" : null;
}

async function openPath(path) {
  if (!(await confirmDiscard())) return;
  const seq = ++openSeq;
  const name = baseName(path), ext = extOf(name);
  let info = null;
  try {
    info = await T.core.invoke("file_info", { path }).catch(() => null);
    fresh(seq);
    if (info?.dir) return showInfo(name, path, info);
    const cap = (TEXT_EXT.includes(ext) ? 16 : PEEK ? 400 : 1500) * MB;
    if (MEDIA_EXT.includes(ext)) {
      openMedia(path, name, path, AUDIO_EXT.includes(ext), info);
    } else if (!ALL_EXT.includes(ext)) {
      // 확장자로 모르는 파일: 앞부분을 보고 글이면 글로, PDF·그림이면 그대로, 압축·복합 문서면 안을 열어 본다.
      const head = info?.size === 0 ? new Uint8Array() : new Uint8Array(await T.core.invoke("read_head", { path, len: 65536 }));
      fresh(seq);
      const kind = head.length ? sniff(head) : "text";
      if (!kind) return showInfo(name, path, info);
      const bytes = head.length < 65536 ? head : await readPath(path, (kind === "text" ? 16 : PEEK ? 400 : 1500) * MB);
      fresh(seq);
      if (kind === "pdf" || kind === "image") await openBytes(bytes, name, path, seq);
      else if (kind === "text") await openHtml(bytes, "txt", name, path, seq);
      else {
        // zip이면 안에 든 항목 목록을, 복합 문서면 한컴·오피스 형식으로 차례로 시도한다.
        let ok = false;
        for (const t of kind === "zip" ? ["docx", "xlsx", "pptx", "hwpx", "zip"] : ["hwp", "doc", "xls", "ppt", "cell"]) {
          try { await openHtml(bytes, t, name, path, seq); ok = true; break; } catch (e) { if (e instanceof Stale) throw e; }
        }
        if (!ok) return showInfo(name, path, info);
      }
    } else {
      let done = false, why = "";
      if (OFFICE_EXT.includes(ext)) {
        const quick = HTML_EXT.includes(ext);
        const conv = T.core.invoke("convert_office", { path }).then((pdf) => ({ pdf }), (e) => ({ err: String(e?.message ?? e) }));
        // 전에 바꿔 둔 결과가 있으면 곧바로 온다. 아니면 기다리지 않고 간이 보기부터 띄운다.
        let r = await Promise.race([conv, new Promise((res) => setTimeout(() => res(null), quick ? 150 : 2 ** 30))]);
        fresh(seq);
        if (!r) {
          try {
            await openHtml(await readPath(path, cap), ext, name, path, seq, "원본 레이아웃을 불러오는 중…", 0);
            done = true;
          } catch (e) { if (e instanceof Stale) throw e; toast("원본 레이아웃을 불러오는 중…", 0); }
          r = await conv;
          fresh(seq);
        }
        if (r.pdf) {
          await openBytes(await readPath(r.pdf), name, path, seq);
          $("toast").hidden = true;
          done = true;
        } else {
          why = r.err;
          if (done && !PEEK) toast(/설치/.test(why) ? "Office가 없어 간단히 표시합니다. 레이아웃이 원본과 다를 수 있습니다." : `원본 레이아웃으로 바꾸지 못해 간단히 표시합니다. (${why})`, 5000);
          else $("toast").hidden = true;
        }
      }
      if (!done) {
        const bytes = await readPath(path, cap);
        fresh(seq);
        if (HTML_EXT.includes(ext)) await openHtml(bytes, ext, name, path, seq);
        else await openBytes(bytes, name, path, seq, ext);
      }
    }
    if (/miribogi-screen\.bmp$/i.test(path)) { fresh(seq); await startScreenSearch(seq); return; }
    if ($("toast").textContent === "여는 중…") $("toast").hidden = true;
    if (!PEEK) remember(path);
  } catch (e) {
    if (e instanceof Stale) return;
    $("toast").hidden = true;
    const msg = String(e?.message ?? e);
    if (PEEK || !S.kind) showInfo(name, path, info, msg);
    else toast(`파일을 열 수 없습니다. (${msg})`);
  }
}

async function openFileObject(file) {
  if (!file || !(await confirmDiscard())) return;
  const seq = ++openSeq;
  const ext = extOf(file.name);
  const info = { size: file.size, modified: file.lastModified };
  try {
    if (MEDIA_EXT.includes(ext)) return openMedia(URL.createObjectURL(file), file.name, null, AUDIO_EXT.includes(ext), info, true);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (HTML_EXT.includes(ext)) await openHtml(bytes, ext, file.name, null, seq);
    else if (ext === "pdf" || IMAGE_EXT.includes(ext)) await openBytes(bytes, file.name, null, seq, ext);
    else {
      const kind = bytes.length ? sniff(bytes.subarray(0, 65536)) : "text";
      if (kind === "pdf" || kind === "image") await openBytes(bytes, file.name, null, seq);
      else if (kind === "text") await openHtml(bytes, "txt", file.name, null, seq);
      else if (kind === "zip") await openHtml(bytes, "zip", file.name, null, seq);
      else showInfo(file.name, null, info);
    }
  } catch (e) {
    if (e instanceof Stale) return;
    if (!S.kind) showInfo(file.name, null, info, String(e?.message ?? e));
    else toast(`파일을 열 수 없습니다. (${e?.message ?? e})`);
  }
}

/** 열려 있던 문서를 치우고 새 문서의 공통 상태를 잡는다. */
function resetDoc(kind, name, path) {
  closeEditor(false); closeRegion();
  if ($("dlg").open) $("dlg").dispatchEvent(new Event("cancel"));
  S.doc?.destroy();
  pageIO?.disconnect(); thumbIO?.disconnect();
  pagesEl.replaceChildren(); side.replaceChildren();
  frame.removeAttribute("srcdoc");
  video.onerror = null; video.pause(); video.removeAttribute("src"); video.load();
  S.findToken++; S.docToken++;
  if (ocrRun) { ocrRun = null; if (/^텍스트 인식/.test($("toast").textContent)) $("toast").hidden = true; }
  if (screenSide !== null) { document.body.classList.toggle("noside", screenSide); screenSide = null; }
  Object.assign(S, { kind, doc: null, bytes: null, name, path, locked: false, pages: [], undo: [], redo: [], hits: [], hitIdx: -1, current: 0, zoom: 1, ocrAuto: false, converted: false });
  document.body.dataset.kind = kind ?? "";
  document.body.classList.toggle("empty", !kind);
  $("info").hidden = true; document.body.classList.remove("info");
  $("docName").textContent = name; $("pageInfo").textContent = "";
  $("findCount").textContent = "";
  $("btnZoom").textContent = "100%";
  setDirty(false); updateButtons(); showOpts();
}

/** 화면을 찍은 그림이 열렸을 때: 창을 키우고 바로 서클 투 서치를 시작한다. */
let screenSide = null;   // 화면 검색 전의 축소판 숨김 상태(다음 문서를 열 때 되돌린다)
async function startScreenSearch(seq) {
  S.name = "화면 검색"; S.path = null; $("docName").textContent = S.name; setDirty(false);
  screenSide = document.body.classList.contains("noside");
  document.body.classList.add("noside");
  try { await T.window.getCurrentWindow().maximize(); } catch {}
  await new Promise((r) => setTimeout(r, 120));
  const p = S.pages[0];
  if (seq !== openSeq || !p) return;
  setZoom(Math.min(fitZoom(), (viewer.clientHeight - 84 - 28) / (p.h * BASE)));
  await setTool("region");
  toast("검색할 부분을 동그라미로 표시하세요.", 5000);
}

const RUNNABLE = /^(exe|com|scr|msi|msix|appx|bat|cmd|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|hta|lnk|url|reg|cpl|jar|pif|application)$/;
function fmtSize(n) {
  if (n == null) return "";
  const u = ["바이트", "KB", "MB", "GB", "TB"];
  let i = 0, v = n;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return i ? `${v.toFixed(v < 10 ? 1 : 0)} ${u[i]}` : `${n.toLocaleString("ko-KR")}바이트`;
}
const fmtDate = (ms) => (ms ? new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeStyle: "short" }).format(new Date(ms)) : "");

/** 내용을 보여 줄 수 없는 파일·폴더: 정보 카드 */
function showInfo(name, path, info, msg = "") {
  resetDoc(null, name, null);
  $("toast").hidden = true;
  document.body.classList.add("info");
  const ext = extOf(name), dir = !!info?.dir;
  $("infoIcon").className = "ficon " + (dir ? "folder" : fileTone(ext));
  $("infoBadge").textContent = dir ? "" : (ext || "").toUpperCase().slice(0, 5);
  $("infoName").textContent = name;
  $("infoKind").textContent = [kindName(ext, dir), dir ? `항목 ${((info.files ?? 0) + (info.dirs ?? 0)).toLocaleString("ko-KR")}개` : fmtSize(info?.size)].filter(Boolean).join(" · ");
  const rows = [];
  if (dir) rows.push(["폴더", `${(info.dirs ?? 0).toLocaleString("ko-KR")}개`], ["파일", `${(info.files ?? 0).toLocaleString("ko-KR")}개`]);
  else if (info?.size != null && info.size >= 1024) rows.push(["크기", `${fmtSize(info.size)} (${info.size.toLocaleString("ko-KR")}바이트)`]);
  if (info?.modified) rows.push(["수정한 날짜", fmtDate(info.modified)]);
  if (info?.created) rows.push(["만든 날짜", fmtDate(info.created)]);
  if (path) rows.push(["위치", path.replace(/[\\/][^\\/]*$/, "") || path]);
  $("infoRows").replaceChildren(...rows.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v, title: v })]));
  $("infoMsg").textContent = msg;
  $("infoMsg").hidden = !msg;
  const canOpen = T?.opener && path && !dir && !RUNNABLE.test(ext);
  $("infoOpen").hidden = !canOpen;
  $("infoOpen").onclick = () => T.opener.openPath(path).catch((e) => toast(`열 수 없습니다. (${e})`));
  $("infoReveal").hidden = !(T?.opener && path);
  $("infoReveal").onclick = () => T.opener.revealItemInDir(path).catch((e) => toast(`열 수 없습니다. (${e})`));
  if (path && !dir) S.path = path;   // 미리보기에서 Enter로 메인 창에 넘길 수 있게
  $("info").hidden = false;
}

/** 확장자별 아이콘 색 */
function fileTone(ext) {
  const k = kindName(ext);
  if (/한글|Word/.test(k)) return "blue";
  if (/스프레드|한셀|CSV/.test(k)) return "green";
  if (/프레젠|한쇼/.test(k)) return "orange";
  if (/PDF/.test(k)) return "red";
  if (/이미지/.test(k)) return "teal";
  if (/동영상|오디오/.test(k)) return "purple";
  if (/압축|전자책|디스크/.test(k)) return "yellow";
  if (/코드|JSON|웹|Markdown/.test(k)) return "indigo";
  return "gray";
}

function askPassword(wrong) {
  const input = el("input", { type: "password", autocomplete: "off" });
  return dialog({
    title: "암호로 보호된 PDF",
    body: [el("span", { textContent: wrong ? "암호가 올바르지 않습니다. 다시 입력하세요." : "문서를 열려면 암호를 입력하세요." }), input],
    buttons: [{ label: "열기", accent: true, value: () => input.value }, { label: "취소", value: null }],
  });
}

/** 브라우저가 그대로 못 여는 그림(SVG 등)은 img 요소로 풀어 그린다. */
async function decodeImage(bytes, ext) {
  try { return await createImageBitmap(new Blob([bytes])); } catch {}
  const head = new TextDecoder().decode(bytes.subarray(0, 512));
  const type = ext === "svg" || /<svg[\s>]/i.test(head) ? "image/svg+xml" : ext === "ico" || ext === "cur" ? "image/x-icon" : ext === "avif" ? "image/avif" : "";
  const url = URL.createObjectURL(new Blob([bytes], type ? { type } : {}));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let w = img.naturalWidth || 800, h = img.naturalHeight || 600;
    if (type === "image/svg+xml" && Math.max(w, h) < 1200) { const k = 1200 / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }   // 선 그림은 크게 그려 둔다
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    c.getContext("2d").drawImage(img, 0, 0, w, h);
    return await createImageBitmap(c);
  } catch { throw new Error("지원하지 않는 이미지 형식입니다."); }
  finally { URL.revokeObjectURL(url); }
}

async function openBytes(bytes, name, path = null, seq = ++openSeq, ext = extOf(name)) {
  const isPdf = new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-");
  let doc = null, pages = [], locked = false;
  if (isPdf) {
    const task = pdfjs.getDocument({
      data: bytes.slice(), cMapUrl: VENDOR + "cmaps/", cMapPacked: true,
      standardFontDataUrl: VENDOR + "standard_fonts/", isEvalSupported: false,
    });
    let cancelled = false;
    task.onPassword = (update, reason) => {
      locked = true;
      $("toast").hidden = true;
      // 미리보기 창은 초점이 없어 암호를 받을 수 없다. 뷰어에서 열도록 안내한다.
      if (PEEK) { cancelled = true; task.destroy(); return; }
      askPassword(reason === pdfjs.PasswordResponses.INCORRECT_PASSWORD).then((pw) => {
        if (pw == null) { cancelled = true; task.destroy(); } else update(pw);
      });
    };
    try { doc = await task.promise; }
    catch { throw new Error(cancelled ? (PEEK ? "암호로 보호된 PDF입니다. 편집(Enter)을 눌러 암호를 입력하세요." : "암호를 입력하지 않아 열 수 없습니다.") : "PDF를 열 수 없습니다."); }
    // 첫 쪽만 읽고 바로 보여 준다. 나머지 쪽은 첫 쪽 크기로 자리를 잡아 두고 필요할 때 읽는다(ensurePage).
    const first = await doc.getPage(1), vp = first.getViewport({ scale: 1 });
    for (let i = 0; i < doc.numPages; i++) pages.push({ pdfPage: i ? null : first, vp: i ? null : vp, w: vp.width, h: vp.height });
  } else {
    const bitmap = await decodeImage(bytes, ext);
    pages.push({ bitmap, w: bitmap.width / BASE, h: bitmap.height / BASE });
  }
  if (seq !== openSeq) { doc?.destroy(); throw new Stale(); }

  resetDoc(isPdf ? "pdf" : "image", name, path);
  Object.assign(S, { doc, bytes, locked });
  S.pages = pages.map((p, i) => ({ ...p, i, annots: [], hits: [], live: null, rect: null, editing: null, text: null, ocr: false, tl: null, k: 0, task: null, visible: false }));
  buildDom();
  S.zoom = clamp(Math.min(fitZoom(), 1.25), 0.1, 5);
  applyLayout();
  viewer.scrollTo(0, 0);
  updateCurrent(); placeIndicator();
  if (!$("find").hidden) runFind();
  // 사진은 열자마자 조용히 글자를 인식해 둔다(바로 글자를 고르고 찾을 수 있게).
  if (!isPdf && !PEEK && T) { S.ocrAuto = true; setTimeout(() => S.doc === null && S.pages[0]?.bitmap && ocrAll(true), 300); }
  // 쪽 크기가 서로 다른 문서를 위해 나머지 쪽 정보를 뒤에서 차례로 읽어 둔다.
  if (doc) (async () => { for (const p of S.pages) { if (S.doc !== doc) return; try { await ensurePage(p); } catch { return; } } })();
}

/** 쪽 정보를 아직 안 읽었으면 읽는다. 실제 크기가 자리 잡아 둔 크기와 다르면 고친다. */
function ensurePage(p) {
  if (p.pdfPage || p.bitmap) return p;
  const doc = S.doc;
  return (p.loading ??= doc.getPage(p.i + 1).then((pg) => {
    const vp = pg.getViewport({ scale: 1 });
    p.pdfPage = pg; p.vp = vp;
    if (S.doc === doc && (Math.abs(vp.width - p.w) > 0.5 || Math.abs(vp.height - p.h) > 0.5)) {
      p.w = vp.width; p.h = vp.height; p.k = 0; p.gen = (p.gen ?? 0) + 1;
      p.el.style.width = p.w * scale() + "px"; p.el.style.height = p.h * scale() + "px";
      p.thumb.firstChild.style.height = Math.round((132 * p.h) / p.w) + "px";
      if (p.visible) queueMicrotask(() => { renderPage(p); drawOverlay(p); });
    }
    return p;
  }));
}

async function openHtml(bytes, ext, name, path, seq = ++openSeq, noteOverride = null, noteMs = 5000) {
  const { html, note: baseNote, raw, wide: isWide } = await toHtml(bytes, ext);
  fresh(seq);
  const note = noteOverride ?? baseNote;
  resetDoc("html", name, path);
  const wide = isWide ? " wide" : "";
  const body = raw ? sanitize(html) : `<div class="sheet${wide}">${sanitize(html)}</div>`;
  frame.srcdoc = `<!doctype html><html lang="ko"><meta charset="utf-8"><style>${FRAME_CSS}</style><body>${body}</body></html>`;
  frame.onload = () => {
    frame.contentWindow.addEventListener("keydown", onKey);
    frame.contentDocument.addEventListener("click", (e) => e.target.closest?.("a") && e.preventDefault());
    frame.contentDocument.addEventListener("contextmenu", (e) => e.preventDefault());
  };
  if (note && !PEEK) toast(note, noteMs); else $("toast").hidden = true;
}

/** HTML로 보여 주는 문서(한글·텍스트·간이 보기 오피스 등)를 쪽 그림으로 바꿔 펜·형광펜·서명을 쓸 수 있게 한다. */
async function htmlToPages() {
  const d = frame.contentDocument, de = d?.documentElement;
  if (!d?.body?.childElementCount) throw new Error("문서가 아직 준비되지 않았습니다.");
  const sx = d.defaultView.scrollX, sy = d.defaultView.scrollY;
  const rectOf = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + sx, y: r.top + sy, w: r.width, h: r.height }; };
  // 글자 위치는 문서에서 바로 읽어 둔다(그림으로 바꾼 뒤에도 글자를 고르고 찾을 수 있게, 인식 없이).
  const words = [];
  const walk = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
  const range = d.createRange();
  for (let n = walk.nextNode(); n && words.length < 60000; n = walk.nextNode()) {
    for (const m of n.data.matchAll(/\S+/g)) {
      range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
      const q = range.getBoundingClientRect();
      if (q.width && q.height) words.push({ t: m[0], x: q.left + sx, y: q.top + sy, w: q.width, h: q.height });
    }
  }
  let regs = [];
  const hp = [...d.querySelectorAll(".hwp [data-page-number]")];
  if (hp.length) regs = hp.map(rectOf);
  else {
    // 간이 보기는 한 장으로 길게 이어져 있다: A4 비율로 나누되, 문단·표 줄 사이에서 자른다.
    const sheet = d.querySelector("body > .sheet") ?? d.body, r = rectOf(sheet);
    const ph = Math.round(Math.min(r.w, 1100) * 1.4142);
    const cuts = [...sheet.querySelectorAll("p, h1, h2, h3, h4, h5, h6, li, tr, figure, img, blockquote, hr, section, .slide, .chapter, pre, table, dt, dd")]
      .map((n) => rectOf(n)).map((q) => q.y + q.h).sort((a, b) => a - b);
    for (let y = r.y; y < r.y + r.h - 1 && regs.length < 200; ) {
      let end = Math.min(y + ph, r.y + r.h);
      if (end < r.y + r.h) {
        // 줄 한가운데를 자르지 않도록, 어떤 글자도 걸치지 않는 경계 중 가장 아래를 고른다.
        const free = (c) => !words.some((q) => q.y < c - 1 && q.y + q.h > c + 1);
        const c = [...cuts, ...words.map((q) => q.y + q.h)].filter((v) => v > y + ph * 0.55 && v <= y + ph).sort((a, b) => b - a).find(free);
        if (c) end = Math.ceil(c) + 2;
      }
      regs.push({ x: r.x, y, w: r.w, h: end - y, ph, top: regs.length ? 52 : 0 });   // ph: 종이처럼 쪽 높이를 맞춘다(남는 곳은 흰색)
      y = end;
    }
  }
  regs = regs.filter((r) => r.h >= 8 && r.w >= 8).slice(0, 120);
  const W = de.clientWidth, H = de.scrollHeight;
  const xml = new XMLSerializer().serializeToString(de).replace("</head>",
    "<style>html,body{background:#fff!important}body>.sheet{box-shadow:none!important;border-radius:0!important}.hwp [data-page-number]{box-shadow:none!important}</style></head>");
  const pages = [];
  for (const [n, r] of regs.entries()) {
    toast(`편집할 수 있게 페이지로 바꾸는 중… ${n + 1} / ${regs.length}`, 0);
    const k = Math.min(2, Math.sqrt(MAX_PIXELS / Math.max(1, r.w * r.h)));
    const cw = Math.max(1, Math.round(r.w * k)), ch = Math.max(1, Math.round(r.h * k)), top = r.top ?? 0, full = Math.max(r.h + top, r.ph ?? 0);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}" viewBox="${r.x} ${r.y} ${r.w} ${r.h}"><foreignObject x="0" y="0" width="${W}" height="${H}">${xml}</foreignObject></svg>`;
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await img.decode();
    const cv = el("canvas", { width: cw, height: Math.round(full * k) }), ctx = cv.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, Math.round(top * k), cw, ch);   // 둘째 쪽부터는 위 여백을 둔다
    const bitmap = await createImageBitmap(cv);
    const text = words.filter((q) => q.x + q.w / 2 >= r.x && q.x + q.w / 2 <= r.x + r.w && q.y + q.h / 2 >= r.y && q.y + q.h / 2 < r.y + r.h)
      .map((q) => ({ t: q.t, s: q.t.toLowerCase(), x: (q.x - r.x) / BASE, y: (q.y - r.y + top) / BASE, w: q.w / BASE, h: q.h / BASE }));
    pages.push({ bitmap, w: r.w / BASE, h: full / BASE, text });
  }
  const { name, path } = S;
  resetDoc("image", name, path);
  S.converted = true;
  S.pages = pages.map((p, i) => ({ ...p, i, annots: [], hits: [], live: null, rect: null, editing: null, ocr: true, tl: null, k: 0, task: null, visible: false }));
  S.ocrAuto = true;   // 글자는 이미 있으므로 따로 인식하지 않는다
  buildDom();
  S.zoom = clamp(Math.min(fitZoom(), 1.25), 0.1, 5);
  applyLayout(); viewer.scrollTo(0, 0); updateCurrent(); placeIndicator();
  toast("페이지로 바꿨습니다. 펜과 형광펜을 쓸 수 있고, 저장하면 PDF로 저장됩니다.", 4500);
}

/**
 * 동영상·소리 재생. 파일 경로면 앱의 스트리밍 주소(media://)로 조금씩 읽어 큰 파일도 바로 재생하고,
 * 안 되면 예전 방식(asset://), 그다음 파일을 통째로 읽은 사본(512MB까지) 순서로 시도한다.
 * 그래도 안 되면 이 PC의 WebView2가 풀 수 없는 코덱(HEVC·WMV 등)이므로 정보 카드에서 기본 앱으로 열게 한다.
 */
function openMedia(src, name, path, audio = false, info = null, isUrl = false) {
  resetDoc("media", name, path);
  $("toast").hidden = true;
  $("media").classList.toggle("audio", audio);
  $("audioName").textContent = name.replace(/\.[^.]+$/, "");
  $("audioKind").textContent = [kindName(extOf(name)), fmtSize(info?.size)].filter(Boolean).join(" · ");
  const seq = openSeq;
  const tries = isUrl || !T ? [async () => src] : [
    async () => T.core.convertFileSrc(path, "media"),
    async () => T.core.convertFileSrc(path),
    async () => {
      if ((info?.size ?? 0) > 512 * MB) throw new Error("big");
      const bytes = await readPath(path, 512 * MB);
      return URL.createObjectURL(new Blob([bytes], { type: { mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "video/mp4", webm: "video/webm" }[extOf(name)] ?? "" }));
    },
  ];
  let n = 0, cur = "";
  const next = async () => {
    if (seq !== openSeq || S.kind !== "media") return;
    if (n >= tries.length) return showInfo(name, path, info, "이 PC에서는 이 형식(코덱)을 재생할 수 없습니다. 기본 앱으로 열어 보세요.");
    try { cur = await tries[n++](); } catch { return next(); }
    if (seq !== openSeq) return;
    video.src = cur;
    video.play().catch(() => {});
  };
  video.onerror = () => { if (seq === openSeq && S.kind === "media" && video.error && video.getAttribute("src") === cur) next(); };
  next();
}

// ───────────────────────── 화면 구성과 그리기 ─────────────────────────
let pageIO, thumbIO;
function buildDom() {
  pageIO = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const p = S.pages[en.target.dataset.i];
      if (!p || p.el !== en.target) continue;
      p.visible = en.isIntersecting;
      if (p.visible) { renderPage(p); drawOverlay(p); } else freePage(p);
    }
  }, { root: viewer, rootMargin: "800px 0px" });
  thumbIO = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) {
      thumbIO.unobserve(en.target);
      const p = S.pages[en.target.dataset.i];
      if (p?.thumb === en.target) renderThumb(p);
    }
  }, { root: side, rootMargin: "300px 0px" });

  for (const p of S.pages) {
    p.cv = el("canvas", { width: 0, height: 0 });
    p.ov = el("canvas", { className: "ov", width: 0, height: 0 });
    p.el = el("div", { className: "page" }, p.cv, p.ov);
    p.el.dataset.i = p.i;
    pagesEl.append(p.el);
    pageIO.observe(p.el);

    const tc = el("canvas");
    tc.style.width = "132px"; tc.style.height = Math.round((132 * p.h) / p.w) + "px";
    p.thumb = el("button", { className: "thumb", onclick: () => scrollToPage(p.i) }, tc, el("span", { textContent: p.i + 1 }));
    p.thumb.dataset.i = p.i;
    side.append(p.thumb);
    thumbIO.observe(p.thumb);
  }
}

const capK = (p, k) => Math.min(k, Math.sqrt(MAX_PIXELS / (p.w * p.h)));
const pixelRatio = (p) => capK(p, scale() * (window.devicePixelRatio || 1));

async function paintPage(p, ctx, k) {
  await ensurePage(p);
  if (p.bitmap) { ctx.drawImage(p.bitmap, 0, 0, ctx.canvas.width, ctx.canvas.height); return null; }
  return p.pdfPage.render({ canvasContext: ctx, viewport: p.pdfPage.getViewport({ scale: k }) });
}

/** 쪽 전체를 새 캔버스에 그린다(인쇄·글자 인식·그림 저장용). */
async function renderFull(p, k, { annots = false, white = false } = {}) {
  await ensurePage(p);
  k = capK(p, k);
  const cv = el("canvas", { width: Math.max(1, Math.round(p.w * k)), height: Math.max(1, Math.round(p.h * k)) });
  const ctx = cv.getContext("2d");
  if (white) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); }
  await (await paintPage(p, ctx, k))?.promise;
  if (annots) drawAnnots(ctx, p.annots, k);
  return { cv, k };
}

async function renderPage(p) {
  const k = pixelRatio(p);
  if (p.k === k) return;
  p.k = k;
  const gen = (p.gen = (p.gen ?? 0) + 1);   // 쪽 크기가 바뀌어 다시 그릴 때 먼저 시작한 그림을 버리기 위한 번호
  p.task?.cancel();
  const cv = el("canvas", { width: Math.max(1, Math.round(p.w * k)), height: Math.max(1, Math.round(p.h * k)) });
  try {
    const task = await paintPage(p, cv.getContext("2d"), k);
    if (task) { p.task = task; await task.promise; }
  } catch { if (p.gen === gen) p.k = 0; return; }   // 취소됐거나 그리기 실패(다음에 다시 그린다)
  if (p.gen !== gen || p.k !== k || !p.visible) return;
  p.task = null;
  p.cv.replaceWith(cv); p.cv = cv;
  if (!p.tl) buildTextLayer(p);
}

/** 글자를 끌어 고를 수 있게 투명한 글자 층을 쪽 위에 얹는다. */
async function buildTextLayer(p) {
  const div = el("div", { className: "textLayer" });
  div.style.setProperty("--scale-factor", scale());
  p.tl = div;
  p.el.insertBefore(div, p.ov);
  try {
    if (p.ocr || !p.pdfPage) {
      measureCtx ??= document.createElement("canvas").getContext("2d");
      for (const it of p.text ?? []) {
        const span = el("span", { textContent: it.t + " " });
        const size = it.h * 0.9;
        measureCtx.font = `${size}px ${FONT}`;
        const mw = measureCtx.measureText(it.t).width || 1;
        span.style.cssText = `left:calc(var(--scale-factor)*${it.x}px);top:calc(var(--scale-factor)*${it.y}px);font:calc(var(--scale-factor)*${size}px) ${FONT};transform:scaleX(${it.w / mw})`;
        div.append(span);
      }
    } else {
      await ensurePage(p);
      await new pdfjs.TextLayer({ textContentSource: await p.pdfPage.getTextContent(), container: div, viewport: p.vp }).render();
    }
  } catch {}
}

function freePage(p) {
  p.task?.cancel(); p.task = null; p.k = 0;
  p.cv.width = p.cv.height = 0; p.ov.width = p.ov.height = 0;
  p.tl?.remove(); p.tl = null;
}

async function renderThumb(p) {
  try { await ensurePage(p); } catch { return; }
  const cv = p.thumb.firstChild;
  const k = (132 / p.w) * Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(p.w * k); cv.height = Math.round(p.h * k);
  try { await (await paintPage(p, cv.getContext("2d"), k))?.promise; } catch {}
}

function applyLayout() {
  const s = scale();
  for (const p of S.pages) {
    p.el.style.width = p.w * s + "px";
    p.el.style.height = p.h * s + "px";
    p.tl?.style.setProperty("--scale-factor", s);
  }
  $("btnZoom").textContent = Math.round(S.zoom * 100) + "%";
  clearTimeout(applyLayout.t);
  applyLayout.t = setTimeout(() => {
    for (const p of S.pages) if (p.visible) { renderPage(p); drawOverlay(p); }
  }, 140);
}

function fitZoom() {
  if (S.kind === "html") return 1;
  const maxW = Math.max(...S.pages.map((p) => p.w));
  const pad = parseFloat(getComputedStyle(viewer).paddingLeft) || 0;
  return (viewer.clientWidth - pad - 48 - 16) / (maxW * BASE);
}

function setZoom(z, anchor) {
  z = clamp(z, 0.1, 8);
  if (S.kind === "html") {
    S.zoom = z;
    if (frame.contentDocument) frame.contentDocument.documentElement.style.zoom = z;
    $("btnZoom").textContent = Math.round(z * 100) + "%";
    return;
  }
  if (!S.pages.length || Math.abs(z - S.zoom) < 1e-4) return;
  closeEditor(true); closeRegion();
  const vr = viewer.getBoundingClientRect();
  const cx = anchor?.x ?? vr.left + viewer.clientWidth / 2;
  const cy = anchor?.y ?? vr.top + viewer.clientHeight / 2;
  const pe = document.elementFromPoint(cx, cy)?.closest?.(".page") ?? S.pages[S.current].el;
  const r1 = pe.getBoundingClientRect();
  const fx = (cx - r1.left) / r1.width, fy = (cy - r1.top) / r1.height;
  S.zoom = z;
  applyLayout();
  const r2 = pe.getBoundingClientRect();
  viewer.scrollLeft += r2.left + fx * r2.width - cx;
  viewer.scrollTop += r2.top + fy * r2.height - cy;
}

function scrollToPage(i) {
  viewer.scrollTop = S.pages[i].el.offsetTop - 12;
}

function updateCurrent() {
  if (!S.pages.length) return;
  const mid = viewer.scrollTop + viewer.clientHeight / 2;
  let cur = 0;
  for (const p of S.pages) { if (p.el.offsetTop <= mid) cur = p.i; else break; }
  S.pages[S.current]?.thumb.classList.remove("on");
  S.current = cur;
  const th = S.pages[cur].thumb;
  th.classList.add("on");
  if (side.offsetParent) th.scrollIntoView({ block: "nearest" });
  $("pageInfo").textContent = S.kind === "pdf" || S.converted ? `${cur + 1} / ${S.pages.length}` : `${S.pages[0].bitmap.width} × ${S.pages[0].bitmap.height}`;
}

// ───────────────────────── 표시(주석) ─────────────────────────
let measureCtx;
function fontMetrics(ctx, size) {
  ctx.font = `${size}px ${FONT}`;
  const m = ctx.measureText("가Ag");
  const asc = m.fontBoundingBoxAscent ?? size * 0.8, desc = m.fontBoundingBoxDescent ?? size * 0.2;
  return { asc, lead: (size * LINE - (asc + desc)) / 2 };
}

function strokePath(ctx, pts, fx, fy) {
  ctx.beginPath();
  ctx.moveTo(fx(pts[0]), fy(pts[0]));
  for (let i = 1; i < pts.length - 1; i++) {
    ctx.quadraticCurveTo(fx(pts[i]), fy(pts[i]), (fx(pts[i]) + fx(pts[i + 1])) / 2, (fy(pts[i]) + fy(pts[i + 1])) / 2);
  }
  const l = pts[pts.length - 1];
  ctx.lineTo(fx(l) + (pts.length === 1 ? 0.01 : 0), fy(l));
  ctx.stroke();
}

/** annots를 ctx에 그린다. k = 쪽 단위(pt) 하나당 픽셀 수. */
function drawAnnots(ctx, annots, k, skip = null) {
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const a of annots) {
    if (a === skip) continue;
    if (a.type === "text") {
      const size = a.size * k, { asc, lead } = fontMetrics(ctx, size);
      ctx.fillStyle = a.color; ctx.textBaseline = "alphabetic";
      a.text.split("\n").forEach((ln, i) => ctx.fillText(ln, a.x * k, a.y * k + i * size * LINE + lead + asc));
    } else if (a.type === "sig") {
      ctx.strokeStyle = a.color; ctx.lineWidth = Math.max(a.w * a.lw * k, 0.6);
      for (const s of a.strokes) strokePath(ctx, s, (q) => (a.x + q[0] * a.w) * k, (q) => (a.y + q[1] * a.h) * k);
    } else {
      ctx.globalAlpha = a.type === "hl" ? HL_ALPHA : 1;
      ctx.strokeStyle = a.color; ctx.lineWidth = a.width * k;
      strokePath(ctx, a.pts, (q) => q[0] * k, (q) => q[1] * k);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

function drawOverlay(p) {
  if (!p.visible) return;
  const k = pixelRatio(p);
  const w = Math.max(1, Math.round(p.w * k)), h = Math.max(1, Math.round(p.h * k));
  if (p.ov.width !== w || p.ov.height !== h) { p.ov.width = w; p.ov.height = h; }
  const ctx = p.ov.getContext("2d");
  ctx.clearRect(0, 0, w, h);
  for (const hit of p.hits) {
    ctx.fillStyle = hit.group === S.hits[S.hitIdx]?.group ? "rgba(255,140,0,.5)" : "rgba(255,214,10,.4)";
    ctx.fillRect(hit.x * k, hit.y * k, hit.w * k, hit.h * k);
  }
  drawAnnots(ctx, p.live ? [...p.annots, p.live] : p.annots, k, p.editing);
  if (p.eraser && S.tool === "eraser" && S.cfg.eraser.mode === "pixel") {
    ctx.save();
    ctx.beginPath(); ctx.arc(p.eraser[0] * k, p.eraser[1] * k, eraserRadius() * k, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fill();
    ctx.lineWidth = Math.max(1, k / scale()); ctx.strokeStyle = "rgba(0,0,0,.45)"; ctx.stroke();
    ctx.restore();
  }
  if (p.lasso?.length > 1) {
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = "round"; ctx.lineWidth = 4 * dpr;
    ctx.shadowColor = "rgba(120,90,255,.9)"; ctx.shadowBlur = 14 * dpr;
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#4c8dff"); g.addColorStop(.5, "#a970ff"); g.addColorStop(1, "#ff6fb1");
    ctx.strokeStyle = g;
    strokePath(ctx, p.lasso, (q) => q[0] * k, (q) => q[1] * k);
    ctx.restore();
  }
  if (p.rect) {
    // 고른 부분만 밝게 남기고 나머지는 어둡게, 테두리는 Google 색으로 빛나게(서클 투 서치).
    const r = p.rect, dpr = window.devicePixelRatio || 1, rad = Math.min(14 * dpr, r.w * k / 3, r.h * k / 3);
    const path = new Path2D(); path.roundRect(r.x * k, r.y * k, r.w * k, r.h * k, rad);
    ctx.save();
    ctx.fillStyle = "rgba(10,14,30,.34)"; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "destination-out"; ctx.fill(path);
    ctx.globalCompositeOperation = "source-over";
    const g = ctx.createLinearGradient(r.x * k, r.y * k, (r.x + r.w) * k, (r.y + r.h) * k);
    g.addColorStop(0, "#4285f4"); g.addColorStop(.38, "#ea4335"); g.addColorStop(.66, "#fbbc04"); g.addColorStop(1, "#34a853");
    ctx.shadowColor = "rgba(120,140,255,.85)"; ctx.shadowBlur = 12 * dpr;
    ctx.strokeStyle = g; ctx.lineWidth = 3 * dpr; ctx.stroke(path);
    ctx.restore();
  }
}

function commit(p, annots) {
  S.undo.push({ p, before: p.annots });
  S.redo = [];
  p.annots = annots;
  setDirty(true); drawOverlay(p); updateButtons();
}
function undo() { step(S.undo, S.redo); }
function redo() { step(S.redo, S.undo); }
function step(from, to) {
  closeEditor(true);
  const e = from.pop();
  if (!e) return;
  to.push({ p: e.p, before: e.p.annots });
  e.p.annots = e.before;
  setDirty(S.undo.length > 0); drawOverlay(e.p); updateButtons();
  const r = e.p.el.getBoundingClientRect(), vr = viewer.getBoundingClientRect();
  if (r.bottom < vr.top || r.top > vr.bottom) scrollToPage(e.p.i);
}
function updateButtons() {
  $("btnUndo").disabled = !S.undo.length;
  $("btnRedo").disabled = !S.redo.length;
}

const toPage = (p, e) => {
  const r = p.ov.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * p.w, ((e.clientY - r.top) / r.height) * p.h];
};

function hitAnnot(p, [x, y], radius) {
  for (let i = p.annots.length - 1; i >= 0; i--) {
    const a = p.annots[i];
    if (a.type === "text" || a.type === "sig") {
      if (x >= a.x - radius && x <= a.x + a.w + radius && y >= a.y - radius && y <= a.y + a.h + radius) return a;
    } else {
      const d = radius + a.width / 2;
      const pts = a.pts;
      for (let j = 0; j < pts.length; j++) {
        const [ax, ay] = pts[j], [bx, by] = pts[Math.min(j + 1, pts.length - 1)];
        const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
        const t = len2 ? clamp(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1) : 0;
        if (Math.hypot(x - ax - t * dx, y - ay - t * dy) <= d) return a;
      }
    }
  }
  return null;
}

/* 선택 도구로 스캔 페이지나 사진의 글자를 고르려 하면 자동으로 텍스트를 인식한다(따로 누를 단추가 없다). */
pagesEl.addEventListener("pointerdown", (e) => {
  if (S.tool !== "hand" || e.button !== 0 || PEEK || S.ocrAuto) return;
  const pg = e.target.closest?.(".page");
  const p = pg && S.pages[pg.dataset.i];
  if (!p || p.ocr) return;
  pageText(p).then((t) => { if (!t.length && !S.ocrAuto) { S.ocrAuto = true; toast("텍스트 인식 중…", 0); ocrAll(true); } });
}, true);

let drag = null;
pagesEl.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || !e.target.classList?.contains("ov")) return;
  const p = S.pages[e.target.parentElement.dataset.i];
  const tool = S.tool;
  if (tool === "pen" || tool === "hl") {
    closeEditor(true);
    const c = S.cfg[tool];
    p.live = { type: tool, color: c.color, width: c.width / BASE, pts: [toPage(p, e)] };
    drag = { tool, p };
    drawOverlay(p);
  } else if (tool === "eraser") {
    closeEditor(true);
    drag = { tool, p, before: p.annots, last: null };
    eraseAt(p, e);
  } else if (tool === "region") {
    closeRegion();
    drag = { tool, p };
    p.lasso = [toPage(p, e)];
  } else if (tool === "sign") {
    e.preventDefault();
    placeSignature(p, toPage(p, e));
    return;
  } else if (tool === "text") {
    e.preventDefault();
    if (editor) { closeEditor(true); return; }
    const pos = toPage(p, e);
    const hit = hitAnnot(p, pos, 2);
    openEditor(p, hit?.type === "text" ? hit : null, pos);
    return;
  } else return;
  e.target.setPointerCapture(e.pointerId);
  e.preventDefault();
});

pagesEl.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const p = drag.p;
  if (drag.tool === "eraser") {
    for (const ev of e.getCoalescedEvents?.() ?? [e]) eraseAt(p, ev);
  } else if (drag.tool === "region") {
    const q = toPage(p, e);
    p.lasso.push([clamp(q[0], 0, p.w), clamp(q[1], 0, p.h)]);
    drawOverlay(p);
  } else {
    const pts = p.live.pts;
    for (const ev of e.getCoalescedEvents?.() ?? [e]) {
      const q = toPage(p, ev), l = pts[pts.length - 1];
      if (Math.hypot(q[0] - l[0], q[1] - l[1]) * scale() >= 1) pts.push(q);
    }
    if (!drag.raf) drag.raf = requestAnimationFrame(() => { if (drag) drag.raf = 0; drawOverlay(p); });
  }
});

function endDrag() {
  if (!drag) return;
  const d = drag; drag = null;
  if (d.tool === "pen" || d.tool === "hl") {
    const a = d.p.live; d.p.live = null;
    commit(d.p, [...d.p.annots, a]);
  } else if (d.tool === "eraser") {
    if (d.p.annots !== d.before) { const after = d.p.annots; d.p.annots = d.before; commit(d.p, after); }
  } else if (d.tool === "region") {
    // 그린 모양을 감싸는 네모(조금 여유를 둔다)를 찾을 곳으로 삼는다.
    const pts = d.p.lasso; d.p.lasso = null;
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), m = 3 / scale();
    const x = clamp(Math.min(...xs) - m, 0, d.p.w), y = clamp(Math.min(...ys) - m, 0, d.p.h);
    const r = { x, y, w: clamp(Math.max(...xs) + m, 0, d.p.w) - x, h: clamp(Math.max(...ys) + m, 0, d.p.h) - y };
    if (r.w * scale() < 10 || r.h * scale() < 10) tapRegion(d.p, pts[0]);   // 누르기만 했으면 그 자리의 글자 줄을 고른다
    else { d.p.rect = r; drawOverlay(d.p); readRegion(d.p); }
  }
}
pagesEl.addEventListener("pointerup", endDrag);
pagesEl.addEventListener("pointercancel", endDrag);

/** 픽셀 지우개의 반지름(쪽 단위). 화면에서 보이는 크기가 확대와 상관없이 같다. */
const eraserRadius = () => (4 + S.cfg.eraser.width * 1.3) / scale();
function eraseAt(p, e) {
  const q = toPage(p, e);
  if (S.cfg.eraser.mode !== "pixel") {
    const hit = hitAnnot(p, q, 8 / scale());
    if (!hit) return;
    p.annots = p.annots.filter((a) => a !== hit);
    return drawOverlay(p);
  }
  // 픽셀 지우개: 빠르게 움직여도 빈틈이 없게 지난 자리와 지금 자리 사이를 촘촘히 지운다.
  const r = eraserRadius(), from = drag?.last ?? q;
  const n = Math.max(1, Math.ceil(Math.hypot(q[0] - from[0], q[1] - from[1]) / (r * 0.5)));
  let annots = p.annots;
  for (let i = 1; i <= n; i++) {
    const c = [from[0] + ((q[0] - from[0]) * i) / n, from[1] + ((q[1] - from[1]) * i) / n];
    let changed = false;
    const next = [];
    for (const a of annots) {
      if (a.type === "pen" || a.type === "hl") { const parts = cutStroke(a, c, r); if (parts.length !== 1 || parts[0] !== a) changed = true; next.push(...parts); }
      else next.push(a);   // 글자와 서명은 픽셀로 자르지 않는다(획 지우개로 지운다)
    }
    if (changed) annots = next;
  }
  if (drag) drag.last = q;
  p.annots = annots; p.eraser = q;
  drawOverlay(p);
}
/** 획에서 지우개 원(c, r)에 닿은 부분을 잘라 내고 남은 조각들을 돌려준다. 닿지 않았으면 [a] 그대로. */
function cutStroke(a, c, r) {
  const reach = r + a.width / 2, pts = a.pts;
  const inside = (q) => Math.hypot(q[0] - c[0], q[1] - c[1]) <= reach;
  // 먼저 닿는지 빠르게 본다(선분과 점 사이 거리).
  let touched = false;
  for (let j = 0; j < pts.length && !touched; j++) {
    const [ax, ay] = pts[j], [bx, by] = pts[Math.min(j + 1, pts.length - 1)];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const t = len2 ? clamp(((c[0] - ax) * dx + (c[1] - ay) * dy) / len2, 0, 1) : 0;
    touched = Math.hypot(c[0] - ax - t * dx, c[1] - ay - t * dy) <= reach;
  }
  if (!touched) return [a];
  // 점 사이가 성기면 촘촘히 나눈 뒤, 원 밖에 남은 점들의 이어진 구간만 살린다.
  const step = Math.max(r * 0.35, 0.3), dense = [pts[0]];
  for (let j = 1; j < pts.length; j++) {
    const p0 = pts[j - 1], p1 = pts[j], m = Math.ceil(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / step);
    for (let i = 1; i <= m; i++) dense.push([p0[0] + ((p1[0] - p0[0]) * i) / m, p0[1] + ((p1[1] - p0[1]) * i) / m]);
  }
  if (!dense.some(inside)) return [a];
  const out = []; let run = [];
  for (const q of dense) {
    if (inside(q)) { if (run.length > 1) out.push({ ...a, pts: run }); run = []; }
    else run.push(q);
  }
  if (run.length > 1) out.push({ ...a, pts: run });
  return out;
}
pagesEl.addEventListener("pointermove", (e) => {   // 픽셀 지우개의 크기를 커서 자리에 보여 준다
  if (S.tool !== "eraser" || S.cfg.eraser.mode !== "pixel" || drag || !e.target.classList?.contains("ov")) return;
  const p = S.pages[e.target.parentElement.dataset.i];
  for (const o of S.pages) if (o !== p && o.eraser) { o.eraser = null; drawOverlay(o); }
  p.eraser = toPage(p, e); drawOverlay(p);
});
function clearEraserMark() { for (const p of S.pages) if (p.eraser) { p.eraser = null; drawOverlay(p); } }
pagesEl.addEventListener("pointerleave", clearEraserMark);

// 글자 입력 상자
let editor = null;
function openEditor(p, annot, pos) {
  const c = S.cfg.text;
  const size = annot?.size ?? (10 + c.width * 1.5) / BASE;
  const color = annot?.color ?? c.color;
  const ta = el("textarea", { spellcheck: false, rows: 1, value: annot?.text ?? "" });
  const x = annot?.x ?? pos[0], y = annot?.y ?? pos[1] - (size * LINE) / 2;
  Object.assign(ta.style, { left: x * scale() + "px", top: y * scale() + "px", fontSize: size * scale() + "px", color });
  const fit = () => {
    ta.style.width = ta.style.height = "1px";
    ta.style.width = ta.scrollWidth + 4 + "px"; ta.style.height = ta.scrollHeight + "px";
  };
  ta.addEventListener("input", fit);
  ta.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape") closeEditor(false);
    else if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); closeEditor(true); }
  });
  ta.addEventListener("blur", () => closeEditor(true));
  editor = { p, annot, ta, x, y, size, color };
  p.editing = annot;
  p.el.append(ta);
  drawOverlay(p);
  fit(); ta.focus(); ta.select();
}

function closeEditor(save) {
  if (!editor) return;
  const { p, annot, ta, x, y, size, color } = editor;
  editor = null; p.editing = null;
  const text = ta.value.replace(/\s+$/, "");
  ta.remove();
  if (save && text !== (annot?.text ?? "")) {
    const rest = p.annots.filter((a) => a !== annot);
    if (text) {
      measureCtx ??= document.createElement("canvas").getContext("2d");
      measureCtx.font = `${size}px ${FONT}`;
      const lines = text.split("\n");
      const w = Math.max(...lines.map((l) => measureCtx.measureText(l).width));
      rest.push({ type: "text", x, y, text, size, color, w, h: lines.length * size * LINE });
    }
    commit(p, rest);
  } else drawOverlay(p);
}

// ───────────────────────── 서명 ─────────────────────────
function savedSignature() { try { return JSON.parse(localStorage.getItem("signature")); } catch { return null; } }

/** 서명을 그리는 대화상자. 저장하면 { strokes(0~1 정규화), ratio(세로/가로), lw } 를 돌려준다. */
async function drawSignature() {
  const pad = el("canvas", { id: "sigPad", width: 520, height: 200 });
  const ctx = pad.getContext("2d");
  let strokes = [], cur = null;
  const redraw = () => {
    ctx.clearRect(0, 0, pad.width, pad.height);
    ctx.lineCap = ctx.lineJoin = "round"; ctx.lineWidth = 2.6; ctx.strokeStyle = "#1b1b1b";
    for (const s of strokes) strokePath(ctx, s, (q) => q[0], (q) => q[1]);
  };
  const pos = (e) => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  pad.onpointerdown = (e) => { cur = [pos(e)]; strokes.push(cur); pad.setPointerCapture(e.pointerId); redraw(); };
  pad.onpointermove = (e) => { if (cur) { cur.push(pos(e)); redraw(); } };
  pad.onpointerup = pad.onpointercancel = () => (cur = null);
  const clear = el("button", { className: "tb", textContent: "지우기", onclick: () => { strokes = []; redraw(); } });
  clear.style.alignSelf = "flex-start";
  const ok = await dialog({
    title: "서명 만들기",
    body: [el("span", { textContent: "아래에 서명을 그리세요. 서명은 이 PC에만 저장됩니다." }), pad, clear],
    buttons: [{ label: "완료", accent: true, value: true }, { label: "취소", value: null }],
  });
  if (!ok || !strokes.length) return null;
  const all = strokes.flat();
  const x0 = Math.min(...all.map((q) => q[0])), x1 = Math.max(...all.map((q) => q[0]));
  const y0 = Math.min(...all.map((q) => q[1])), y1 = Math.max(...all.map((q) => q[1]));
  const w = Math.max(x1 - x0, 8), h = Math.max(y1 - y0, 8);
  const sig = { strokes: strokes.map((s) => s.map((q) => [+((q[0] - x0) / w).toFixed(4), +((q[1] - y0) / h).toFixed(4)])), ratio: h / w, lw: 2.6 / w };
  localStorage.setItem("signature", JSON.stringify(sig));
  return sig;
}

function placeSignature(p, [x, y]) {
  const sig = savedSignature();
  if (!sig) return;
  const w = Math.min(150, p.w * 0.5), h = w * sig.ratio;
  commit(p, [...p.annots, { type: "sig", x: x - w / 2, y: y - h / 2, w, h, strokes: sig.strokes, lw: sig.lw, color: "#1b1b1b" }]);
  setTool("hand");
}

// ───────────────────────── 도구 막대 ─────────────────────────
function placeIndicator() {
  const btn = document.querySelector(`#tools [data-tool="${S.tool}"]`);
  $("indicator").style.transform = `translateX(${btn.offsetLeft + (btn.offsetWidth - 16) / 2}px)`;
}
async function setTool(tool) {
  closeEditor(true);
  if (S.kind === "html" && !PEEK && tool !== "hand") {
    try { await htmlToPages(); } catch (e) { return toast(`이 문서에는 표시할 수 없습니다. (${e?.message ?? e})`); }
  }
  if (tool === "sign" && (S.tool === "sign" || !savedSignature())) {
    if (!(await drawSignature()) && !savedSignature()) return;
  }
  if (tool !== "region") closeRegion();
  S.tool = tool;
  document.body.dataset.tool = tool;
  for (const b of document.querySelectorAll("#tools [data-tool]")) b.classList.toggle("on", b.dataset.tool === tool);
  placeIndicator();
  showOpts();
  if (tool !== "eraser") clearEraserMark();
  if (tool === "sign") toast("서명을 넣을 위치를 클릭하세요.");
  else if (tool === "region") toast("찾을 부분을 동그라미로 그리거나 단어를 누르세요.", 3500);
}
/** 고른 도구의 색·굵기 창(굿노트의 도구 옵션처럼 도구 막대 아래에 뜬다). */
function showOpts() {
  const tool = S.tool, c = S.cfg[tool], er = tool === "eraser";
  for (const b of document.querySelectorAll("#tools [data-tool]")) { const k = S.cfg[b.dataset.tool]; if (k?.color) b.style.setProperty("--c", k.color); }
  const on = !!c && (S.kind === "pdf" || S.kind === "image") && !PEEK;
  $("opts").hidden = !on;
  if (!on) return;
  $("eraseMode").hidden = !er;
  $("colors").hidden = $("customWrap").hidden = er;
  $("sizes").hidden = er && c.mode !== "pixel";
  document.querySelector("#opts .sep").hidden = er && c.mode !== "pixel";
  for (const b of $("eraseMode").children) b.classList.toggle("on", b.dataset.m === c.mode);
  let custom = !er;
  for (const sw of $("colors").children) { const hit = sw.dataset.c === c.color; sw.classList.toggle("on", hit); if (hit) custom = false; }
  $("customWrap").classList.toggle("on", custom);
  if (!er) { $("customColor").value = c.color; $("customWrap").style.setProperty("--c", c.color); }
  $("sizes").replaceChildren(...SIZES[tool].map((w, i) => {
    const b = el("button", { className: "tb size" + (c.width === w ? " on" : ""), title: ["가늘게", "보통", "굵게"][i], onclick: () => { c.width = w; saveCfg(); showOpts(); } });
    if (tool === "text") b.append(el("span", { className: "ga", textContent: "가", style: `font-size:${11 + i * 3}px` }));
    else b.append(el("span", { className: "dotw", style: `width:${[4, 7, 11][i]}px;height:${[4, 7, 11][i]}px;${tool === "hl" ? "border-radius:2px;opacity:.7;" : ""}background:${er ? "currentColor" : c.color}` }));
    return b;
  }));
}
for (const color of COLORS) {
  const b = el("button", { className: "sw", title: COLOR_NAME[color] ?? color, onclick: () => { const c = S.cfg[S.tool]; if (c) { c.color = color; saveCfg(); showOpts(); } } });
  b.dataset.c = color; b.style.setProperty("--c", color);
  $("colors").append(b);
}
$("customColor").oninput = (e) => { const c = S.cfg[S.tool]; if (c && c.color !== undefined) { c.color = e.target.value; saveCfg(); showOpts(); } };
$("eraseMode").onclick = (e) => {
  const m = e.target.closest("[data-m]")?.dataset.m; if (!m) return;
  S.cfg.eraser.mode = m; localStorage.setItem("eraser", m); showOpts();
};

/* 단추에 커서를 올리면 이름이 뜬다. 기본 풍선(title)은 느리고 모양이 달라 직접 그린다. */
{
  const tip = $("tip"); let timer = 0, owner = null;
  tip.popover = "manual";
  const hide = () => { clearTimeout(timer); owner = null; tip.hidden = true; try { tip.hidePopover(); } catch {} };
  const show = (elx) => {
    const [name, ...rest] = elx.dataset.tip.split(": ");
    tip.replaceChildren(el("b", { textContent: name }), ...(rest.length ? [el("br"), el("span", { textContent: rest.join(": ") })] : []));
    tip.hidden = false;
    try { tip.hidePopover(); tip.showPopover(); } catch {}   // 맨 위 층에 띄워 대화상자 위에서도 보이게
    const r = elx.getBoundingClientRect(), t = tip.getBoundingClientRect();
    const below = r.bottom + 8 + t.height < innerHeight;
    tip.style.left = clamp(r.left + r.width / 2 - t.width / 2, 6, innerWidth - t.width - 6) + "px";
    tip.style.top = (below ? r.bottom + 8 : r.top - t.height - 8) + "px";
  };
  document.addEventListener("pointerover", (e) => {
    const elx = e.target.closest?.("button[title], input[title], [data-tip]");
    if (elx?.title) { elx.dataset.tip = elx.title; elx.setAttribute("aria-label", elx.title); elx.removeAttribute("title"); }
    if (elx === owner) return;
    hide();
    if (!elx?.dataset.tip || e.pointerType === "touch") return;
    owner = elx;
    timer = setTimeout(() => { if (owner === elx && elx.isConnected) show(elx); }, 350);
  });
  for (const ev of ["pointerdown", "keydown", "wheel", "blur"]) window.addEventListener(ev, hide, true);
  document.addEventListener("pointerleave", hide);
}
$("tools").addEventListener("click", (e) => { const b = e.target.closest("[data-tool]"); if (b) setTool(b.dataset.tool); });
$("btnUndo").onclick = undo; $("btnRedo").onclick = redo;
$("btnOpen").onclick = $("btnStartOpen").onclick = pickAndOpen;
$("btnSide").onclick = () => { document.body.classList.toggle("noside"); };
$("btnZoomIn").onclick = () => setZoom(S.zoom * 1.2);
$("btnZoomOut").onclick = () => setZoom(S.zoom / 1.2);
$("btnZoom").onclick = () => setZoom(fitZoom());
$("btnSave").onclick = save;
$("btnFind").onclick = () => toggleFind(true);
$("btnPrint").onclick = printDoc;
$("btnEdit").onclick = editInMain;
$("btnKeys").onclick = keySettings;

const ACTION_BTN = { open: "btnOpen", save: "btnSave", find: "btnFind", print: "btnPrint", side: "btnSide", undo: "btnUndo", redo: "btnRedo", zoomIn: "btnZoomIn", zoomOut: "btnZoomOut", fit: "btnZoom", keys: "btnKeys", main: "btnEdit" };
/** "C-KeyM" 같은 조합을 키보드 훅이 쓰는 값(가상 키 | 조합 키 << 16)으로. 바꿀 수 없으면 0. */
function comboToVk(combo) {
  const m = /^([CAS]*)-?(.+)$/.exec(combo ?? ""); if (!m) return 0;
  const code = combo.includes("-") ? m[2] : combo, mods = combo.includes("-") ? m[1] : "";
  const named = { Comma: 0xbc, Period: 0xbe, Equal: 0xbb, Minus: 0xbd, Slash: 0xbf, Semicolon: 0xba, Quote: 0xde, BracketLeft: 0xdb, BracketRight: 0xdd, Backslash: 0xdc, Backquote: 0xc0, Enter: 0x0d, Space: 0x20, Tab: 0x09 };
  const vk = /^Key[A-Z]$/.test(code) ? code.charCodeAt(3) : /^Digit\d$/.test(code) ? 0x30 + +code[5] : /^F(\d{1,2})$/.test(code) ? 0x6f + +code.slice(1) : named[code] ?? 0;
  if (!vk) return 0;
  return vk | (((mods.includes("C") ? 1 : 0) | (mods.includes("A") ? 2 : 0) | (mods.includes("S") ? 4 : 0)) << 16);
}
function applyKeys() {
  if (T && !PEEK) T.core.invoke("set_main_key", { key: comboToVk(S.akeys.main) }).catch(() => {});
  for (const [a, id] of Object.entries(ACTION_BTN)) {
    const b = $(id); b.dataset.base ??= (b.title || b.dataset.tip || "").replace(/ \([^)]*\)/, "");
    const [name, ...rest] = b.dataset.base.split(": ");
    b.title = `${name} (${comboName(S.akeys[a])})` + (rest.length ? ": " + rest.join(": ") : "");
    delete b.dataset.tip;
  }
  for (const b of document.querySelectorAll("#tools [data-tool]")) {
    const t = b.dataset.tool;
    b.title = `${TOOL_LABEL[t].replace(/\(.*\)/, "")} (${S.keys[t].toUpperCase()})` + ({ hand: ": 텍스트를 드래그해 선택", sign: ": 다시 누르면 새로 만들기", region: ": 동그라미로 표시한 부분 검색" }[t] ?? "");
  }
}
/** 전역 단축키 값(가상 키 코드 | 조합 키 << 16)을 읽기 좋은 이름으로. */
function hotkeyName(key) {
  const vk = key & 0xffff, m = key >> 16;
  const names = { 0x20: "Space", 0x0d: "Enter", 0x09: "Tab", 0x1b: "Esc", 0x2d: "Insert", 0x2e: "Delete", 0xc0: "`" };
  const base = names[vk] ?? (vk >= 0x70 && vk <= 0x7b ? `F${vk - 0x6f}` : (vk >= 0x30 && vk <= 0x5a) ? String.fromCharCode(vk) : `키 ${vk}`);
  return [(m & 1) && "Ctrl", (m & 2) && "Alt", (m & 4) && "Shift", (m & 8) && "Win", base].filter(Boolean).join(" + ");
}
/* 화면에 그리는 자판. [키 코드, 글자, 너비] */
const KB_ROWS = [
  [["Escape", "Esc", 1.3], ..."1 2 3 4 5 6 7 8 9 10 11 12".split(" ").map((n) => ["F" + n, "F" + n, 1])],
  [["Backquote", "`", 1], ..."1234567890".split("").map((n) => ["Digit" + n, n, 1]), ["Minus", "-", 1], ["Equal", "=", 1], ["Backspace", "⌫", 1.8]],
  [["Tab", "Tab", 1.5], ..."QWERTYUIOP".split("").map((c) => ["Key" + c, c, 1]), ["BracketLeft", "[", 1], ["BracketRight", "]", 1], ["Backslash", "\\", 1.3]],
  [["CapsLock", "Caps", 1.8], ..."ASDFGHJKL".split("").map((c) => ["Key" + c, c, 1]), ["Semicolon", ";", 1], ["Quote", "'", 1], ["Enter", "Enter", 2.05]],
  [["ShiftLeft", "Shift", 2.3], ..."ZXCVBNM".split("").map((c) => ["Key" + c, c, 1]), ["Comma", ",", 1], ["Period", ".", 1], ["Slash", "/", 1], ["ShiftRight", "Shift", 2.6]],
  [["ControlLeft", "Ctrl", 1.5], ["MetaLeft", "Win", 1.2], ["AltLeft", "Alt", 1.2], ["Space", "Space", 6.6], ["AltRight", "Alt", 1.2], ["ControlRight", "Ctrl", 1.5]],
];
const KB_VK = { Space: 0x20, Enter: 0x0d, Tab: 0x09, Backspace: 0x08, CapsLock: 0x14, Backquote: 0xc0, Minus: 0xbd, Equal: 0xbb, BracketLeft: 0xdb, BracketRight: 0xdd, Backslash: 0xdc, Semicolon: 0xba, Quote: 0xde, Comma: 0xbc, Period: 0xbe, Slash: 0xbf };
const KB_MOD = { Control: 1, Alt: 2, Shift: 4, Meta: 8 };
const codeMod = (code) => KB_MOD[code.replace(/Left$|Right$/, "")] ?? 0;
function codeVk(code) {
  if (/^Key[A-Z]$/.test(code)) return code.charCodeAt(3);
  if (/^Digit\d$/.test(code)) return code.charCodeAt(5);
  if (/^F\d+$/.test(code)) return 0x6f + +code.slice(1);
  return KB_VK[code] ?? 0;
}
function vkCode(vk) {
  if (vk >= 0x41 && vk <= 0x5a) return "Key" + String.fromCharCode(vk);
  if (vk >= 0x30 && vk <= 0x39) return "Digit" + String.fromCharCode(vk);
  if (vk >= 0x70 && vk <= 0x7b) return "F" + (vk - 0x6f);
  return Object.keys(KB_VK).find((c) => KB_VK[c] === vk) ?? "";
}
/** 한글 입력 상태에서도 같은 자리의 영문자·숫자를 돌려준다. */
function plainKey(e) {
  const m = /^(?:Key([A-Z])|Digit(\d))$/.exec(e.code ?? "");
  return m ? (m[1] ?? m[2]).toLowerCase() : (e.key ?? "").toLowerCase();
}

const KB_LABEL = Object.fromEntries(KB_ROWS.flat().map(([code, label]) => [code, label]));
/** 눌린 키를 "C-KeyS" 꼴로. 조합 키만 눌렀으면 null. */
function comboOf(e) {
  if (!e.code || codeMod(e.code) || e.metaKey) return null;
  const m = (e.ctrlKey ? "C" : "") + (e.altKey ? "A" : "") + (e.shiftKey ? "S" : "");
  return (m ? m + "-" : "") + e.code;
}
function comboName(combo) {
  const [m, code] = combo.includes("-") ? combo.split("-") : ["", combo];
  return [m.includes("C") && "Ctrl", m.includes("A") && "Alt", m.includes("S") && "Shift", KB_LABEL[code] ?? code.replace(/^Numpad/, "숫자판 ")].filter(Boolean).join(" + ");
}

/** 단축키 설정: 항목을 고르고 키를 누르면(또는 자판 그림을 누르면) 그 키에 불이 들어오며 바로 저장된다. */
async function keySettings() {
  if (PEEK || $("dlg").open) return;
  const dlg = $("dlg");
  const hot = T ? await T.core.invoke("get_hotkeys").catch(() => null) : null;
  const items = [
    ...Object.keys(S.keys).map((id) => ({ id, label: TOOL_LABEL[id].replace(/\(.*\)/, ""), kind: "tool" })),
    ...Object.keys(ACTIONS).map((id) => ({ id, label: ACTIONS[id][0], kind: "action" })),
    ...(hot ? [{ id: "quick", label: "빠른 미리보기", kind: "global" }, { id: "circle", label: "화면에서 서클 투 서치", kind: "global" }] : []),
  ];
  const GROUP = { tool: "도구", action: "메뉴", global: "전체" };
  let sel = items[0], armed = 0;   // armed: 자판 그림에서 눌러 둔 조합 키
  const note = el("span", { className: "knote" });
  const list = el("div", { className: "kgroups" });
  const board = el("div", { className: "kbd" });
  const keyEl = {};
  for (const r of KB_ROWS) board.append(el("div", { className: "krow" }, ...r.map(([code, label, w]) => (keyEl[code] = el("button", { className: "k", textContent: label, tabIndex: -1, style: `flex-grow:${w};flex-basis:${w * 34}px` })))));
  for (const [code, b] of Object.entries(keyEl)) b.dataset.code = code;
  const nameOf = (it) => (it.kind === "global" ? hotkeyName(hot[it.id]) : it.kind === "action" ? comboName(S.akeys[it.id]) : S.keys[it.id].toUpperCase());
  const modCodes = (m) => [(m & 1) && ["ControlLeft", "ControlRight"], (m & 2) && ["AltLeft", "AltRight"], (m & 4) && ["ShiftLeft", "ShiftRight"], (m & 8) && ["MetaLeft"]].filter(Boolean).flat();
  /** 항목이 쓰는 키 코드들. 첫째가 본 키, 나머지는 조합 키. */
  const codesOf = (it) => {
    if (it.kind === "tool") { const k = S.keys[it.id]; return [/\d/.test(k) ? "Digit" + k : "Key" + k.toUpperCase()]; }
    if (it.kind === "global") return [vkCode(hot[it.id] & 0xffff), ...modCodes(hot[it.id] >> 16)];
    const c = S.akeys[it.id], [m, code] = c.includes("-") ? c.split("-") : ["", c];
    return [code, ...modCodes((m.includes("C") ? 1 : 0) | (m.includes("A") ? 2 : 0) | (m.includes("S") ? 4 : 0))];
  };
  const HINT = { tool: " 영문자 또는 숫자 한 개만 쓸 수 있습니다.", action: " Ctrl 또는 Alt와 함께 누르세요.", quick: "", circle: " Ctrl + Shift 또는 Ctrl + Alt와 함께 누르세요." };
  const say = (t) => { note.textContent = t ?? `‘${sel.label}’에 사용할 키를 누르세요.` + (HINT[sel.id] ?? HINT[sel.kind]); };
  const paint = () => {
    list.replaceChildren(...Object.keys(GROUP).filter((g) => items.some((it) => it.kind === g)).flatMap((g) => [
      el("h4", { textContent: GROUP[g] }),
      el("div", { className: "kitems" }, ...items.filter((it) => it.kind === g).map((it) => el("button", { className: "kitem" + (it === sel ? " sel" : ""), tabIndex: -1, onclick: () => { sel = it; armed = 0; paint(); say(); } },
        el("span", { textContent: it.label }), el("kbd", { textContent: nameOf(it) })))),
    ]));
    const mine = new Set(codesOf(sel));
    const used = new Map();
    for (const it of items) if (it !== sel && it.kind === sel.kind) { const c = codesOf(it)[0]; used.set(c, used.has(c) ? used.get(c) + ", " + it.label : it.label); }
    for (const [code, b] of Object.entries(keyEl)) {
      const mod = codeMod(code);
      const ok = sel.kind === "tool" ? /^(Key[A-Z]|Digit\d)$/.test(code) : sel.kind === "global" ? (mod ? mod !== 8 : codeVk(code)) && code !== "Escape" : mod !== 8 && code !== "Escape";
      b.className = "k" + (mine.has(code) ? " on" : "") + (used.has(code) && !mine.has(code) ? " used" : "") + (ok ? "" : " off") + (mod && (armed & mod) ? " held" : "");
      b.title = ""; b.dataset.tip = mine.has(code) ? sel.label : used.get(code) ?? ""; if (!b.dataset.tip) delete b.dataset.tip;
    }
  };
  const flash = (code, cls) => { const b = keyEl[code]; if (!b) return; b.classList.remove("hit", "bad"); void b.offsetWidth; b.classList.add(cls); };
  const bad = (code, msg) => { flash(code, "bad"); say(msg); };
  /** 키 하나를 지금 고른 항목에 넣는다. mods: Ctrl 1, Alt 2, Shift 4, Win 8 */
  const assign = (code, mods) => {
    if (code === "Escape") return;
    if (sel.kind === "tool") {
      const m = /^(?:Key([A-Z])|Digit(\d))$/.exec(code);
      if (!m || mods) return bad(code, "도구 단축키는 영문자 또는 숫자 한 개만 쓸 수 있습니다.");
      const k = (m[1] ?? m[2]).toLowerCase();
      const other = items.find((o) => o.kind === "tool" && o !== sel && S.keys[o.id] === k);
      if (other) return bad(code, `${k.toUpperCase()}: ‘${other.label}’에서 이미 사용 중입니다.`);
      S.keys[sel.id] = k; localStorage.setItem("keys", JSON.stringify(S.keys));
    } else if (sel.kind === "action") {
      if (mods & 8) return bad(code, "Windows 키는 사용할 수 없습니다.");
      const combo = ((mods & 1 ? "C" : "") + (mods & 2 ? "A" : "") + (mods & 4 ? "S" : "")).replace(/.+/, "$&-") + code;
      if (!(mods & 3) && !/^F\d+$/.test(code)) return bad(code, "Ctrl 또는 Alt와 함께 눌러야 합니다. (F1~F12는 단독 사용 가능)");
      if (RESERVED_COMBO.includes(combo)) return bad(code, `${comboName(combo)}: 시스템 단축키라 사용할 수 없습니다.`);
      const otherId = EXTRA_COMBO[combo] ?? Object.keys(S.akeys).find((o) => o !== sel.id && S.akeys[o] === combo);
      if (otherId && otherId !== sel.id) return bad(code, `${comboName(combo)}: ‘${ACTIONS[otherId][0]}’에서 이미 사용 중입니다.`);
      S.akeys[sel.id] = combo; localStorage.setItem("akeys", JSON.stringify(S.akeys));
    } else {
      const vk = codeVk(code);
      if (!vk) return bad(code, "사용할 수 없는 키입니다.");
      const key = vk | (mods << 16);
      if (mods & 8) return bad(code, "Windows 키는 사용할 수 없습니다.");
      if (sel.id === "circle" && (!(mods & 1) || !(mods & 6))) return bad(code, "Ctrl + Shift 또는 Ctrl + Alt와 함께 눌러야 합니다. (예: Ctrl + Shift + Space)");
      if (sel.id === "quick" && !mods && (/^(Key|Digit)/.test(code) || ["Enter", "Tab", "Backspace"].includes(code))) return bad(code, "이 키를 단독으로 쓰면 파일 탐색기 사용에 방해가 됩니다. Ctrl과 함께 누르세요.");
      if (sel.id === "quick" && mods && !(mods & 1)) return bad(code, "조합 키를 쓰려면 Ctrl을 포함해야 합니다.");
      const other = items.find((o) => o.kind === "global" && o !== sel && hot[o.id] === key);
      if (other) return bad(code, `‘${other.label}’에서 이미 사용 중입니다.`);
      const prev = hot[sel.id], it = sel;
      hot[sel.id] = key;
      T.core.invoke("set_hotkey", { which: sel.id, key }).catch((e) => { hot[it.id] = prev; paint(); say(String(e)); });
    }
    applyKeys(); armed = 0; paint(); flash(code, "hit"); say(`‘${sel.label}’ 단축키를 변경했습니다: ${nameOf(sel)}`);
  };
  board.onclick = (e) => {
    const code = e.target.closest(".k")?.dataset.code; if (!code) return;
    const mod = codeMod(code);
    if (mod) { if (sel.kind === "tool") return bad(code, "도구 단축키는 영문자 또는 숫자 한 개만 쓸 수 있습니다."); armed ^= mod; paint(); return say("함께 사용할 키를 누르세요."); }
    assign(code, armed);
  };
  const down = (e) => {
    if (e.key === "Escape" || !e.code) return;
    e.preventDefault(); e.stopPropagation();
    keyEl[e.code]?.classList.add("held");
    if (codeMod(e.code) || e.repeat) return;
    assign(e.code, (e.ctrlKey ? 1 : 0) | (e.altKey ? 2 : 0) | (e.shiftKey ? 4 : 0) | (e.metaKey ? 8 : 0));
  };
  const up = (e) => { if (e.key !== "Escape") e.preventDefault(); const b = keyEl[e.code]; if (b && !(codeMod(e.code) & armed)) b.classList.remove("held"); };
  const reset = el("button", { className: "tb", textContent: "기본값으로 재설정", onclick: () => {
    Object.assign(S.keys, { hand: "v", pen: "p", hl: "h", eraser: "e", text: "t", sign: "g", region: "q" });
    for (const k of Object.keys(ACTIONS)) S.akeys[k] = ACTIONS[k][1];
    localStorage.removeItem("keys"); localStorage.removeItem("akeys");
    if (hot) {
      // 서로 겹치지 않게: 빠른 미리보기를 먼저 기본값으로, 그다음 서클 투 서치.
      hot.quick = 0x20; hot.circle = 0x20 | (5 << 16);
      T.core.invoke("set_hotkey", { which: "quick", key: hot.quick }).catch(() => {})
        .then(() => T.core.invoke("set_hotkey", { which: "circle", key: hot.circle })).catch((e) => say(`기본값으로 재설정할 수 없습니다. (${e})`));
    }
    applyKeys(); paint(); say("모든 단축키를 기본값으로 재설정했습니다.");
  } });
  window.addEventListener("keydown", down, true); window.addEventListener("keyup", up, true);
  dlg.classList.add("wide");
  T?.core.invoke("hotkeys_pause", { on: true });
  paint(); say();
  await dialog({ title: "단축키", body: [list, board, el("div", { className: "krowend" }, note, reset)], buttons: [{ label: "닫기", accent: true, value: true }] });
  window.removeEventListener("keydown", down, true); window.removeEventListener("keyup", up, true);
  dlg.classList.remove("wide");
  T?.core.invoke("hotkeys_pause", { on: false });
}

viewer.addEventListener("wheel", (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  setZoom(S.zoom * Math.exp(-clamp(e.deltaY, -200, 200) * 0.0015), { x: e.clientX, y: e.clientY });
}, { passive: false });
let scrollRaf = 0;
viewer.addEventListener("scroll", () => { scrollRaf ||= requestAnimationFrame(() => { scrollRaf = 0; updateCurrent(); }); });
window.addEventListener("resize", placeIndicator);

let isFull = false;
/** 전체 화면을 켜고 끈다(값을 안 주면 반대로). */
async function setFull(on = !isFull) {
  isFull = on; document.body.classList.toggle("full", on);
  try { await T?.window.getCurrentWindow().setFullscreen(on); } catch {}
  if (!T) { try { on ? await document.documentElement.requestFullscreen() : await document.exitFullscreen(); } catch {} }
  if (on) toast("전체 화면을 끝내려면 Esc를 누르세요.", 2500);
}
/** 메인 화면으로: 빠른 미리보기에서는 뷰어 창으로 열고, 전체 화면에서는 보통 창으로 돌아간다. */
async function toMain() {
  if (PEEK) return editInMain();
  if (isFull) return setFull(false);
  // 메인 창에서는 시작 화면(최근 항목)으로 돌아간다.
  if (!S.kind && $("info").hidden) return;
  if (!(await confirmDiscard())) return;
  openSeq++; resetDoc(null, "", null); showRecent();
}
function closeWindow() {
  if (PEEK) return T?.core.invoke("peek_hide");
  if (isFull) setFull(false);
  T?.window.getCurrentWindow().close().catch(() => {});
}
function editInMain() { if (T && S.path) T.core.invoke("open_in_main", { path: S.path }); }

function onKey(e) {
  if (e.key === "F5" || (e.key === "BrowserRefresh")) return e.preventDefault();   // 새로 고침하면 표시가 사라진다
  if ($("dlg").open) return;
  const ae = document.activeElement;
  const typing = /^(INPUT|TEXTAREA)$/.test(ae?.tagName) && ae.type !== "range" && !ae.readOnly;
  const k = plainKey(e);
  const combo = comboOf(e);
  const act = combo && (EXTRA_COMBO[combo] ?? Object.keys(S.akeys).find((a) => S.akeys[a] === combo));
  // 웹 화면의 기본 단축키(새로 고침·찾기·인쇄 등)는 단축키를 바꿨더라도 항상 막는다. 새로 고침되면 편집 내용이 사라진다.
  if (BROWSER_COMBO.includes(combo)) e.preventDefault();
  if (act) {
    const has = S.kind && S.kind !== "media", paged = S.pages.length > 0, edit = act === "undo" || act === "redo";
    if (edit && typing) return;   // 글자 칸 안에서는 칸의 실행 취소가 먼저
    e.preventDefault();
    const run = {
      keys: [!PEEK, keySettings], open: [!PEEK, pickAndOpen], save: [paged && !PEEK, save], find: [has, () => toggleFind(true)], print: [has, printDoc], ocr: [paged, ocrAll],
      side: [paged, () => $("btnSide").click()], undo: [paged, undo], redo: [paged, redo],
      zoomIn: [has, () => setZoom(S.zoom * 1.2)], zoomOut: [has, () => setZoom(S.zoom / 1.2)], fit: [has, () => setZoom(fitZoom())], actual: [has, () => setZoom(1)],
      full: [!PEEK, () => setFull()], main: [true, toMain], close: [true, closeWindow],
    }[act];
    if (run[0]) run[1]();
    return;
  }
  if (e.ctrlKey || e.metaKey) return;
  if (k === "escape" && isFull && $("region").hidden && $("find").hidden) return setFull(false);
  if (k === "escape" && !$("region").hidden) return closeRegion();
  if (k === "escape" && !$("find").hidden) return toggleFind(false);
  if (typing || e.altKey) return;
  if (PEEK) {
    if (k === " " || k === "escape") { e.preventDefault(); T?.core.invoke("peek_hide"); }
    else if (k === "enter") { e.preventDefault(); editInMain(); }
    return;
  }
  // 재생 중: Space·K 재생/일시 정지, ←/→ 5초 이동, M 음소거
  if (S.kind === "media" && !e.ctrlKey && document.activeElement !== video) {
    if (k === " " || k === "k") { e.preventDefault(); return video.paused ? video.play().catch(() => {}) : video.pause(); }
    if (k === "arrowleft" || k === "arrowright") { e.preventDefault(); video.currentTime = Math.max(0, video.currentTime + (k === "arrowleft" ? -5 : 5)); return; }
    if (k === "m") { video.muted = !video.muted; return; }
  }
  if (!S.pages.length && S.kind !== "html") return;
  const tool = Object.keys(S.keys).find((t) => S.keys[t] === k);
  if (tool) { e.preventDefault(); setTool(tool); }
}
window.addEventListener("keydown", onKey);

// ───────────────────────── 쪽의 글자(찾기·영역 검색·글자 인식 공용) ─────────────────────────
/** 쪽의 글자 조각 목록. 좌표는 화면 기준 쪽 단위(왼쪽 위 원점). pdf 조각은 회전 계산용 원래 좌표도 갖는다. */
async function pageText(p) {
  if (p.text) return p.text;
  if (p.bitmap) return [];
  await ensurePage(p);
  const tc = await p.pdfPage.getTextContent();
  return (p.text = tc.items.filter((it) => it.str.trim()).map((it) => {
    const h = it.height || Math.hypot(it.transform[2], it.transform[3]);
    const pdf = { x: it.transform[4], y: it.transform[5], w: it.width, h };
    return { t: it.str, s: it.str.toLowerCase(), pdf, ...partRect(p, { pdf }, 0, 1) };
  }));
}
/** 글자 조각의 앞에서 f0~f1 비율 구간이 차지하는 네모. */
function partRect(p, it, f0, f1) {
  if (!it.pdf) return { x: it.x + it.w * f0, y: it.y, w: it.w * (f1 - f0), h: it.h };
  const { x, y, w, h } = it.pdf;
  const [ax, ay, bx, by] = p.vp.convertToViewportRectangle([x + w * f0, y - h * 0.22, x + w * f1, y + h * 0.88]);
  return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) };
}

// ───────────────────────── 글자 인식 ─────────────────────────
let ocrRun = null;   // 진행 중인 글자 인식 { token, stop, at }
async function ocrAll(auto = false) {
  if (!S.pages.length) return;
  if (ocrRun && ocrRun.token === S.docToken) {
    if (auto) return;
    if (performance.now() - ocrRun.at < 600) return;   // 두 번 누르기(더블 클릭)로 바로 멈추지 않게
    ocrRun.stop = true; return toast("텍스트 인식을 중단하는 중…");
  }
  const run = (ocrRun = { token: S.docToken, stop: false, at: performance.now() });
  const token = S.docToken;
  try {
    // 원래 글자가 들어 있는 쪽은 건너뛴다. 이미 인식한 쪽은 다시 누르면 새로 읽는다.
    const targets = [];
    for (const p of S.pages) if (p.ocr || !(await pageText(p)).length) targets.push(p);
    if (token !== S.docToken) return;
    if (!targets.length) return auto || toast("이미 텍스트가 포함된 문서입니다.", 4500);
    const { recognize } = await import("./ocr.js");
    let found = 0, engine = "";
    for (const [n, p] of targets.entries()) {
      if (targets.length > 1 || !auto) toast(`텍스트 인식 중… ${n + 1} / ${targets.length}${auto ? "" : " (Ctrl+R을 다시 누르면 중단)"}`, 0);
      const { cv, k } = await renderFull(p, 3, { white: true });
      const r = await recognize(cv);
      if (token !== S.docToken) return;
      if (run.stop) { toast(`텍스트 인식을 중단했습니다. (${n} / ${targets.length}페이지 완료)`); return; }
      engine = r.engine;
      p.text = r.words.map((w) => ({ t: w.text, s: w.text.toLowerCase(), x: w.x / k, y: w.y / k, w: w.w / k, h: w.h / k }));
      p.ocr = true; p.index = null; found += r.words.length;
      p.tl?.remove(); p.tl = null;
      if (p.visible) buildTextLayer(p);
    }
    if (!auto || targets.length > 1) toast(found ? `텍스트 인식을 완료했습니다.${engine === "tesseract" ? " (기본 인식 엔진 사용)" : ""}` : "텍스트를 찾을 수 없습니다.", 4500);
    if (!$("find").hidden) runFind();
  } catch (e) {
    if (token === S.docToken && !auto) toast(`텍스트를 인식할 수 없습니다. (${e?.message ?? e})`);
  } finally {
    if (ocrRun === run) ocrRun = null;
    if (auto && /^텍스트 인식 중/.test($("toast").textContent) && token === S.docToken) $("toast").hidden = true;
  }
}

// ───────────────────────── 영역 검색 ─────────────────────────
let regionPage = null;
/** 지금 고른 곳을 그림으로 잘라 낸다. */
async function cropRegion() {
  const p = regionPage, r = p.rect;
  const { cv, k } = await renderFull(p, 3, { white: true, annots: true });
  const crop = el("canvas", { width: Math.max(1, Math.round(r.w * k)), height: Math.max(1, Math.round(r.h * k)) });
  crop.getContext("2d").drawImage(cv, -Math.round(r.x * k), -Math.round(r.y * k));
  return crop;
}
/** 누른 자리의 글자(같은 줄의 조각들)를 골라 검색한다. */
async function tapRegion(p, q) {
  const items = await pageText(p);
  const hit = items.find((it) => q[0] >= it.x - 2 && q[0] <= it.x + it.w + 2 && q[1] >= it.y - 2 && q[1] <= it.y + it.h + 2);
  if (!hit) { drawOverlay(p); return toast(items.length ? "글자를 누르거나 찾을 부분을 동그라미로 그리세요." : "찾을 부분을 동그라미로 그리세요."); }
  const pick = [hit];   // PDF는 그 글자 조각, 사진은 인식한 낱말 하나
  const m = 2;
  const x = Math.min(...pick.map((i) => i.x)) - m, y = Math.min(...pick.map((i) => i.y)) - m;
  p.rect = { x, y, w: Math.max(...pick.map((i) => i.x + i.w)) + m - x, h: Math.max(...pick.map((i) => i.y + i.h)) + m - y };
  drawOverlay(p); readRegion(p);
}
function closeRegion() {
  $("region").hidden = true;
  if (regionPage) { regionPage.rect = null; drawOverlay(regionPage); regionPage = null; }
}
async function readRegion(p) {
  regionPage = p;
  const r = p.rect, box = $("region"), ta = $("regionText");
  const pr = p.el.getBoundingClientRect(), br = $("body").getBoundingClientRect();
  box.hidden = false;
  box.style.left = clamp(pr.left - br.left + r.x * scale(), 10, br.width - 392) + "px";
  const below = pr.top - br.top + (r.y + r.h) * scale() + 14;
  box.style.top = (below + 230 < br.height ? below : clamp(pr.top - br.top + r.y * scale() - 244, 76, br.height - 240)) + "px";
  $("regionLens").classList.remove("main"); $("regionWeb").classList.remove("main");
  ta.value = "인식 중…";
  const token = S.docToken;
  let text = "";
  try {
    const inside = (await pageText(p)).filter((it) => {
      const cx = it.x + it.w / 2, cy = it.y + it.h / 2;
      return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
    });
    if (inside.length) {
      inside.sort((a, b) => a.y - b.y || a.x - b.x);
      const lines = [];
      for (const it of inside) {
        const last = lines[lines.length - 1];
        if (last && Math.abs(it.y - last.y) < Math.max(it.h, last.h) * 0.6) last.items.push(it);
        else lines.push({ y: it.y, h: it.h, items: [it] });
      }
      text = lines.map((l) => l.items.sort((a, b) => a.x - b.x).map((it) => it.t).join(" ")).join("\n");
    } else {
      text = (await (await import("./ocr.js")).recognize(await cropRegion())).text;
    }
  } catch (e) { text = ""; toast(`텍스트를 인식할 수 없습니다. (${e?.message ?? e})`); }
  if (token !== S.docToken || regionPage !== p) return;
  ta.value = text.replace(/[ \t]+/g, " ").trim();
  ta.placeholder = "글자가 없습니다. 이미지로 검색해 보세요.";
  (ta.value ? $("regionWeb") : $("regionLens")).classList.add("main");
  ta.focus(); ta.select();
}
const regionValue = () => { const ta = $("regionText"); return (ta.selectionEnd > ta.selectionStart ? ta.value.slice(ta.selectionStart, ta.selectionEnd) : ta.value).trim(); };
$("regionCopy").onclick = async () => {
  try { await navigator.clipboard.writeText(regionValue()); toast("복사됨"); }
  catch { $("regionText").select(); document.execCommand("copy"); toast("복사됨"); }
};
$("regionWeb").onclick = () => regionValue() && openExternal("https://www.google.com/search?q=" + encodeURIComponent(regionValue()));
$("regionTr").onclick = () => regionValue() && openExternal("https://translate.google.com/?sl=auto&tl=ko&op=translate&text=" + encodeURIComponent(regionValue()));
$("regionLens").onclick = async () => {
  if (!regionPage?.rect) return;
  try {
    const cv = await cropRegion();
    const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
    try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); } catch {}
    if (T) {
      const b64 = cv.toDataURL("image/png").split(",")[1];
      await T.core.invoke("lens_search", { pngBase64: b64 });
      toast("Google 렌즈에서 검색합니다. 결과가 안 뜨면 렌즈에서 Ctrl+V로 붙여 넣으세요.", 6000);
    } else {
      openExternal("https://lens.google.com/");
      toast("이미지를 복사했습니다. Google 렌즈에서 Ctrl+V로 붙여 넣으세요.", 8000);
    }
  } catch (e) { toast(`이미지로 검색할 수 없습니다. (${e?.message ?? e})`); }
};
$("regionClose").onclick = closeRegion;
$("regionText").addEventListener("keydown", (e) => { if (e.key === "Escape") closeRegion(); });

// ───────────────────────── 찾기 ─────────────────────────
function toggleFind(on) {
  if (!S.kind || S.kind === "media") return;
  $("find").hidden = !on;
  if (on) { $("findInput").focus(); $("findInput").select(); if ($("findInput").value) runFind(); }
  else { $("findInput").blur(); clearHits(); }
}
function clearHits() {
  S.findToken++;
  S.hits = []; S.hitIdx = -1;
  for (const p of S.pages) if (p.hits.length) { p.hits = []; drawOverlay(p); }
  $("findCount").textContent = "";
}
/** 쪽의 글자를 빈칸 없이 이어 붙인 문자열과, 각 글자가 어느 조각의 몇 번째인지의 표. */
async function pageIndex(p) {
  const items = await pageText(p);
  if (p.index?.items === items) return p.index;
  let str = ""; const map = [];
  items.forEach((it, n) => { for (let i = 0; i < it.s.length; i++) if (/\S/.test(it.s[i])) { str += it.s[i]; map.push([n, i]); } });
  return (p.index = { items, str, map });
}
async function runFind() {
  clearHits();
  const q = $("findInput").value.toLowerCase().replace(/\s+/g, "");
  if (!q || S.kind === "html") return;
  const token = S.findToken;
  const hits = [];
  let blank = 0;
  for (const p of S.pages) {
    const { items, str, map } = await pageIndex(p);
    if (token !== S.findToken) return;
    if (!items.length && !p.ocr) blank++;
    for (let at = str.indexOf(q); at >= 0; at = str.indexOf(q, at + q.length)) {
      // 찾은 구간을 조각별로 나눠 네모를 만든다. 같은 group이 한 건이다.
      const group = {};
      let first = true;
      for (let c = at; c < at + q.length; ) {
        const [n, i0] = map[c];
        let i1 = i0;
        while (c + 1 < at + q.length && map[c + 1][0] === n) { c++; i1 = map[c][1]; }
        c++;
        const it = items[n];
        const hit = { p, group, first, ...partRect(p, it, i0 / it.s.length, (i1 + 1) / it.s.length) };
        p.hits.push(hit); if (first) hits.push(hit);
        first = false;
      }
    }
  }
  S.hits = hits;
  if (blank && !ocrRun && !S.ocrAuto) { S.ocrAuto = true; ocrAll(true); }   // 스캔 페이지는 자동으로 인식해 함께 찾는다(끝나면 다시 찾는다)
  if (!hits.length) { $("findCount").textContent = "결과 없음"; return; }
  const first = hits.findIndex((h) => h.p.i >= S.current);
  gotoHit(first < 0 ? 0 : first);
  for (const p of S.pages) if (p.hits.length) drawOverlay(p);
}
function gotoHit(i) {
  if (S.kind === "html") {
    const q = $("findInput").value.trim();
    if (q && !frame.contentWindow.find(q, false, i < 0, true)) $("findCount").textContent = "결과 없음"; else $("findCount").textContent = "";
    return;
  }
  if (!S.hits.length) return;
  const prev = S.hits[S.hitIdx];
  S.hitIdx = (i + S.hits.length) % S.hits.length;
  const h = S.hits[S.hitIdx];
  $("findCount").textContent = `${S.hitIdx + 1} / ${S.hits.length}`;
  const top = h.p.el.offsetTop + h.y * scale();
  if (top < viewer.scrollTop + 40 || top > viewer.scrollTop + viewer.clientHeight - 80) viewer.scrollTop = top - viewer.clientHeight / 3;
  const left = h.p.el.offsetLeft + h.x * scale();
  if (left < viewer.scrollLeft || left > viewer.scrollLeft + viewer.clientWidth - 60) viewer.scrollLeft = left - viewer.clientWidth / 3;
  if (prev && prev.p !== h.p) drawOverlay(prev.p);
  drawOverlay(h.p);
}
let findTimer;
$("findInput").addEventListener("input", () => { clearTimeout(findTimer); findTimer = setTimeout(runFind, 180); });
$("findInput").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.isComposing) return;
  e.preventDefault();
  if (S.kind === "html") gotoHit(e.shiftKey ? -1 : 1); else gotoHit(S.hitIdx + (e.shiftKey ? -1 : 1));
});
$("findNext").onclick = () => (S.kind === "html" ? gotoHit(1) : gotoHit(S.hitIdx + 1));
$("findPrev").onclick = () => (S.kind === "html" ? gotoHit(-1) : gotoHit(S.hitIdx - 1));
$("findClose").onclick = () => toggleFind(false);

// ───────────────────────── 저장 ─────────────────────────
const canvasBytes = (cv, type = "image/png", q) => new Promise((res, rej) => cv.toBlob(async (b) => (b ? res(new Uint8Array(await b.arrayBuffer())) : rej(new Error("이미지를 만들 수 없습니다."))), type, q));

/** 표시를 원본에 입힌 결과 파일을 만든다. PDF는 원래 쪽 위에 표시만 덧그린다(글자는 그대로 남는다). */
async function buildOutput() {
  if (S.kind === "image" && !S.converted) {
    const p = S.pages[0], cv = el("canvas", { width: p.bitmap.width, height: p.bitmap.height });
    const ctx = cv.getContext("2d");
    ctx.drawImage(p.bitmap, 0, 0);
    drawAnnots(ctx, p.annots, BASE);
    return { bytes: await canvasBytes(cv), ext: "png" };
  }
  const { PDFDocument, degrees } = window.PDFLib;
  let out = null;
  if (!S.locked) { try { out = await PDFDocument.load(S.bytes); } catch {} }
  if (!out) {
    // 암호가 걸렸거나 구조를 고칠 수 없는 PDF: 쪽을 그림으로 바꿔 새 PDF를 만든다.
    out = await PDFDocument.create();
    for (const [n, p] of S.pages.entries()) {
      toast(`저장 중… ${n + 1} / ${S.pages.length}`, 0);
      const { cv } = await renderFull(p, 2, { annots: true, white: true });
      const img = await out.embedJpg(await canvasBytes(cv, "image/jpeg", 0.9));
      out.addPage([p.w, p.h]).drawImage(img, { x: 0, y: 0, width: p.w, height: p.h });
    }
    return { bytes: await out.save(), ext: "pdf", raster: true };
  }
  const outPages = out.getPages();
  for (const p of S.pages) {
    if (!p.annots.length) continue;
    const k = capK(p, 3);
    const cv = el("canvas", { width: Math.round(p.w * k), height: Math.round(p.h * k) });
    drawAnnots(cv.getContext("2d"), p.annots, k);
    const img = await out.embedPng(await canvasBytes(cv));
    const pg = outPages[p.i], box = pg.getCropBox();
    const rot = ((pg.getRotation().angle % 360) + 360) % 360;
    // 화면은 쪽을 시계 방향으로 rot만큼 돌려 보여 주므로, 덧그림은 반대로 돌려 넣는다.
    const at = {
      0: [box.x, box.y], 90: [box.x + box.width, box.y],
      180: [box.x + box.width, box.y + box.height], 270: [box.x, box.y + box.height],
    }[rot] ?? [box.x, box.y];
    pg.drawImage(img, { x: at[0], y: at[1], width: p.w, height: p.h, rotate: degrees(rot) });
  }
  return { bytes: await out.save(), ext: "pdf" };
}

async function save() {
  if (!S.pages.length || PEEK) return;
  closeEditor(true);
  try {
    const out = await buildOutput();
    const name = `${S.name.replace(/\.[^.]+$/, "")} (편집됨).${out.ext}`;
    const done = out.raster ? " 암호로 보호된 PDF는 이미지로 저장되어 텍스트 검색이 지원되지 않습니다." : "";
    if (T) {
      const dir = S.path ? S.path.replace(/[^\\/]+$/, "") : "";
      const path = await T.dialog.save({ defaultPath: dir + name, filters: [{ name: out.ext.toUpperCase(), extensions: [out.ext] }] });
      if (!path) { $("toast").hidden = true; return; }
      await T.core.invoke("write_file", out.bytes, { headers: { "x-path": encodeURIComponent(path) } });
      toast(`‘${baseName(path)}’에 저장했습니다.${done}`, done ? 6000 : 3200);
    } else {
      const a = el("a", { href: URL.createObjectURL(new Blob([out.bytes])), download: name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      toast(`저장했습니다.${done}`);
    }
    setDirty(false);
  } catch (e) {
    toast(`저장할 수 없습니다. (${e?.message ?? e})`);
  }
}
window.__buildOutput = buildOutput; // 시험 스크립트용

// ───────────────────────── 인쇄 ─────────────────────────
async function printDoc() {
  if (S.kind === "html") return frame.contentWindow.print();
  if (!S.pages.length) return;
  closeEditor(true);
  const box = $("print"), token = S.docToken, urls = [];
  box.replaceChildren();
  try {
    for (const [n, p] of S.pages.entries()) {
      toast(`인쇄 준비 중… ${n + 1} / ${S.pages.length}`, 0);
      const { cv } = await renderFull(p, 2.2, { annots: true, white: true });
      const url = URL.createObjectURL(new Blob([await canvasBytes(cv, "image/jpeg", 0.92)], { type: "image/jpeg" }));
      urls.push(url);
      const img = el("img", { src: url });
      box.append(img);
      await img.decode().catch(() => {});
      if (token !== S.docToken) return;
    }
    $("toast").hidden = true;
    window.addEventListener("afterprint", () => { box.replaceChildren(); urls.forEach((u) => URL.revokeObjectURL(u)); }, { once: true });
    window.print();
  } catch (e) {
    toast(`인쇄할 수 없습니다. (${e?.message ?? e})`);
  }
}
window.__preparePrint = printDoc;

// ───────────────────────── 최근 파일·끌어다 놓기·시작 ─────────────────────────
function recentList() { try { return JSON.parse(localStorage.getItem("recent") ?? "[]"); } catch { return []; } }
function remember(path) {
  localStorage.setItem("recent", JSON.stringify([path, ...recentList().filter((p) => p !== path)].slice(0, 6)));
  showRecent();
}
/** 파일 아이콘(확장자 배지가 붙은 문서 모양) */
function fileIcon(name, dir = false) {
  const n = $("ficonTpl").content.firstElementChild.cloneNode(true);
  const ext = extOf(name);
  n.classList.add(dir ? "folder" : fileTone(ext));
  n.querySelector(".badge").textContent = dir ? "" : ext.toUpperCase().slice(0, 5);
  return n;
}
function showRecent() {
  const list = T && !PEEK ? recentList() : [];
  $("recent").hidden = !list.length;
  $("recentList").replaceChildren(...list.map((path, i) => {
    const forget = el("span", { className: "x", title: "목록에서 제거", onclick: (e) => {
      e.stopPropagation();
      localStorage.setItem("recent", JSON.stringify(recentList().filter((p) => p !== path)));
      showRecent();
    } }, "×");
    const b = el("button", { onclick: () => openPath(path), title: path },
      fileIcon(baseName(path)), el("span", { className: "name", textContent: baseName(path) }), el("small", { textContent: path.replace(/[\\/][^\\/]*$/, "").replace(/^.*[\\/]/, "") }), forget);
    return el("li", { style: `--i:${i}` }, b);
  }));
}

$("filePick").onchange = (e) => { openFileObject(e.target.files[0]); e.target.value = ""; };

if (T) {
  const win = T.window.getCurrentWindow();
  if (PEEK) {
    // 빠른 미리보기 창: 탐색기에서 고른 파일 경로를 받아 보여 준다.
    T.event.listen("peek-open", (ev) => openPath(ev.payload));
    T.event.listen("peek-clear", () => { openSeq++; resetDoc(null, "", null); });
    T.core.invoke("peek_path").then((path) => path && openPath(path));
    win.onCloseRequested((ev) => { ev.preventDefault(); T.core.invoke("peek_hide"); });
  } else {
    T.webview.getCurrentWebview().onDragDropEvent((ev) => {
      const t = ev.payload.type;
      document.body.classList.toggle("dragging", t === "enter" || t === "over");
      if (t === "drop" && ev.payload.paths?.[0]) openPath(ev.payload.paths[0]);
    });
    win.onCloseRequested(async (ev) => {
      closeEditor(true);
      T.core.invoke("hotkeys_pause", { on: false }).catch(() => {});
      if (!(await confirmDiscard())) ev.preventDefault();
    });
    const takePending = () => T.core.invoke("initial_file").then((path) => path && openPath(path));
    T.event.listen("open-file", takePending);
    T.event.listen("quit-request", async () => { closeEditor(true); if (await confirmDiscard()) T.core.invoke("quit"); });
    takePending();
  }
} else {
  window.addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("dragging"); });
  window.addEventListener("dragleave", () => document.body.classList.remove("dragging"));
  window.addEventListener("drop", (e) => { e.preventDefault(); document.body.classList.remove("dragging"); openFileObject(e.dataTransfer.files[0]); });
}
window.addEventListener("contextmenu", (e) => { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });

showRecent();
applyKeys();
setTool("hand");
