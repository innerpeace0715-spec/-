// 미리보기: PDF·이미지를 열고, 보고, 표시하는 뷰어.
import * as pdfjs from "./vendor/pdf.min.js";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdf.worker.min.js", import.meta.url).href;
const VENDOR = new URL("./vendor/", import.meta.url).href;

const T = window.__TAURI__ ?? null;          // 브라우저에서 열면 null (시험용 대체 경로 사용)
const BASE = 96 / 72;                        // 100%에서 PDF 1pt가 차지하는 CSS 픽셀
const MAX_PIXELS = 16e6;                     // 쪽 하나에 쓰는 캔버스 픽셀 상한
const FONT = '"Segoe UI", "Malgun Gothic", "맑은 고딕", sans-serif';
const LINE = 1.3;
const HL_ALPHA = 0.4;
const COLORS = ["#1b1b1b", "#e5484d", "#f76b15", "#ffd60a", "#30a46c", "#0090ff", "#8e4ec6"];
const IMAGE_EXT = ["png", "jpg", "jpeg", "webp", "gif", "bmp"];

const $ = (id) => document.getElementById(id);
const viewer = $("viewer"), pagesEl = $("pages"), side = $("side");

const S = {
  kind: null, doc: null, bytes: null, name: "", path: null,
  pages: [], zoom: 1, tool: "hand", current: 0,
  undo: [], redo: [], dirty: false,
  cfg: { pen: { color: "#e5484d", width: 3 }, hl: { color: "#ffd60a", width: 14 }, text: { color: "#1b1b1b", width: 6 } },
  hits: [], hitIdx: -1, findToken: 0,
};
window.__app = S; // 시험 스크립트용

// ───────────────────────── 공통 도우미 ─────────────────────────
let toastTimer;
function toast(msg) {
  const el = $("toast");
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3200);
}
const scale = () => S.zoom * BASE;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const extOf = (name) => (name.match(/\.([^.\\/]+)$/)?.[1] ?? "").toLowerCase();
const baseName = (p) => p.replace(/^.*[\\/]/, "");

async function confirmDiscard() {
  if (!S.dirty) return true;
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

// ───────────────────────── 열기 ─────────────────────────
async function pickAndOpen() {
  if (!T) return $("filePick").click();
  const path = await T.dialog.open({
    multiple: false,
    filters: [{ name: "문서와 이미지", extensions: ["pdf", ...IMAGE_EXT] }],
  });
  if (path) await openPath(path);
}

async function openPath(path) {
  if (!(await confirmDiscard())) return;
  try {
    const buf = await T.core.invoke("read_file", { path });
    await openBytes(new Uint8Array(buf), baseName(path), path);
    remember(path);
  } catch (e) {
    toast(`열지 못했습니다: ${e?.message ?? e}`);
  }
}

async function openBytes(bytes, name, path = null) {
  const isPdf = new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-");
  let doc = null, pages = [];
  if (isPdf) {
    try {
      doc = await pdfjs.getDocument({
        data: bytes.slice(), cMapUrl: VENDOR + "cmaps/", cMapPacked: true,
        standardFontDataUrl: VENDOR + "standard_fonts/",
      }).promise;
    } catch (e) {
      if (e?.name === "PasswordException") throw new Error("암호가 걸린 PDF는 아직 열 수 없습니다");
      throw new Error("PDF를 읽을 수 없습니다");
    }
    for (let i = 1; i <= doc.numPages; i++) {
      const pdfPage = await doc.getPage(i);
      const vp = pdfPage.getViewport({ scale: 1 });
      pages.push({ pdfPage, vp, w: vp.width, h: vp.height });
    }
  } else {
    let bitmap;
    try { bitmap = await createImageBitmap(new Blob([bytes])); }
    catch { throw new Error("지원하지 않는 파일입니다"); }
    pages.push({ bitmap, w: bitmap.width / BASE, h: bitmap.height / BASE });
  }

  closeEditor(false);
  S.doc?.destroy();
  Object.assign(S, { kind: isPdf ? "pdf" : "image", doc, bytes, name, path, undo: [], redo: [], hits: [], hitIdx: -1, current: 0 });
  S.findToken++;
  S.pages = pages.map((p, i) => ({ ...p, i, annots: [], hits: [], live: null, editing: null, k: 0, task: null, visible: false }));
  buildDom();
  document.body.classList.remove("empty");
  $("docName").textContent = name;
  S.zoom = clamp(Math.min(fitZoom(), 1.25), 0.1, 5);
  applyLayout();
  viewer.scrollTo(0, 0);
  setDirty(false);
  updateButtons(); updateCurrent(); placeIndicator();
  if (!$("find").hidden) runFind();
}

// ───────────────────────── 화면 구성과 그리기 ─────────────────────────
let pageIO, thumbIO;
function buildDom() {
  pageIO?.disconnect(); thumbIO?.disconnect();
  pagesEl.replaceChildren(); side.replaceChildren();
  pageIO = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const p = S.pages[en.target.dataset.i];
      if (!p) continue;
      p.visible = en.isIntersecting;
      if (p.visible) { renderPage(p); drawOverlay(p); } else freePage(p);
    }
  }, { root: viewer, rootMargin: "800px 0px" });
  thumbIO = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) {
      thumbIO.unobserve(en.target);
      renderThumb(S.pages[en.target.dataset.i]);
    }
  }, { root: side, rootMargin: "300px 0px" });

  for (const p of S.pages) {
    p.el = document.createElement("div");
    p.el.className = "page"; p.el.dataset.i = p.i;
    p.cv = document.createElement("canvas"); p.cv.width = p.cv.height = 0;
    p.ov = document.createElement("canvas"); p.ov.className = "ov"; p.ov.width = p.ov.height = 0;
    p.el.append(p.cv, p.ov);
    pagesEl.append(p.el);
    pageIO.observe(p.el);

    p.thumb = document.createElement("button");
    p.thumb.className = "thumb"; p.thumb.dataset.i = p.i;
    const tc = document.createElement("canvas");
    const tw = 132, th = Math.round((132 * p.h) / p.w);
    tc.style.width = tw + "px"; tc.style.height = th + "px";
    const num = document.createElement("span"); num.textContent = p.i + 1;
    p.thumb.append(tc, num);
    p.thumb.onclick = () => scrollToPage(p.i);
    side.append(p.thumb);
    thumbIO.observe(p.thumb);
  }
}

function pixelRatio(p) {
  const k = scale() * (window.devicePixelRatio || 1);
  return Math.min(k, Math.sqrt(MAX_PIXELS / (p.w * p.h)));
}

async function paintPage(p, ctx, k) {
  if (p.bitmap) { ctx.drawImage(p.bitmap, 0, 0, ctx.canvas.width, ctx.canvas.height); return null; }
  return p.pdfPage.render({ canvasContext: ctx, viewport: p.pdfPage.getViewport({ scale: k }) });
}

async function renderPage(p) {
  const k = pixelRatio(p);
  if (p.k === k) return;
  p.k = k;
  p.task?.cancel();
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(p.w * k)); cv.height = Math.max(1, Math.round(p.h * k));
  try {
    const task = await paintPage(p, cv.getContext("2d"), k);
    if (task) { p.task = task; await task.promise; }
  } catch { return; }             // 취소됨
  if (p.k !== k || !p.visible) return;
  p.task = null;
  p.cv.replaceWith(cv); p.cv = cv;
}

function freePage(p) {
  p.task?.cancel(); p.task = null; p.k = 0;
  p.cv.width = p.cv.height = 0; p.ov.width = p.ov.height = 0;
}

async function renderThumb(p) {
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
  }
  $("btnZoom").textContent = Math.round(S.zoom * 100) + "%";
  clearTimeout(applyLayout.t);
  applyLayout.t = setTimeout(() => {
    for (const p of S.pages) if (p.visible) { renderPage(p); drawOverlay(p); }
  }, 140);
}

function fitZoom() {
  const maxW = Math.max(...S.pages.map((p) => p.w));
  return (viewer.clientWidth - 48 - 16) / (maxW * BASE);
}

function setZoom(z, anchor) {
  z = clamp(z, 0.1, 8);
  if (!S.pages.length || Math.abs(z - S.zoom) < 1e-4) return;
  closeEditor(true);
  const vr = viewer.getBoundingClientRect();
  const cx = anchor?.x ?? vr.left + viewer.clientWidth / 2;
  const cy = anchor?.y ?? vr.top + viewer.clientHeight / 2;
  const el = document.elementFromPoint(cx, cy)?.closest?.(".page") ?? S.pages[S.current].el;
  const r1 = el.getBoundingClientRect();
  const fx = (cx - r1.left) / r1.width, fy = (cy - r1.top) / r1.height;
  S.zoom = z;
  applyLayout();
  const r2 = el.getBoundingClientRect();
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
      continue;
    }
    ctx.globalAlpha = a.type === "hl" ? HL_ALPHA : 1;
    ctx.strokeStyle = ctx.fillStyle = a.color;
    ctx.lineWidth = a.width * k;
    const pts = a.pts;
    ctx.beginPath();
    if (pts.length === 1) {
      ctx.arc(pts[0][0] * k, pts[0][1] * k, (a.width * k) / 2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.moveTo(pts[0][0] * k, pts[0][1] * k);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[i][0] * k, pts[i][1] * k, mx * k, my * k);
      }
      const l = pts[pts.length - 1];
      ctx.lineTo(l[0] * k, l[1] * k); ctx.stroke();
    }
    ctx.globalAlpha = 1;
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
    ctx.fillStyle = hit === S.hits[S.hitIdx] ? "rgba(255,140,0,.5)" : "rgba(255,214,10,.4)";
    ctx.fillRect(hit.x * k, hit.y * k, hit.w * k, hit.h * k);
  }
  drawAnnots(ctx, p.live ? [...p.annots, p.live] : p.annots, k, p.editing);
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
    if (a.type === "text") {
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
  if (tool === "hand") {
    if (e.pointerType === "touch") return;
    drag = { tool, x: e.clientX, y: e.clientY, sl: viewer.scrollLeft, st: viewer.scrollTop };
    document.body.classList.add("panning");
  } else if (tool === "pen" || tool === "hl") {
    closeEditor(true);
    const c = S.cfg[tool];
    p.live = { type: tool, color: c.color, width: c.width / BASE, pts: [toPage(p, e)] };
    drag = { tool, p };
    drawOverlay(p);
  } else if (tool === "eraser") {
    closeEditor(true);
    drag = { tool, p, before: p.annots };
    eraseAt(p, e);
  } else if (tool === "text") {
    e.preventDefault();
    if (editor) { closeEditor(true); return; }
    const pos = toPage(p, e);
    const hit = hitAnnot(p, pos, 2);
    openEditor(p, hit?.type === "text" ? hit : null, pos);
    return;
  }
  e.target.setPointerCapture(e.pointerId);
  e.preventDefault();
});

pagesEl.addEventListener("pointermove", (e) => {
  if (!drag) return;
  if (drag.tool === "hand") {
    viewer.scrollLeft = drag.sl - (e.clientX - drag.x);
    viewer.scrollTop = drag.st - (e.clientY - drag.y);
  } else if (drag.tool === "eraser") {
    eraseAt(drag.p, e);
  } else {
    const p = drag.p, pts = p.live.pts;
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
  document.body.classList.remove("panning");
  if (d.tool === "pen" || d.tool === "hl") {
    const a = d.p.live; d.p.live = null;
    commit(d.p, [...d.p.annots, a]);
  } else if (d.tool === "eraser" && d.p.annots !== d.before) {
    const after = d.p.annots; d.p.annots = d.before;
    commit(d.p, after);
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
  const ta = document.createElement("textarea");
  ta.spellcheck = false; ta.rows = 1;
  ta.value = annot?.text ?? "";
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

// ───────────────────────── 도구 막대 ─────────────────────────
function placeIndicator() {
  const btn = document.querySelector(`#tools [data-tool="${S.tool}"]`);
  $("indicator").style.transform = `translateX(${btn.offsetLeft + (btn.offsetWidth - 16) / 2}px)`;
}
function setTool(tool) {
  closeEditor(true);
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
}
for (const color of COLORS) {
  const b = document.createElement("button");
  b.className = "sw"; b.dataset.c = color; b.style.background = color; b.title = color;
  b.onclick = () => { const c = S.cfg[S.tool]; if (c) { c.color = color; setTool(S.tool); } };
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

viewer.addEventListener("wheel", (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  setZoom(S.zoom * Math.exp(-clamp(e.deltaY, -200, 200) * 0.0015), { x: e.clientX, y: e.clientY });
}, { passive: false });
let scrollRaf = 0;
viewer.addEventListener("scroll", () => { scrollRaf ||= requestAnimationFrame(() => { scrollRaf = 0; updateCurrent(); }); });
window.addEventListener("resize", placeIndicator);

window.addEventListener("keydown", (e) => {
  const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) && document.activeElement.type !== "range";
  const k = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    const map = {
      o: pickAndOpen, s: save, f: () => toggleFind(true), b: () => $("btnSide").click(),
      z: () => (e.shiftKey ? redo() : undo()), y: redo,
      "=": () => setZoom(S.zoom * 1.2), "+": () => setZoom(S.zoom * 1.2), "-": () => setZoom(S.zoom / 1.2),
      0: () => setZoom(fitZoom()), 1: () => setZoom(1),
    };
    if ((k === "z" || k === "y") && typing) return;
    if (map[k]) { e.preventDefault(); if (S.pages.length || k === "o") map[k](); }
    return;
  }
  if (k === "escape" && !$("find").hidden) return toggleFind(false);
  if (typing || e.altKey || !S.pages.length) return;
  const tools = { v: "hand", p: "pen", h: "hl", e: "eraser", t: "text" };
  if (tools[k]) { e.preventDefault(); setTool(tools[k]); }
});

// ───────────────────────── 찾기 ─────────────────────────
function toggleFind(on) {
  if (!S.pages.length) return;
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
async function pageText(p) {
  if (p.text) return p.text;
  const tc = await p.pdfPage.getTextContent();
  return (p.text = tc.items.filter((it) => it.str).map((it) => ({
    s: it.str.toLowerCase(), x: it.transform[4], y: it.transform[5], w: it.width,
    h: it.height || Math.hypot(it.transform[2], it.transform[3]),
  })));
}
async function runFind() {
  clearHits();
  const q = $("findInput").value.trim().toLowerCase();
  if (!q) return;
  if (S.kind !== "pdf") { $("findCount").textContent = "글자 없음"; return; }
  const token = S.findToken;
  const hits = [];
  for (const p of S.pages) {
    const items = await pageText(p);
    if (token !== S.findToken) return;
    for (const it of items) {
      for (let at = it.s.indexOf(q); at >= 0; at = it.s.indexOf(q, at + q.length)) {
        const x0 = it.x + (it.w * at) / it.s.length, x1 = it.x + (it.w * (at + q.length)) / it.s.length;
        const [ax, ay, bx, by] = p.vp.convertToViewportRectangle([x0, it.y - it.h * 0.22, x1, it.y + it.h * 0.88]);
        const hit = { p, x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) };
        p.hits.push(hit); hits.push(hit);
      }
    }
  }
  S.hits = hits;
  if (!hits.length) { $("findCount").textContent = "없음"; return; }
  const first = hits.findIndex((h) => h.p.i >= S.current);
  gotoHit(first < 0 ? 0 : first);
  for (const p of S.pages) if (p.hits.length) drawOverlay(p);
}
function gotoHit(i) {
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
  h.p.visible = h.p.visible; drawOverlay(h.p);
}
let findTimer;
$("findInput").addEventListener("input", () => { clearTimeout(findTimer); findTimer = setTimeout(runFind, 180); });
$("findInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); gotoHit(S.hitIdx + (e.shiftKey ? -1 : 1)); }
});
$("findNext").onclick = () => gotoHit(S.hitIdx + 1);
$("findPrev").onclick = () => gotoHit(S.hitIdx - 1);
$("findClose").onclick = () => toggleFind(false);

// ───────────────────────── 저장 ─────────────────────────
const canvasPng = (cv) => new Promise((res, rej) => cv.toBlob(async (b) => (b ? res(new Uint8Array(await b.arrayBuffer())) : rej(new Error("그림을 만들지 못했습니다"))), "image/png"));

/** 표시를 원본에 입힌 결과 파일을 만든다. PDF는 원래 쪽 위에 표시만 덧그린다(글자는 그대로 남는다). */
async function buildOutput() {
  if (S.kind === "image") {
    const p = S.pages[0], cv = document.createElement("canvas");
    cv.width = p.bitmap.width; cv.height = p.bitmap.height;
    const ctx = cv.getContext("2d");
    ctx.drawImage(p.bitmap, 0, 0);
    drawAnnots(ctx, p.annots, BASE);
    return { bytes: await canvasPng(cv), ext: "png" };
  }
  const { PDFDocument, degrees } = window.PDFLib;
  let out;
  try { out = await PDFDocument.load(S.bytes); }
  catch { throw new Error("이 PDF는 보호되어 있거나 손상되어 표시를 넣어 저장할 수 없습니다"); }
  const outPages = out.getPages();
  for (const p of S.pages) {
    if (!p.annots.length) continue;
    const k = Math.min(3, Math.sqrt(MAX_PIXELS / (p.w * p.h)));
    const cv = document.createElement("canvas");
    cv.width = Math.round(p.w * k); cv.height = Math.round(p.h * k);
    drawAnnots(cv.getContext("2d"), p.annots, k);
    const img = await out.embedPng(await canvasPng(cv));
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
  if (!S.pages.length) return;
  closeEditor(true);
  try {
    const out = await buildOutput();
    const name = `${S.name.replace(/\.[^.]+$/, "")} (표시).${out.ext}`;
    if (T) {
      const dir = S.path ? S.path.replace(/[^\\/]+$/, "") : "";
      const path = await T.dialog.save({ defaultPath: dir + name, filters: [{ name: out.ext.toUpperCase(), extensions: [out.ext] }] });
      if (!path) return;
      await T.core.invoke("write_file", out.bytes, { headers: { "x-path": encodeURIComponent(path) } });
      toast(`저장했습니다: ${baseName(path)}`);
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([out.bytes])); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
    setDirty(false);
  } catch (e) {
    toast(`저장하지 못했습니다: ${e?.message ?? e}`);
  }
}
window.__buildOutput = buildOutput; // 시험 스크립트용

// ───────────────────────── 최근 파일·끌어다 놓기·시작 ─────────────────────────
function recentList() { try { return JSON.parse(localStorage.getItem("recent") ?? "[]"); } catch { return []; } }
function remember(path) {
  localStorage.setItem("recent", JSON.stringify([path, ...recentList().filter((p) => p !== path)].slice(0, 6)));
  showRecent();
}
function showRecent() {
  const list = T ? recentList() : [];
  $("recent").hidden = !list.length;
  $("recentList").replaceChildren(...list.map((path) => {
    const li = document.createElement("li"), b = document.createElement("button");
    const name = document.createElement("span"), sub = document.createElement("small");
    name.textContent = baseName(path); sub.textContent = path;
    b.append(name, sub); b.onclick = () => openPath(path);
    li.append(b); return li;
  }));
}

async function openFileObject(file) {
  if (!file || !(await confirmDiscard())) return;
  try { await openBytes(new Uint8Array(await file.arrayBuffer()), file.name); }
  catch (e) { toast(`열지 못했습니다: ${e?.message ?? e}`); }
}
$("filePick").onchange = (e) => { openFileObject(e.target.files[0]); e.target.value = ""; };

if (T) {
  T.webview.getCurrentWebview().onDragDropEvent((ev) => {
    const t = ev.payload.type;
    document.body.classList.toggle("dragging", t === "enter" || t === "over");
    if (t === "drop" && ev.payload.paths?.[0]) openPath(ev.payload.paths[0]);
  });
  T.window.getCurrentWindow().onCloseRequested(async (ev) => {
    closeEditor(true);
    if (!(await confirmDiscard())) ev.preventDefault();
  });
  T.core.invoke("initial_file").then((path) => path && openPath(path));
} else {
  window.addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("dragging"); });
  window.addEventListener("dragleave", () => document.body.classList.remove("dragging"));
  window.addEventListener("drop", (e) => { e.preventDefault(); document.body.classList.remove("dragging"); openFileObject(e.dataTransfer.files[0]); });
}
window.addEventListener("contextmenu", (e) => { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });

showRecent();
setTool("hand");
