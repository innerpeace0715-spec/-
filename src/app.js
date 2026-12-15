// 미리보기: PDF·이미지·문서·동영상을 열고, 보고, 표시하는 뷰어.
import * as pdfjs from "./vendor/pdf.min.js";
import { toHtml, sanitize, FRAME_CSS, OFFICE_EXT, HTML_EXT, TEXT_EXT } from "./docs.js";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdf.worker.min.js", import.meta.url).href;
const VENDOR = new URL("./vendor/", import.meta.url).href;

const T = window.__TAURI__ ?? null;          // 브라우저에서 열면 null (시험용 대체 경로 사용)
const PEEK = new URLSearchParams(location.search).has("peek");   // 빠른 미리보기 창
const BASE = 96 / 72;                        // 100%에서 PDF 1pt가 차지하는 CSS 픽셀
const MAX_PIXELS = 16e6;                     // 쪽 하나에 쓰는 캔버스 픽셀 상한
const FONT = '"Segoe UI", "Malgun Gothic", "맑은 고딕", sans-serif';
const LINE = 1.3;
const HL_ALPHA = 0.4;
const COLORS = ["#1b1b1b", "#e5484d", "#f76b15", "#ffd60a", "#30a46c", "#0090ff", "#8e4ec6"];
const IMAGE_EXT = ["png", "jpg", "jpeg", "webp", "gif", "bmp"];
const MEDIA_EXT = ["mp4", "m4v", "webm", "mov", "mkv", "mp3", "wav", "m4a", "ogg", "flac"];
const ALL_EXT = ["pdf", ...IMAGE_EXT, ...new Set([...OFFICE_EXT, ...HTML_EXT]), ...MEDIA_EXT];

const $ = (id) => document.getElementById(id);
const viewer = $("viewer"), pagesEl = $("pages"), side = $("side"), frame = $("frame"), video = $("video");

const S = {
  kind: null, doc: null, bytes: null, name: "", path: null, locked: false,
  pages: [], zoom: 1, tool: "hand", current: 0,
  undo: [], redo: [], dirty: false,
  cfg: { pen: { color: "#e5484d", width: 3 }, hl: { color: "#ffd60a", width: 14 }, text: { color: "#1b1b1b", width: 6 } },
  hits: [], hitIdx: -1, findToken: 0, docToken: 0,
  keys: { hand: "v", pen: "p", hl: "h", eraser: "e", text: "t", sign: "g", region: "q" },
};
const TOOL_LABEL = { hand: "선택(글자 고르기·복사)", pen: "펜", hl: "형광펜", eraser: "지우개", text: "글자 넣기", sign: "서명", region: "서클 투 서치" };
try { Object.assign(S.keys, JSON.parse(localStorage.getItem("keys") ?? "{}")); } catch {}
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
const baseName = (p) => p.replace(/^.*[\\/]/, "");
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
  const msg = "저장하지 않은 표시가 있습니다. 버리고 계속할까요?";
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
  if (T?.opener) T.opener.openUrl(url).catch((e) => toast(`브라우저를 열지 못했습니다: ${e}`));
  else window.open(url, "_blank", "noopener");
}

// ───────────────────────── 열기 ─────────────────────────
async function pickAndOpen() {
  if (!T) return $("filePick").click();
  const path = await T.dialog.open({ multiple: false, filters: [{ name: "문서·이미지·동영상", extensions: ALL_EXT }] });
  if (path) await openPath(path);
}

const MB = 1048576;
const readPath = async (path, max) => new Uint8Array(await T.core.invoke("read_file", { path, max }));
/** 여는 요청의 순번. 여는 도중 다른 파일을 열면 앞선 요청은 화면에 반영하지 않는다. */
let openSeq = 0;
class Stale extends Error {}
const fresh = (seq) => { if (seq !== openSeq) throw new Stale(); };

async function openPath(path) {
  if (!(await confirmDiscard())) return;
  const seq = ++openSeq;
  const name = baseName(path), ext = extOf(name);
  try {
    // 미리보기 창은 아는 형식만 읽는다(큰 압축 파일·실행 파일을 통째로 읽지 않게).
    if (PEEK && !ALL_EXT.includes(ext)) return showInfo(name, "미리 볼 수 없는 형식입니다");
    const cap = (TEXT_EXT.includes(ext) ? 8 : PEEK ? 400 : 1500) * MB;
    if (MEDIA_EXT.includes(ext)) {
      openMedia(T.core.convertFileSrc(path), name, path);
    } else {
      let done = false, why = "";
      if (OFFICE_EXT.includes(ext)) {
        const quick = HTML_EXT.includes(ext);
        const conv = T.core.invoke("convert_office", { path }).then((pdf) => ({ pdf }), (e) => ({ err: String(e?.message ?? e) }));
        // 전에 바꿔 둔 결과가 있으면 곧바로 온다. 아니면 기다리지 않고 간이 보기부터 띄운다.
        let r = await Promise.race([conv, new Promise((res) => setTimeout(() => res(null), quick ? 150 : 2 ** 30))]);
        fresh(seq);
        if (!r) {
          await openHtml(await readPath(path, cap), ext, name, path, seq, "먼저 간이 보기로 열었습니다. 원본 배치로 바꾸는 중…", 0);
          done = true;
          r = await conv;
          fresh(seq);
        }
        if (r.pdf) {
          await openBytes(await readPath(r.pdf), name, path, seq);
          $("toast").hidden = true;
          done = true;
        } else {
          why = r.err;
          if (!quick) throw new Error(/인터넷/.test(why) ? why : `이 형식은 Microsoft Office가 있어야 열 수 있습니다 (${why})`);
          if (done && !PEEK) toast(/인터넷/.test(why) ? "인터넷에서 받은 문서라 안전한 간이 보기로 보여 줍니다." : "오피스로 바꾸지 못해 간이 보기로 보여 줍니다. 배치가 원본과 다를 수 있습니다.", 5000);
          else if (done) $("toast").hidden = true;
        }
      }
      if (!done) {
        const bytes = await readPath(path, cap);
        fresh(seq);
        if (HTML_EXT.includes(ext)) await openHtml(bytes, ext, name, path, seq, /인터넷/.test(why) ? "인터넷에서 받은 문서라 안전한 간이 보기로 열었습니다. 배치가 원본과 다를 수 있습니다." : null);
        else await openBytes(bytes, name, path, seq);
      }
    }
    if (/miribogi-screen\.bmp$/i.test(path)) { fresh(seq); await startScreenSearch(seq); return; }
    if ($("toast").textContent === "문서를 여는 중…") $("toast").hidden = true;
    if (!PEEK) remember(path);
  } catch (e) {
    if (e instanceof Stale) return;
    $("toast").hidden = true;
    if (PEEK) showInfo(name, `미리 볼 수 없습니다: ${e?.message ?? e}`);
    else toast(`열지 못했습니다: ${e?.message ?? e}`);
  }
}

async function openFileObject(file) {
  if (!file || !(await confirmDiscard())) return;
  const seq = ++openSeq;
  const ext = extOf(file.name);
  try {
    if (MEDIA_EXT.includes(ext)) return openMedia(URL.createObjectURL(file), file.name, null);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (HTML_EXT.includes(ext)) await openHtml(bytes, ext, file.name, null, seq);
    else await openBytes(bytes, file.name, null, seq);
  } catch (e) { if (!(e instanceof Stale)) toast(`열지 못했습니다: ${e?.message ?? e}`); }
}

/** 열려 있던 문서를 치우고 새 문서의 공통 상태를 잡는다. */
function resetDoc(kind, name, path) {
  closeEditor(false); closeRegion();
  if ($("dlg").open) $("dlg").dispatchEvent(new Event("cancel"));
  S.doc?.destroy();
  pageIO?.disconnect(); thumbIO?.disconnect();
  pagesEl.replaceChildren(); side.replaceChildren();
  frame.removeAttribute("srcdoc");
  video.pause(); video.removeAttribute("src"); video.load();
  S.findToken++; S.docToken++;
  if (ocrRun) { ocrRun = null; $("btnOcr").classList.remove("busy"); if (/^글자 인식/.test($("toast").textContent)) $("toast").hidden = true; }
  if (screenSide !== null) { document.body.classList.toggle("noside", screenSide); screenSide = null; }
  Object.assign(S, { kind, doc: null, bytes: null, name, path, locked: false, pages: [], undo: [], redo: [], hits: [], hitIdx: -1, current: 0, zoom: 1 });
  document.body.dataset.kind = kind ?? "";
  document.body.classList.toggle("empty", !kind);
  $("info").hidden = true;
  $("docName").textContent = name; $("pageInfo").textContent = "";
  $("findCount").textContent = "";
  $("btnZoom").textContent = "100%";
  setDirty(false); updateButtons();
}

/** 화면을 찍은 그림이 열렸을 때: 창을 키우고 바로 서클 투 서치를 시작한다. */
let screenSide = null;   // 화면 검색 전의 축소판 숨김 상태(다음 문서를 열 때 되돌린다)
async function startScreenSearch(seq) {
  S.name = "화면에서 찾기"; S.path = null; $("docName").textContent = S.name; setDirty(false);
  screenSide = document.body.classList.contains("noside");
  document.body.classList.add("noside");
  try { await T.window.getCurrentWindow().maximize(); } catch {}
  await new Promise((r) => setTimeout(r, 120));
  const p = S.pages[0];
  if (seq !== openSeq || !p) return;
  setZoom(Math.min(fitZoom(), (viewer.clientHeight - 84 - 28) / (p.h * BASE)));
  await setTool("region");
  toast("찾고 싶은 곳에 동그라미를 그리세요", 5000);
}

function showInfo(name, msg) {
  resetDoc(null, name, null);
  $("infoName").textContent = name; $("infoMsg").textContent = msg;
  $("info").hidden = false;
}

function askPassword(wrong) {
  const input = el("input", { type: "password", autocomplete: "off" });
  return dialog({
    title: "암호가 걸린 PDF",
    body: [el("span", { textContent: wrong ? "암호가 맞지 않습니다. 다시 입력하세요." : "이 문서를 열려면 암호를 입력하세요." }), input],
    buttons: [{ label: "열기", accent: true, value: () => input.value }, { label: "취소", value: null }],
  });
}

async function openBytes(bytes, name, path = null, seq = ++openSeq) {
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
    catch { throw new Error(cancelled ? (PEEK ? "암호가 걸린 PDF입니다. 편집(Enter)으로 열어 암호를 입력하세요" : "암호 입력을 취소했습니다") : "PDF를 읽을 수 없습니다"); }
    // 첫 쪽만 읽고 바로 보여 준다. 나머지 쪽은 첫 쪽 크기로 자리를 잡아 두고 필요할 때 읽는다(ensurePage).
    const first = await doc.getPage(1), vp = first.getViewport({ scale: 1 });
    for (let i = 0; i < doc.numPages; i++) pages.push({ pdfPage: i ? null : first, vp: i ? null : vp, w: vp.width, h: vp.height });
  } else {
    let bitmap;
    try { bitmap = await createImageBitmap(new Blob([bytes])); }
    catch { throw new Error("지원하지 않는 파일입니다"); }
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
  const { html, note: baseNote, raw } = await toHtml(bytes, ext);
  fresh(seq);
  const note = noteOverride ?? baseNote;
  resetDoc("html", name, path);
  const wide = ext === "xlsx" || ext === "xls" ? " wide" : "";
  const body = raw ? sanitize(html) : `<div class="sheet${wide}">${sanitize(html)}</div>`;
  frame.srcdoc = `<!doctype html><html lang="ko"><meta charset="utf-8"><style>${FRAME_CSS}</style><body>${body}</body></html>`;
  frame.onload = () => {
    frame.contentWindow.addEventListener("keydown", onKey);
    frame.contentDocument.addEventListener("click", (e) => e.target.closest?.("a") && e.preventDefault());
    frame.contentDocument.addEventListener("contextmenu", (e) => e.preventDefault());
  };
  if (note && !PEEK) toast(note, noteMs); else $("toast").hidden = true;
}

function openMedia(src, name, path) {
  resetDoc("media", name, path);
  video.src = src;
  video.play().catch(() => {});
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
  $("pageInfo").textContent = S.kind === "pdf" ? `${cur + 1} / ${S.pages.length}쪽` : `${S.pages[0].bitmap.width} × ${S.pages[0].bitmap.height}`;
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
    const r = p.rect, dpr = window.devicePixelRatio || 1;
    ctx.fillStyle = "rgba(0,95,184,.10)"; ctx.fillRect(r.x * k, r.y * k, r.w * k, r.h * k);
    ctx.strokeStyle = "#005fb8"; ctx.lineWidth = 1.5 * dpr; ctx.setLineDash([6 * dpr, 4 * dpr]);
    ctx.strokeRect(r.x * k, r.y * k, r.w * k, r.h * k); ctx.setLineDash([]);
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
    drag = { tool, p, before: p.annots };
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
    eraseAt(p, e);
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
  } else if (d.tool === "eraser" && d.p.annots !== d.before) {
    const after = d.p.annots; d.p.annots = d.before;
    commit(d.p, after);
  } else if (d.tool === "region") {
    // 그린 모양을 감싸는 네모(조금 여유를 둔다)를 찾을 곳으로 삼는다.
    const pts = d.p.lasso; d.p.lasso = null;
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), m = 3 / scale();
    const x = clamp(Math.min(...xs) - m, 0, d.p.w), y = clamp(Math.min(...ys) - m, 0, d.p.h);
    const r = { x, y, w: clamp(Math.max(...xs) + m, 0, d.p.w) - x, h: clamp(Math.max(...ys) + m, 0, d.p.h) - y };
    if (r.w * scale() < 10 || r.h * scale() < 10) { drawOverlay(d.p); toast("찾을 곳을 동그라미로 둘러 그리세요"); }
    else { d.p.rect = r; readRegion(d.p); }
  }
}
pagesEl.addEventListener("pointerup", endDrag);
pagesEl.addEventListener("pointercancel", endDrag);

function eraseAt(p, e) {
  const hit = hitAnnot(p, toPage(p, e), 8 / scale());
  if (!hit) return;
  p.annots = p.annots.filter((a) => a !== hit);
  drawOverlay(p);
}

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
    title: "서명 그리기",
    body: [el("span", { textContent: "아래 칸에 서명하세요. 이 PC에만 저장되며 다음에도 다시 쓸 수 있습니다." }), pad, clear],
    buttons: [{ label: "사용", accent: true, value: true }, { label: "취소", value: null }],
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
  $("indicator").style.transform = `translateX(${btn.offsetLeft}px)`;
}
async function setTool(tool) {
  closeEditor(true);
  if (tool === "sign" && (S.tool === "sign" || !savedSignature())) {
    if (!(await drawSignature()) && !savedSignature()) return;
  }
  if (tool !== "region") closeRegion();
  S.tool = tool;
  document.body.dataset.tool = tool;
  for (const b of document.querySelectorAll("#tools [data-tool]")) b.classList.toggle("on", b.dataset.tool === tool);
  placeIndicator();
  const c = S.cfg[tool];
  $("colors").style.visibility = $("width").style.visibility = c ? "visible" : "hidden";
  if (c) {
    $("width").value = c.width;
    for (const sw of $("colors").children) sw.classList.toggle("on", sw.dataset.c === c.color);
  }
  if (tool === "sign") toast("서명을 넣을 곳을 누르세요");
}
for (const color of COLORS) {
  const b = el("button", { className: "sw", title: color, onclick: () => { const c = S.cfg[S.tool]; if (c) { c.color = color; setTool(S.tool); } } });
  b.dataset.c = color; b.style.background = color;
  $("colors").append(b);
}
$("width").oninput = (e) => { const c = S.cfg[S.tool]; if (c) c.width = +e.target.value; };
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
$("btnOcr").onclick = ocrAll;
$("btnEdit").onclick = editInMain;
$("btnKeys").onclick = keySettings;

function applyKeys() {
  for (const b of document.querySelectorAll("#tools [data-tool]")) {
    const t = b.dataset.tool;
    b.title = `${TOOL_LABEL[t]} (${S.keys[t].toUpperCase()})` + (t === "sign" ? ": 한 번 더 누르면 다시 그리기" : t === "region" ? ": 동그라미로 둘러 그린 곳의 글자를 읽고 검색" : "");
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

/** 단축키 설정: 항목을 고르고 키를 누르면(또는 자판 그림을 누르면) 그 키에 불이 들어오며 바로 저장된다. */
async function keySettings() {
  if (PEEK || $("dlg").open) return;
  const dlg = $("dlg");
  const hot = T ? await T.core.invoke("get_hotkeys").catch(() => null) : null;
  const items = Object.keys(S.keys).map((id) => ({ id, label: TOOL_LABEL[id].replace(/\(.*\)/, ""), global: false }));
  if (hot) items.push({ id: "quick", label: "빠른 미리보기", global: true }, { id: "circle", label: "화면 서클 투 서치", global: true });
  let sel = items[0], armed = 0;   // armed: 자판 그림에서 눌러 둔 조합 키
  const note = el("span", { className: "knote" });
  const list = el("div", { className: "kitems" });
  const board = el("div", { className: "kbd" });
  const keyEl = {};
  for (const r of KB_ROWS) board.append(el("div", { className: "krow" }, ...r.map(([code, label, w]) => (keyEl[code] = el("button", { className: "k", textContent: label, tabIndex: -1, style: `flex-grow:${w};flex-basis:${w * 34}px` })))));
  for (const [code, b] of Object.entries(keyEl)) b.dataset.code = code;
  const nameOf = (it) => (it.global ? hotkeyName(hot[it.id]) : S.keys[it.id].toUpperCase());
  /** 항목이 쓰는 키 코드들(조합 키 포함). */
  const codesOf = (it) => {
    if (!it.global) { const k = S.keys[it.id]; return [/\d/.test(k) ? "Digit" + k : "Key" + k.toUpperCase()]; }
    const m = hot[it.id] >> 16, out = [vkCode(hot[it.id] & 0xffff)];
    if (m & 1) out.push("ControlLeft", "ControlRight"); if (m & 2) out.push("AltLeft", "AltRight");
    if (m & 4) out.push("ShiftLeft", "ShiftRight"); if (m & 8) out.push("MetaLeft");
    return out;
  };
  const say = (t) => { note.textContent = t ?? `"${sel.label}"에 쓸 키를 누르세요.` + (sel.id === "circle" ? " Ctrl과 함께 누르세요." : sel.global ? " Ctrl과 함께 눌러도 됩니다." : ""); };
  const paint = () => {
    list.replaceChildren(...items.map((it) => el("button", { className: "kitem" + (it === sel ? " sel" : ""), tabIndex: -1, onclick: () => { sel = it; armed = 0; paint(); say(); } },
      el("span", { textContent: it.label }), el("kbd", { textContent: nameOf(it) }))));
    const mine = new Set(codesOf(sel));
    const used = new Map();
    for (const it of items) if (it !== sel && it.global === sel.global) used.set(codesOf(it)[0], it.label);
    for (const [code, b] of Object.entries(keyEl)) {
      const mod = codeMod(code);
      const ok = sel.global ? (mod ? mod !== 8 : codeVk(code)) && code !== "Escape" : /^(Key[A-Z]|Digit\d)$/.test(code);
      b.className = "k" + (mine.has(code) ? " on" : "") + (used.has(code) && !mine.has(code) ? " used" : "") + (ok ? "" : " off") + (mod && (armed & mod) ? " held" : "");
      b.title = mine.has(code) ? sel.label : used.get(code) ?? "";
    }
  };
  const flash = (code, cls) => { const b = keyEl[code]; if (!b) return; b.classList.remove("hit", "bad"); void b.offsetWidth; b.classList.add(cls); };
  /** 키 하나를 지금 고른 항목에 넣는다. */
  const assign = (code, mods) => {
    if (code === "Escape") return;
    if (!sel.global) {
      const m = /^(?:Key([A-Z])|Digit(\d))$/.exec(code);
      if (!m || mods) { flash(code, "bad"); return say("도구 단축키는 영문자나 숫자 한 글자만 쓸 수 있습니다."); }
      const k = (m[1] ?? m[2]).toLowerCase();
      const other = items.find((o) => !o.global && o !== sel && S.keys[o.id] === k);
      if (other) { flash(code, "bad"); return say(`${k.toUpperCase()}는 이미 "${other.label}"에 쓰고 있습니다. 다른 키를 누르세요.`); }
      S.keys[sel.id] = k; localStorage.setItem("keys", JSON.stringify(S.keys)); applyKeys();
    } else {
      const vk = codeVk(code);
      if (!vk) { flash(code, "bad"); return say("이 키는 쓸 수 없습니다."); }
      const key = vk | (mods << 16);
      if (mods & 8) { flash(code, "bad"); return say("Win 키는 쓸 수 없습니다."); }
      if (sel.id === "circle" && !(mods & 1)) { flash(code, "bad"); return say("화면 어디서나 쓰는 단축키라 Ctrl과 함께 눌러야 합니다. (예: Ctrl + Shift + Space)"); }
      if (sel.id === "quick" && mods && !(mods & 1)) { flash(code, "bad"); return say("조합해서 쓰려면 Ctrl을 포함해야 합니다. 키 하나만 써도 됩니다."); }
      const other = items.find((o) => o.global && o !== sel && hot[o.id] === key);
      if (other) { flash(code, "bad"); return say(`이미 "${other.label}"에 쓰고 있습니다. 다른 키를 누르세요.`); }
      hot[sel.id] = key; T.core.invoke("set_hotkey", { which: sel.id, key });
    }
    armed = 0; paint(); flash(code, "hit"); say(`"${sel.label}" → ${nameOf(sel)} 저장했습니다.`);
  };
  board.onclick = (e) => {
    const code = e.target.closest(".k")?.dataset.code; if (!code) return;
    const mod = codeMod(code);
    if (mod) { if (!sel.global) { flash(code, "bad"); return say("도구 단축키는 영문자나 숫자 한 글자만 쓸 수 있습니다."); } armed ^= mod; paint(); return say("조합 키를 골랐습니다. 이어서 함께 쓸 키를 누르세요."); }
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
  window.addEventListener("keydown", down, true); window.addEventListener("keyup", up, true);
  dlg.classList.add("wide");
  T?.core.invoke("hotkeys_pause", { on: true });
  paint(); say();
  await dialog({ title: "단축키 설정", body: [list, board, note], buttons: [{ label: "닫기", accent: true, value: true }] });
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

function editInMain() { if (T && S.path) T.core.invoke("open_in_main", { path: S.path }); }

function onKey(e) {
  if (e.key === "F5" || (e.key === "BrowserRefresh")) return e.preventDefault();   // 새로 고침하면 표시가 사라진다
  if ($("dlg").open) return;
  const ae = document.activeElement;
  const typing = /^(INPUT|TEXTAREA)$/.test(ae?.tagName) && ae.type !== "range" && !ae.readOnly;
  const k = plainKey(e);
  if (e.ctrlKey || e.metaKey) {
    const has = S.kind && S.kind !== "media", paged = S.pages.length > 0;
    const map = {
      ",": [!PEEK, keySettings], o: [!PEEK, pickAndOpen], s: [paged && !PEEK, save], f: [has, () => toggleFind(true)], p: [has, printDoc], r: [paged, ocrAll],
      b: [paged, () => $("btnSide").click()],
      z: [paged && !typing, () => (e.shiftKey ? redo() : undo())], y: [paged && !typing, redo],
      "=": [has, () => setZoom(S.zoom * 1.2)], "+": [has, () => setZoom(S.zoom * 1.2)], "-": [has, () => setZoom(S.zoom / 1.2)],
      0: [has, () => setZoom(fitZoom())], 1: [has, () => setZoom(1)],
    };
    if (map[k]) { if (k !== "z" && k !== "y" || !typing) e.preventDefault(); if (map[k][0]) map[k][1](); }
    return;
  }
  if (k === "escape" && !$("region").hidden) return closeRegion();
  if (k === "escape" && !$("find").hidden) return toggleFind(false);
  if (typing || e.altKey) return;
  if (PEEK) {
    if (k === " " || k === "escape") { e.preventDefault(); T?.core.invoke("peek_hide"); }
    else if (k === "enter") { e.preventDefault(); editInMain(); }
    return;
  }
  if (!S.pages.length) return;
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
async function ocrAll() {
  if (!S.pages.length) return;
  if (ocrRun && ocrRun.token === S.docToken) {
    if (performance.now() - ocrRun.at < 600) return;   // 두 번 누르기(더블 클릭)로 바로 멈추지 않게
    ocrRun.stop = true; return toast("글자 인식을 멈춥니다…");
  }
  const run = (ocrRun = { token: S.docToken, stop: false, at: performance.now() });
  $("btnOcr").classList.add("busy");
  const token = S.docToken;
  try {
    // 원래 글자가 들어 있는 쪽은 건너뛴다. 이미 인식한 쪽은 다시 누르면 새로 읽는다.
    const targets = [];
    for (const p of S.pages) if (p.ocr || !(await pageText(p)).length) targets.push(p);
    if (token !== S.docToken) return;
    if (!targets.length) return toast("이 문서는 모든 쪽에 글자가 들어 있어 인식할 필요가 없습니다. 바로 찾거나 복사할 수 있습니다.", 4500);
    const { recognize } = await import("./ocr.js");
    let found = 0, engine = "";
    for (const [n, p] of targets.entries()) {
      toast(`글자 인식 중… ${n + 1} / ${targets.length}쪽 (단추를 다시 누르면 멈춥니다)`, 0);
      const { cv, k } = await renderFull(p, 3, { white: true });
      const r = await recognize(cv);
      if (token !== S.docToken) return;
      if (run.stop) { toast(`글자 인식을 멈췄습니다 (${n} / ${targets.length}쪽 완료)`); return; }
      engine = r.engine;
      p.text = r.words.map((w) => ({ t: w.text, s: w.text.toLowerCase(), x: w.x / k, y: w.y / k, w: w.w / k, h: w.h / k }));
      p.ocr = true; p.index = null; found += r.words.length;
      p.tl?.remove(); p.tl = null;
      if (p.visible) buildTextLayer(p);
    }
    toast(found ? `글자 인식 완료: 낱말 ${found}개${engine === "tesseract" ? " (내장 인식기 사용)" : ""}. 이제 찾기와 글자 선택이 됩니다.` : "글자를 찾지 못했습니다.", 4500);
    if (!$("find").hidden) runFind();
  } catch (e) {
    if (token === S.docToken) toast(`글자 인식에 실패했습니다: ${e?.message ?? e}`);
  } finally { if (ocrRun === run) { ocrRun = null; $("btnOcr").classList.remove("busy"); } }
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
function closeRegion() {
  $("region").hidden = true;
  if (regionPage) { regionPage.rect = null; drawOverlay(regionPage); regionPage = null; }
}
async function readRegion(p) {
  regionPage = p;
  const r = p.rect, box = $("region"), ta = $("regionText");
  const pr = p.el.getBoundingClientRect(), br = $("body").getBoundingClientRect();
  box.hidden = false;
  box.style.left = clamp(pr.left - br.left + r.x * scale(), 10, br.width - 372) + "px";
  const below = pr.top - br.top + (r.y + r.h) * scale() + 10;
  box.style.top = (below + 200 < br.height ? below : clamp(pr.top - br.top + r.y * scale() - 210, 76, br.height - 210)) + "px";
  ta.value = "읽는 중…";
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
  } catch (e) { text = ""; toast(`읽지 못했습니다: ${e?.message ?? e}`); }
  if (token !== S.docToken || regionPage !== p) return;
  ta.value = text.replace(/[ \t]+/g, " ").trim();
  ta.placeholder = "글자를 찾지 못했습니다";
  ta.focus(); ta.select();
}
const regionValue = () => { const ta = $("regionText"); return (ta.selectionEnd > ta.selectionStart ? ta.value.slice(ta.selectionStart, ta.selectionEnd) : ta.value).trim(); };
$("regionCopy").onclick = async () => {
  try { await navigator.clipboard.writeText(regionValue()); toast("복사했습니다"); }
  catch { $("regionText").select(); document.execCommand("copy"); toast("복사했습니다"); }
};
$("regionWeb").onclick = () => regionValue() && openExternal("https://www.google.com/search?q=" + encodeURIComponent(regionValue()));
$("regionTr").onclick = () => regionValue() && openExternal("https://translate.google.com/?sl=auto&tl=ko&op=translate&text=" + encodeURIComponent(regionValue()));
$("regionLens").onclick = async () => {
  if (!regionPage?.rect) return;
  try {
    const cv = await cropRegion();
    const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    openExternal("https://lens.google.com/");
    toast("고른 곳을 그림으로 복사했습니다. 열린 Google 렌즈 화면에서 Ctrl+V로 붙여 넣으세요.", 8000);
  } catch (e) { toast(`그림을 복사하지 못했습니다: ${e?.message ?? e}`); }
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
  if (blank) toast(`글자가 없는 쪽이 ${blank}쪽 있습니다. 글자 인식(Ctrl+R)을 하면 그 쪽도 찾을 수 있습니다.`, 5000);
  if (!hits.length) { $("findCount").textContent = "없음"; return; }
  const first = hits.findIndex((h) => h.p.i >= S.current);
  gotoHit(first < 0 ? 0 : first);
  for (const p of S.pages) if (p.hits.length) drawOverlay(p);
}
function gotoHit(i) {
  if (S.kind === "html") {
    const q = $("findInput").value.trim();
    if (q && !frame.contentWindow.find(q, false, i < 0, true)) $("findCount").textContent = "없음"; else $("findCount").textContent = "";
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
const canvasBytes = (cv, type = "image/png", q) => new Promise((res, rej) => cv.toBlob(async (b) => (b ? res(new Uint8Array(await b.arrayBuffer())) : rej(new Error("그림을 만들지 못했습니다"))), type, q));

/** 표시를 원본에 입힌 결과 파일을 만든다. PDF는 원래 쪽 위에 표시만 덧그린다(글자는 그대로 남는다). */
async function buildOutput() {
  if (S.kind === "image") {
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
      toast(`그림으로 저장하는 중… ${n + 1} / ${S.pages.length}`, 0);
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
    const name = `${S.name.replace(/\.[^.]+$/, "")} (표시).${out.ext}`;
    const done = out.raster ? " (암호 PDF라 쪽을 그림으로 저장해 글자 검색은 되지 않습니다)" : "";
    if (T) {
      const dir = S.path ? S.path.replace(/[^\\/]+$/, "") : "";
      const path = await T.dialog.save({ defaultPath: dir + name, filters: [{ name: out.ext.toUpperCase(), extensions: [out.ext] }] });
      if (!path) { $("toast").hidden = true; return; }
      await T.core.invoke("write_file", out.bytes, { headers: { "x-path": encodeURIComponent(path) } });
      toast(`저장했습니다: ${baseName(path)}${done}`, done ? 6000 : 3200);
    } else {
      const a = el("a", { href: URL.createObjectURL(new Blob([out.bytes])), download: name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      toast(`저장했습니다${done}`);
    }
    setDirty(false);
  } catch (e) {
    toast(`저장하지 못했습니다: ${e?.message ?? e}`);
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
    toast(`인쇄하지 못했습니다: ${e?.message ?? e}`);
  }
}
window.__preparePrint = printDoc;

// ───────────────────────── 최근 파일·끌어다 놓기·시작 ─────────────────────────
function recentList() { try { return JSON.parse(localStorage.getItem("recent") ?? "[]"); } catch { return []; } }
function remember(path) {
  localStorage.setItem("recent", JSON.stringify([path, ...recentList().filter((p) => p !== path)].slice(0, 6)));
  showRecent();
}
function showRecent() {
  const list = T && !PEEK ? recentList() : [];
  $("recent").hidden = !list.length;
  $("recentList").replaceChildren(...list.map((path) => el("li", {}, el("button", { onclick: () => openPath(path) },
    el("span", { textContent: baseName(path) }), el("small", { textContent: path })))));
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
