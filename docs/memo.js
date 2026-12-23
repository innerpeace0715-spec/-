// 메모장: 문서 옆에 붙는 칸. 복사한 글·표·그림을 붙여 넣어 모아 둔다. 이 기기 안에만 저절로 저장된다.
const $ = (id) => document.getElementById(id);
const el = (t, p = {}, ...kids) => { const n = Object.assign(document.createElement(t), p); n.append(...kids); return n; };
const STORE = "memos", DRAFT = "memoDraft";

// ───────── 저장소 ─────────
let dbp = null;
function db() {
  return (dbp ??= new Promise((res, rej) => {
    const q = indexedDB.open("miribogi-memo", 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORE, { keyPath: "id" });
    q.onsuccess = () => res(q.result); q.onerror = () => { dbp = null; rej(q.error); };
  }));
}
async function tx(mode, f) {
  const d = await db();
  return new Promise((res, rej) => { const t = d.transaction(STORE, mode), r = f(t.objectStore(STORE)); t.oncomplete = () => res(r?.result); t.onerror = t.onabort = () => rej(t.error ?? new Error("저장 공간이 부족합니다")); });
}

// ───────── 붙여 넣은 내용 다듬기 ─────────
const INLINE = { B: "b", STRONG: "b", I: "i", EM: "i", U: "u", SUP: "sup", SUB: "sub" };
const TABLE = new Set(["TABLE", "THEAD", "TBODY", "TFOOT", "TR", "TD", "TH"]);
const BLOCK = new Set(["P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "PRE", "SECTION", "ARTICLE", "HEADER", "FOOTER", "MAIN", "FIGURE", "FIGCAPTION", "DL", "DT", "DD", "ADDRESS", "UL", "OL", "LI", "TABLE", "HR", "CAPTION", "ASIDE", "NAV"]);
const SKIP = new Set(["SCRIPT", "STYLE", "HEAD", "META", "LINK", "TITLE", "TEMPLATE", "NOSCRIPT", "IFRAME", "OBJECT", "EMBED", "SVG", "MATH", "INPUT", "BUTTON", "SELECT", "TEXTAREA", "COLGROUP", "COL"]);
const PICTURE = /^data:image\/(png|jpe?g|gif|webp|bmp);/i;
/** 글·굵기·목록·표·그림만 남긴다(색·글꼴·바깥 주소·스크립트는 버린다). own: 메모장에 저장해 둔 것(빈칸을 그대로 둔다) */
export function clean(html, own = false) {
  const out = document.createDocumentFragment();
  const isBlock = (n) => n.nodeType === 1 && BLOCK.has(n.tagName);
  const walk = (from, to, pre, depth) => {
    if (depth > 150) { to.append(from.textContent); return; }
    for (const n of from.childNodes) {
      if (n.nodeType === 3) {
        let t = n.data.replace(/\r\n?/g, "\n").replace(/[\0-\x08\x0b\x0c\x0e-\x1f]/g, "");
        if (!pre) { t = t.replace(/[ \t\n]+/g, " "); if (t === " " && (!to.lastChild || isBlock(to.lastChild) || to.lastChild.nodeName === "BR" || !n.nextSibling || isBlock(n.nextSibling))) continue; }
        if (t) to.append(t);
        continue;
      }
      const tag = n.nodeType === 1 ? n.tagName.toUpperCase() : "";
      if (!tag || SKIP.has(tag)) continue;
      const st = n.getAttribute("style") ?? "";
      if (/display\s*:\s*none|mso-hide\s*:\s*all/i.test(st)) continue;
      const p = pre || tag === "PRE" || /white-space\s*:\s*(pre|break-spaces)/i.test(st);
      let q = null;
      if (tag === "BR") { to.append(el("br")); continue; }
      if (tag === "HR") { to.append(el("hr")); continue; }
      if (tag === "IMG") { const src = n.getAttribute("src") ?? ""; if (PICTURE.test(src)) to.append(el("img", { src, alt: "" })); else if (/^file:|^cid:/i.test(src)) to.append("[그림]"); continue; }
      if (TABLE.has(tag)) {
        q = el(tag.toLowerCase());
        for (const a of ["colspan", "rowspan"]) { const v = parseInt(n.getAttribute(a)); if (v > 1 && v < 1000) q.setAttribute(a, v); }
      } else if (tag === "UL" || tag === "OL" || tag === "LI") q = el(tag.toLowerCase());
      else if (INLINE[tag] && !/font-weight\s*:\s*(normal|400)/i.test(st)) q = el(INLINE[tag]);
      else if (/font-weight\s*:\s*(bold|[6-9]00)/i.test(st) && !BLOCK.has(tag)) q = el("b");
      else if (/^H[1-6]$/.test(tag)) { q = el("div"); const b = el("b"); walk(n, b, p, depth + 1); if (b.childNodes.length) { q.append(b); to.append(q); } continue; }
      else if (BLOCK.has(tag)) {
        if ([...n.children].some(isBlock)) { walk(n, to, p, depth + 1); continue; }   // 겹친 상자는 한 겹으로 편다
        q = el("div"); if (own && n.classList.contains("src")) q.className = "src";
      } else { walk(n, to, p, depth + 1); continue; }
      walk(n, q, p, depth + 1);
      if (q.childNodes.length || TABLE.has(tag)) to.append(q);
    }
  };
  walk(new DOMParser().parseFromString(html, "text/html").body, out, own, 0);
  return out;
}
/** 줄 글 → 메모에 넣을 HTML(줄마다 한 문단) */
const linesHtml = (text) => { const d = el("div"); for (const l of text.split("\n")) d.append(el("div", {}, l || el("br"))); return d.innerHTML; };
const normal = (t) => t.replace(/\r\n?|[\v\f\u2028\u2029]/g, "\n").replace(/[\0-\x08\x0e-\x1f]/g, "");

/** 메모 내용 → 글(표는 칸을 탭으로) */
export function toText(root) {
  let out = "";
  const nl = () => { if (out && !out.endsWith("\n")) out += "\n"; };
  const go = (n) => {
    if (n.nodeType === 3) { out += n.data; return; }
    if (n.nodeType !== 1) return;
    const t = n.tagName;
    if (t === "BR") { if (!(n.parentNode.lastChild === n && n.previousSibling && n.previousSibling.nodeType === 3 && !n.previousSibling.data.endsWith("\n")) ) out += "\n"; return; }
    if (t === "IMG") { out += "[그림]"; return; }
    if (t === "HR") { nl(); out += "---\n"; return; }
    if (t === "TR") { nl(); [...n.children].forEach((c, i) => { if (i) out += "\t"; out += toText(c).replace(/\s*\n\s*/g, " ").trim(); }); out += "\n"; return; }
    const b = isBlockTag(t);
    if (b) nl();
    if (t === "LI") out += n.parentNode.tagName === "OL" ? [...n.parentNode.children].filter((c) => c.tagName === "LI").indexOf(n) + 1 + ". " : "• ";
    n.childNodes.forEach(go);
    if (b) nl();
  };
  root.childNodes.forEach(go);
  return out;
}
const isBlockTag = (t) => BLOCK.has(t);

/** 큰 사진은 줄여서 담는다(메모가 무거워지지 않게) */
async function shrink(blob) {
  const im = await createImageBitmap(blob), k = Math.min(1, 1600 / Math.max(im.width, im.height));
  const cv = el("canvas", { width: Math.max(1, Math.round(im.width * k)), height: Math.max(1, Math.round(im.height * k)) }), cx = cv.getContext("2d");
  cx.drawImage(im, 0, 0, cv.width, cv.height); im.close();
  const png = cv.toDataURL("image/png");
  if (png.length < 400000) return png;
  cx.globalCompositeOperation = "destination-over"; cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height);
  const jpg = cv.toDataURL("image/jpeg", 0.86);
  return jpg.length < png.length ? jpg : png;
}

/**
 * @param o { toast, openMenu(items, at), saveText(text, name), selected(): { text, html?, src } | null, onLayout(): 열고 닫거나 너비가 바뀐 뒤 }
 */
export function installMemo(o) {
  const box = $("memo"), ed = $("memoEd"), list = $("memoList"), foot = $("memoCount");
  let all = [], cur = null, timer = 0, dirty = false, loaded = null, gone = null, goneTimer = 0, caret = null;
  const chan = "BroadcastChannel" in window ? new BroadcastChannel("miribogi-memo") : null;

  // ───── 저장 ─────
  const titleOf = (text) => (text.split("\n").find((l) => l.trim()) ?? "").trim().slice(0, 60);
  const blank = () => !ed.textContent.trim() && !ed.querySelector("img, table");
  function snapshot() {
    const text = toText(ed);
    Object.assign(cur, { html: ed.innerHTML, title: titleOf(text), at: Date.now() });
    foot.textContent = count(text);
    return cur;
  }
  const count = (t) => { const s = t.replace(/\n/g, ""); return s ? `${[...s].length.toLocaleString()}자 · 공백 빼고 ${[...s.replace(/\s/g, "")].length.toLocaleString()}자` : ""; };
  /** 바뀐 메모를 저장한다. 빈 메모는 남기지 않는다. */
  async function flush() {
    clearTimeout(timer); timer = 0;
    if (!dirty || !cur) return;
    dirty = false;
    const m = cur;
    if (blank()) { foot.textContent = ""; Object.assign(m, { html: "", title: "" }); all = all.filter((x) => x !== m); await put((s) => s.delete(m.id)); }
    else { snapshot(); if (!all.includes(m)) all.unshift(m); await put((s) => s.put({ ...m })); }
  }
  async function put(f) {
    try { await tx("readwrite", f); localStorage.removeItem(DRAFT); chan?.postMessage("바뀜"); }
    catch (e) { dirty = true; o.toast(`메모를 저장하지 못했습니다. (${e?.message ?? e})`, 6000); }
  }
  function touch() { dirty = true; clearTimeout(timer); timer = setTimeout(flush, 500); }
  /** 창이 갑자기 닫혀도 마지막 글이 남도록, 저장이 끝나기 전의 내용을 곧바로 따로 적어 둔다. */
  function leave() {
    if (!dirty || !cur) return;
    try { localStorage.setItem(DRAFT, JSON.stringify({ id: cur.id, html: ed.innerHTML, at: Date.now() })); } catch {}
    flush();
  }
  window.addEventListener("pagehide", leave);
  document.addEventListener("visibilitychange", () => document.hidden && leave());

  function load() {
    return (loaded ??= (async () => {
      try {
        all = (await tx("readonly", (s) => s.getAll())) ?? [];
        const d = JSON.parse(localStorage.getItem(DRAFT) ?? "null");
        if (d?.id && typeof d.html === "string") {
          const m = all.find((x) => x.id === d.id), box = el("div"); box.append(clean(d.html, true));
          if (box.textContent.trim() || box.querySelector("img, table")) {
            if (!m || m.at < d.at) { const n = { id: d.id, html: box.innerHTML, title: titleOf(toText(box)), at: d.at }; all = [n, ...all.filter((x) => x !== m)]; await tx("readwrite", (s) => s.put(n)); }
          }
          localStorage.removeItem(DRAFT);
        }
      } catch (e) { o.toast(`메모를 불러오지 못했습니다. (${e?.message ?? e})`, 5000); }
      all.sort((a, b) => b.at - a.at);
      show(all[0] ?? fresh());
    })());
  }
  const fresh = () => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), html: "", title: "", at: Date.now() });
  function show(m) {
    cur = m; caret = null;
    ed.replaceChildren(clean(m.html, true));
    foot.textContent = count(toText(ed)); ed.scrollTop = 0;
    listing(false);
  }
  async function go(m) { await flush(); show(m); ed.focus(); toEnd(); }
  // 다른 창(탭)에서 메모가 바뀌었을 때
  chan?.addEventListener("message", async () => {
    if (!loaded || dirty) return;
    await loaded;
    try { const l = await tx("readonly", (s) => s.getAll()); if (dirty) return; all = l.sort((a, b) => b.at - a.at); } catch { return; }
    const m = all.find((x) => x.id === cur?.id);
    if (m && m.html !== cur.html) show(m); else if (m) cur = m; else if (cur?.html) show(all[0] ?? fresh());
    if (!list.hidden) listing(true);
  });

  // ───── 목록 ─────
  const when = (t) => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString("ko-KR", { ...(d.getFullYear() !== n.getFullYear() ? { year: "numeric" } : {}), month: "long", day: "numeric" }); };
  function listing(on) {
    list.hidden = !on; ed.hidden = on; $("memoFoot").hidden = on; $("memoAll").classList.toggle("on", on);
    if (!on) return;
    list.replaceChildren(...all.map((m) => {
      const open = el("button", { className: "mrow" }, el("span", {}, m.title || (/<img/.test(m.html) ? "그림" : "새 메모")), el("small", { textContent: when(m.at) }));
      if (m === cur) open.classList.add("cur");
      open.onclick = () => go(m);
      const del = el("button", { className: "ib", title: "지우기" }); del.append($("memoClose").firstElementChild.cloneNode(true));
      del.onclick = () => remove(m);
      return el("div", { className: "mitem" }, open, del);
    }), ...(all.length ? [] : [el("p", { className: "mnone", textContent: "저장된 메모가 없습니다." })]));
  }
  async function remove(m) {
    if (m === cur) { dirty = false; clearTimeout(timer); }
    const wasList = !list.hidden;
    all = all.filter((x) => x !== m);
    await put((s) => s.delete(m.id));
    if (m === cur) show(all[0] ?? fresh());
    listing(wasList);
    gone = m; $("memoGone").hidden = false; clearTimeout(goneTimer);
    goneTimer = setTimeout(() => { gone = null; $("memoGone").hidden = true; }, 10000);
  }
  $("memoBack").onclick = async () => {
    const m = gone; if (!m) return;
    gone = null; $("memoGone").hidden = true; clearTimeout(goneTimer);
    await flush(); all.unshift(m); all.sort((a, b) => b.at - a.at); await put((s) => s.put({ ...m })); show(m);
  };

  // ───── 넣기 ─────
  function toEnd() { const s = getSelection(); s.selectAllChildren(ed); s.collapseToEnd(); }
  /** 마지막으로 글을 쓰던 자리로 돌아간다. 없으면 맨 끝. */
  function place(end) {
    ed.focus({ preventScroll: true });
    if (!end && caret && ed.contains(caret.startContainer) && ed.contains(caret.endContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(caret); } else toEnd();
  }
  document.addEventListener("selectionchange", () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode) && ed.contains(s.focusNode)) caret = s.getRangeAt(0).cloneRange(); });
  function insertHtml(html) {
    document.execCommand("insertHTML", false, html);
    const s = getSelection();
    if (s.rangeCount && ed.contains(s.focusNode)) { const r = s.getRangeAt(0).getBoundingClientRect(), b = ed.getBoundingClientRect(); if (r.height && (r.bottom > b.bottom || r.top < b.top)) ed.scrollTop += r.bottom - b.bottom + 24; else if (!r.height) { const n = s.focusNode.nodeType === 1 ? s.focusNode.childNodes[Math.min(s.focusOffset, s.focusNode.childNodes.length - 1)] ?? s.focusNode : s.focusNode.parentNode; if (n !== ed) (n.nodeType === 1 ? n : n.parentNode).scrollIntoView?.({ block: "nearest" }); } }
  }
  function insertText(text) {
    if (text.includes("\n")) insertHtml(linesHtml(text)); else document.execCommand("insertText", false, text);
  }
  /** 붙여넣기 자료를 지금 자리에 넣는다. 표·목록·굵은 글씨·그림이 있으면 살리고, 아니면 글만. */
  async function insertData(dt, plain = false) {
    const text = normal(dt.getData("text/plain")), html = plain ? "" : dt.getData("text/html"), pic = [...(dt.files ?? [])].find((f) => /^image\//.test(f.type));
    if (html) {
      const d = el("div"); d.append(clean(html));
      const rich = d.querySelector("table, ul, ol, b, i, u, sup, sub") || d.querySelector("img");
      if (rich && (d.textContent.trim() || d.querySelector("img"))) { if (d.lastElementChild?.tagName === "TABLE" && d.lastElementChild === d.lastChild) d.append(el("div", {}, el("br"))); insertHtml(d.innerHTML); return true; }   // 표 뒤에 이어 쓸 줄을 둔다
      if (!text.trim() && d.textContent.trim()) { insertText(toText(d).replace(/\n$/, "")); return true; }
    }
    if (text) { insertText(text.replace(/\n$/, "")); return true; }
    if (!pic) return false;
    const at = cur, src = await shrink(pic);
    if (at !== cur) return false;
    place(false); insertHtml(`<img src="${src}" alt="">`);
    return true;
  }
  async function paste(e) {
    e.preventDefault(); e.stopPropagation();
    try { if (!(await insertData(e.clipboardData))) o.toast("붙여 넣을 글이나 그림이 없습니다.", 2200); }
    catch (err) { o.toast(`붙여 넣을 수 없습니다. (${err?.message ?? err})`, 4000); }
  }
  ed.addEventListener("paste", paste);
  ed.addEventListener("drop", (e) => {
    const dt = e.dataTransfer;
    if (dt.files?.length && !dt.getData("text/plain")) return;   // 파일은 앱이 연다
    e.preventDefault(); e.stopPropagation();
    const r = document.caretRangeFromPoint?.(e.clientX, e.clientY), s = getSelection();
    if (!r || !ed.contains(r.startContainer)) return;
    const from = moving && s.rangeCount && !s.isCollapsed ? s.getRangeAt(0) : null;
    if (from?.isPointInRange(r.startContainer, r.startOffset)) return;
    const mark = el("span"); r.insertNode(mark);
    if (from) { s.removeAllRanges(); s.addRange(from); document.execCommand("delete"); }
    ed.focus(); if (mark.isConnected) { s.collapse(mark.parentNode, [...mark.parentNode.childNodes].indexOf(mark)); mark.remove(); }
    insertData(dt); moving = false;
  });
  let moving = false;
  ed.addEventListener("dragstart", () => (moving = true)); ed.addEventListener("dragend", () => (moving = false));
  ed.addEventListener("input", touch);
  ed.addEventListener("keydown", (e) => {
    if (e.key === "Tab" && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (!e.shiftKey) document.execCommand("insertText", false, "\t"); }
    else if (e.key === "Escape" && !e.isComposing) { e.preventDefault(); e.stopPropagation(); ed.blur(); getSelection().removeAllRanges(); }
  });
  ed.addEventListener("blur", () => flush());

  // ───── 열고 닫기 ─────
  async function open(on = box.hidden) {
    if (on === !box.hidden) return;
    box.hidden = !on; document.body.classList.toggle("memo", on); $("btnMemo").classList.toggle("on", on);
    o.onLayout();
    if (on) await load(); else { if (box.contains(document.activeElement)) document.activeElement.blur(); await flush(); }
  }
  /** 문서에서 고른 글을 출처와 함께 메모 끝에 담는다. */
  async function add() {
    const g = o.selected();
    if (!g?.text.trim()) return o.toast("메모에 담을 글을 먼저 고르세요.", 2500);
    await open(true); await load(); listing(false);
    const d = el("div");
    if (g.html) d.append(clean(g.html));
    if (!d.querySelector("table")) d.innerHTML = linesHtml(normal(g.text).trim());
    d.append(el("div", { className: "src", textContent: "— " + g.src }), el("div", {}, el("br")));
    // 되돌리기(Ctrl+Z)가 되도록 편집 명령으로 넣는다
    place(true);
    const lastEmpty = blank() || (ed.lastElementChild === ed.lastChild && ed.lastChild?.tagName === "DIV" && !ed.lastChild.textContent && !ed.lastChild.querySelector("img"));
    if (!lastEmpty) document.execCommand("insertParagraph");
    insertHtml(d.innerHTML);
    ed.scrollTop = ed.scrollHeight; ed.blur(); getSelection().removeAllRanges();
    o.toast("메모에 담았습니다.", 1600);
  }
  const keep = (id, f) => { const b = $(id); b.addEventListener("mousedown", (e) => e.preventDefault()); b.onclick = f; };   // 눌러도 문서에서 고른 글이 풀리지 않게
  $("btnMemo").onclick = () => open();
  keep("memoAdd", add); keep("memoClose", () => open(false));
  $("memoNew").onclick = async () => { await flush(); show(fresh()); ed.focus(); };
  $("memoAll").onclick = async () => { await load(); await flush(); listing(list.hidden); };
  $("memoMore").onclick = async () => {
    await load(); await flush(); listing(false);
    const text = toText(ed).replace(/\n+$/, "");
    o.openMenu(blank() ? [] : [
      ["모두 복사", "한글·Word에 그대로 붙여 넣기", () => copyAll(text)],
      ["텍스트 파일로 저장", "글만 .txt로", () => o.saveText(text.replace(/\n/g, "\r\n"), (cur.title || "메모").replace(/[\\/:*?"<>|\t]/g, " ").trim().slice(0, 40) || "메모")],
      ["이 메모 지우기", "10초 안에 되돌릴 수 있음", () => remove(cur)],
    ], $("memoMore"), "메모가 비어 있습니다.");
  };
  async function copyAll(text) {
    const d = ed.cloneNode(true);
    d.querySelectorAll("table").forEach((t) => { t.setAttribute("border", "1"); t.style.borderCollapse = "collapse"; });
    try { await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([text], { type: "text/plain" }), "text/html": new Blob([`<div style="white-space:pre-wrap">${d.innerHTML}</div>`], { type: "text/html" }) })]); o.toast("메모를 모두 복사했습니다.", 1800); }
    catch { const s = getSelection(); ed.focus(); s.selectAllChildren(ed); o.toast(document.execCommand("copy") ? "메모를 모두 복사했습니다." : "복사할 수 없습니다.", 2200); }
  }
  // 너비 조절
  const setW = (w) => { const v = Math.round(Math.min(Math.max(w, 260), Math.max(260, Math.min(720, innerWidth * 0.6)))); document.documentElement.style.setProperty("--memow", v + "px"); return v; };
  let width = setW(+localStorage.getItem("memoW") || 340);
  $("memoGrip").addEventListener("pointerdown", (e) => {
    if (e.button) return;
    e.preventDefault(); const g = e.currentTarget, x0 = e.clientX, w0 = width; g.setPointerCapture(e.pointerId);
    const move = (ev) => (width = setW(w0 + x0 - ev.clientX));
    const end = () => { g.removeEventListener("pointermove", move); g.removeEventListener("pointerup", end); g.removeEventListener("pointercancel", end); localStorage.setItem("memoW", width); o.onLayout(); };
    g.addEventListener("pointermove", move); g.addEventListener("pointerup", end); g.addEventListener("pointercancel", end);
  });
  window.addEventListener("resize", () => setW(width));

  /** 문서 쪽에서 Ctrl+V를 눌렀을 때: 메모장을 열고 거기에 붙여 넣는다. */
  async function pasteFromDoc(e) {
    const dt = e.clipboardData;
    if (!dt || (!dt.getData("text/plain") && !dt.getData("text/html") && !dt.files.length)) return;
    e.preventDefault();
    // 붙여넣기 자료는 이 순간에만 읽을 수 있으므로 옮겨 담아 둔다
    const got = { "text/plain": dt.getData("text/plain"), "text/html": dt.getData("text/html") }, files = [...dt.files], copy = { getData: (k) => got[k] ?? "", files };
    await open(true); await load(); listing(false); place(false);
    try { await insertData(copy); } catch (err) { o.toast(`붙여 넣을 수 없습니다. (${err?.message ?? err})`, 4000); }
  }
  return { open, add, pasteFromDoc, flush, has: (n) => box.contains(n), get isOpen() { return !box.hidden; } };
}
