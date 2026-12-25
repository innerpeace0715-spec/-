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
const INLINE = { B: "b", STRONG: "b", I: "i", EM: "i", U: "u", SUP: "sup", SUB: "sub", S: "s", STRIKE: "s", DEL: "s" };
const TABLE = new Set(["TABLE", "THEAD", "TBODY", "TFOOT", "TR", "TD", "TH"]);
const BLOCK = new Set(["P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "PRE", "SECTION", "ARTICLE", "HEADER", "FOOTER", "MAIN", "FIGURE", "FIGCAPTION", "DL", "DT", "DD", "ADDRESS", "UL", "OL", "LI", "TABLE", "HR", "CAPTION", "ASIDE", "NAV"]);
const SKIP = new Set(["SCRIPT", "STYLE", "HEAD", "META", "LINK", "TITLE", "TEMPLATE", "NOSCRIPT", "IFRAME", "OBJECT", "EMBED", "SVG", "INPUT", "BUTTON", "SELECT", "TEXTAREA", "COLGROUP", "COL"]);
const NOPIC = "[그림]";
/** 수식(MathML)과 수식 그림의 글 */
const formula = (t) => t.trim().replace(/^\{\\displaystyle\s*([^]*)\}$/, "$1").trim();
const mathText = (n) => formula(n.getAttribute("alttext") || n.querySelector('annotation[encoding*="tex" i]')?.textContent || n.textContent.replace(/\s+/g, " "));
/** 담을 수 없는 바깥 그림 대신 남길 글: 수식이나 그림 글자면 그 글, 아니면 [그림] */
function picText(n) {
  const alt = (n.getAttribute("alt") ?? "").trim(), size = (k) => { const v = parseInt(n.getAttribute(k)); return v >= 0 && v < 3; };
  if (size("width") || size("height")) return "";   // 방문 기록용 점
  if (/^\{\\displaystyle/.test(alt) || (alt && /math|latex|\btex\b/i.test(n.className))) return formula(alt);
  return /^[\p{Extended_Pictographic}\u200d\ufe0f\u{1f1e6}-\u{1f1ff}\u{1f3fb}-\u{1f3ff}]+$/u.test(alt) ? alt : NOPIC;
}
const PICTURE = /^data:image\/(png|jpe?g|gif|webp|bmp);/i;
/** 글·굵기·목록·표·그림만 남긴다(색·글꼴·바깥 주소·스크립트는 버린다). own: 메모장에 저장해 둔 것(빈칸을 그대로 둔다) */
export function clean(html, own = false) {
  const out = document.createDocumentFragment();
  const isBlock = (n) => n.nodeType === 1 && BLOCK.has(n.tagName);
  // 줄의 처음과 끝에 있는 빈칸만 버린다. 빈칸이 굵은 글씨 같은 조각 안에 홀로 있어도 줄 가운데면 남긴다.
  let start = true, last = null;   // start: 줄 처음이거나 바로 앞이 빈칸, last: 빈칸으로 끝난 글 조각
  const edge = () => { if (last) { last.data = last.data.slice(0, -1); if (!last.data) { const b = last.parentNode; last.remove(); if (b?.parentNode && !b.childNodes.length && /^[BS]$/.test(b.nodeName)) b.remove(); } } last = null; start = true; };
  let heavy = false, struck = false;   // 문단·칸에 걸린 굵게·취소선: 그 안의 글 조각마다 입힌다
  const text = (to, data, pre) => {
    let t = data.replace(/\r\n?/g, "\n").replace(/[\0-\x08\x0b\x0c\x0e-\x1f]/g, "");
    if (/^(TABLE|THEAD|TBODY|TFOOT|TR|UL|OL)$/.test(to.nodeName) && !t.trim()) return;
    if (!pre) { t = t.replace(/[ \t\n]+/g, " "); if (start) t = t.replace(/^ /, ""); }
    if (!t) return;
    const n = document.createTextNode(own ? t : t.replace(/\xa0/g, " ")); to.append([[heavy, "b"], [struck, "s"]].reduce((q, [on, tag]) => (on && t.trim() ? el(tag, {}, q) : q), n));
    last = !pre && t.endsWith(" ") ? n : null; start = !!last;
  };
  const walk = (from, to, pre, depth) => {
    if (depth > 150) { for (const c of from.childNodes) text(to, c.textContent, pre); return; }
    const wasHeavy = heavy, wasStruck = struck;
    for (const n of from.childNodes) {
      heavy = wasHeavy; struck = wasStruck;
      if (n.nodeType === 3) { text(to, n.data, pre); continue; }
      const tag = n.nodeType === 1 ? n.tagName.toUpperCase() : "";
      if (!tag || SKIP.has(tag)) continue;
      const st = n.getAttribute("style") ?? "";
      if (/display\s*:\s*none|mso-hide\s*:\s*all/i.test(st)) continue;
      const p = pre || tag === "PRE" || /white-space\s*:\s*(pre|break-spaces)/i.test(st);
      let q = null;
      if (tag === "MATH") { text(to, mathText(n), false); continue; }
      if (n.getAttribute("aria-hidden") === "true" && n.parentNode.querySelector("math")) continue;   // 수식을 그린 조각(글은 위에서 담았다)
      if (tag === "BR" || tag === "HR") { edge(); to.append(el(tag.toLowerCase())); continue; }
      if (tag === "IMG") {
        const src = n.getAttribute("src") ?? "";
        if (PICTURE.test(src)) { to.append(el("img", { src, alt: "" })); last = null; start = false; } else { const t = picText(n); if (t) text(to, t, true); }
        continue;
      }
      const block = isBlock(n) || TABLE.has(tag), bold = /font-weight\s*:\s*(bold|[6-9]00)/i.test(st);
      if (block) edge();
      if (/font-weight\s*:\s*(normal|[1-5]00)/i.test(st)) heavy = false; else if (bold && block) heavy = true;
      if (/text-decoration[^;:]*:[^;]*line-through/i.test(st)) struck = true;
      if (TABLE.has(tag)) {
        q = el(tag.toLowerCase());
        for (const a of ["colspan", "rowspan"]) { const v = parseInt(n.getAttribute(a)); if (v > 1 && v < 1000) q.setAttribute(a, v); }
      } else if (tag === "UL" || tag === "OL" || tag === "LI") { q = el(tag.toLowerCase()); const v = parseInt(n.getAttribute("start")); if (tag === "OL" && v > 1 && v < 1e6) q.setAttribute("start", v); }
      else if (INLINE[tag] && !/font-weight\s*:\s*(normal|400)/i.test(st)) { q = el(INLINE[tag]); if (q.tagName === "B") heavy = false; if (q.tagName === "S") struck = false; }
      else if (bold && !BLOCK.has(tag)) { q = el("b"); heavy = false; }
      else if (/^H[1-6]$/.test(tag)) { heavy = false; const b = el("b"); walk(n, b, p, depth + 1); edge(); if (b.childNodes.length) to.append(el("div", {}, b)); continue; }
      else if (BLOCK.has(tag)) {
        if (to.nodeName === "LI" && n.parentNode.childElementCount === 1 && n.parentNode.textContent.trim() === n.textContent.trim() && ![...n.children].some(isBlock)) { walk(n, to, p, depth + 1); edge(); continue; }
        if ([...n.children].some(isBlock)) {   // 겹친 상자는 한 겹으로 편다. 상자에 바로 든 글은 앞뒤 줄에 붙지 않게 제 줄로 감싼다.
          const runs = [];
          for (const c of n.childNodes) { const b = isBlock(c); if (b || !runs.length || runs.at(-1).b) runs.push({ b, childNodes: [c] }); else runs.at(-1).childNodes.push(c); }
          const h = heavy, k = struck;
          for (const r of runs) {
            heavy = h; struck = k;
            if (r.b) { walk(r, to, p, depth + 1); continue; }
            if (!r.childNodes.some((c) => c.nodeType === 1 || (c.nodeType === 3 && c.data.trim()))) continue;
            const line = el("div"); walk(r, line, p, depth + 1); edge(); if (line.childNodes.length) to.append(line);
          }
          edge(); continue;
        }
        q = el("div"); if (own && n.classList.contains("src") && n.textContent) q.className = "src";
      } else { walk(n, to, p, depth + 1); continue; }
      walk(n, q, p, depth + 1);
      if (block) edge();
      if (q.childNodes.length || TABLE.has(tag)) to.append(q);
    }
  };
  walk(new DOMParser().parseFromString(own ? "<body>" + html : html, "text/html").body, out, own, 0);
  edge();
  return out;
}
/** 줄 글 → 메모에 넣을 HTML(줄마다 한 문단, 아주 긴 글은 한 덩어리로) */
const linesHtml = (text) => { if (text.length > 60000) return el("div", {}, el("div", {}, text)).innerHTML; const d = el("div"); for (const l of text.split("\n")) d.append(el("div", {}, l || el("br"))); return d.innerHTML; };
const normal = (t) => t.replace(/\r\n?|[\v\f\u2028\u2029]/g, "\n").replace(/[\0-\x08\x0e-\x1f]/g, "");

/** 메모 내용 → 글(표는 칸을 탭으로) */
export function toText(root) {
  const out = [];
  let at = 0;   // 0: 줄 처음, 1: 줄 가운데, 2: 글머리표만 적은 줄
  const put = (t) => { if (t) { out.push(t); at = t.endsWith("\n") ? 0 : 1; } };
  const open = () => { if (at === 1) put("\n"); }, close = () => { if (at) put("\n"); };
  const go = (n) => {
    if (n.nodeType === 3) return put(n.data);
    if (n.nodeType !== 1) return;
    const t = n.tagName;
    if (t === "BR") { if (n.parentNode.lastChild !== n || n.previousSibling?.nodeType !== 3 || n.previousSibling.data.endsWith("\n")) put("\n"); return; }
    if (t === "IMG") return put(NOPIC);
    if (t === "HR") { open(); return put("---\n"); }
    if (t === "TABLE") {
      open();
      const hold = [];   // 위 줄에서 내려온 합친 칸
      for (const r of n.rows) {
        const cells = [];
        const skip = () => { while (hold[cells.length] > 0) { hold[cells.length]--; cells.push(""); } };
        for (const c of r.cells) { skip(); const x = cells.length; cells.push(toText(c).replace(/\s*\n\s*/g, " ").trim()); for (let i = 1; i < c.colSpan; i++) cells.push(""); if (c.rowSpan > 1) for (let i = x; i < cells.length; i++) hold[i] = c.rowSpan - 1; }
        skip();
        put(cells.join("\t") + "\n");
      }
      return;
    }
    const b = BLOCK.has(t);
    if (b) open();
    if (t === "LI") { const l = n.parentNode; out.push(l.tagName === "OL" ? (l.start || 1) + [...l.children].filter((c) => c.tagName === "LI").indexOf(n) + ". " : "• "); at = 2; }
    n.childNodes.forEach(go);
    if (b) close();
  };
  root.childNodes.forEach(go);
  return out.join("");
}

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
  let all = [], cur = null, timer = 0, dirty = false, loaded = null, gone = [], goneTimer = 0, caret = null;
  const chan = "BroadcastChannel" in window ? new BroadcastChannel("miribogi-memo") : null;

  // ───── 저장 ─────
  const titleOf = (text) => (text.split("\n").find((l) => l.trim()) ?? "").trim().slice(0, 60);
  const empty = (n) => !n.textContent.trim() && !n.querySelector("img, table");
  const blank = () => empty(ed);
  /** 안내 글은 정말 빈 칸일 때만 보인다. */
  const hint = () => ed.classList.toggle("none", ed.childNodes.length < 2 && !ed.textContent && !ed.querySelector("img, table, li, hr"));
  function snapshot() {
    const text = toText(ed);
    Object.assign(cur, { html: blank() ? "" : ed.innerHTML, title: titleOf(text), at: Date.now() });
    foot.textContent = count(text);
    return cur;
  }
  const count = (t) => { const s = t.replace(/\n/g, ""); return s ? `${[...s].length.toLocaleString()}자 · 공백 빼고 ${[...s.replace(/\s/g, "")].length.toLocaleString()}자` : ""; };
  const saved = new Map();    // 저장소에 있는 것: id → { at, html }
  const failed = new Set();   // 저장하지 못한 메모. 다음 저장 때 함께 다시 해 본다.
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const byTime = () => all.sort((a, b) => b.at - a.at);
  /** 바뀐 메모를 저장한다. 빈 메모는 남기지 않는다. */
  async function flush() {
    clearTimeout(timer); timer = 0;
    const todo = new Set(failed);
    if (dirty && cur) { dirty = false; snapshot(); todo.add(cur); if (cur.html) { if (!all.includes(cur)) all.unshift(cur); } else all = all.filter((x) => x !== cur); }
    for (const m of todo) await store(m);
    if (todo.size && !failed.size && !dirty) localStorage.removeItem(DRAFT);
  }
  let queue = Promise.resolve();   // 저장소 일은 하나씩 차례로
  const inLine = (f) => { const r = queue.then(f); queue = r.catch(() => {}); return r; };
  const store = (m) => inLine(() => storeNow(m));
  async function storeNow(m) {
    const rec = { id: m.id, html: m.html, title: m.title, at: m.at }, was = saved.get(m.id);
    let other = false;
    try {
      await tx("readwrite", (s) => {
        const g = s.get(rec.id);
        g.onsuccess = () => {
          other = !!g.result && !!was && g.result.at !== was.at;   // 다른 창에서도 이 메모를 고쳤다: 둘 다 남긴다
          if (other && rec.html) { rec.id = newId(); s.put(rec); } else if (rec.html) s.put(rec); else if (!other) s.delete(rec.id);
        };
        return g;
      });
      if (other) { saved.delete(m.id); m.id = rec.id; }
      if (rec.html) saved.set(rec.id, rec); else saved.delete(rec.id);
      if (m.html === rec.html) failed.delete(m);
      chan?.postMessage("바뀜");
      if (other) { sync(); o.toast("다른 창에서도 고친 메모라 따로 저장했습니다.", 4000); }
    } catch (e) {
      if (!failed.size) o.toast(`메모를 저장하지 못했습니다. 다음에 다시 저장합니다. (${e?.message ?? e})`, 6000);
      failed.add(m);
    }
  }
  function touch() { dirty = true; clearTimeout(timer); timer = setTimeout(flush, 500); }
  /** 창이 갑자기 닫혀도 마지막 글이 남도록, 저장이 끝나기 전의 내용을 곧바로 따로 적어 둔다. 이미 저장된 그림은 번호로만 적는다(칸이 좁다). */
  const srcs = (html) => [...(html ?? "").matchAll(/ src="([^"]+)"/g)].map((x) => x[1]);
  function leave() {
    if (!cur || (!dirty && !failed.size && !busy())) return;
    if (dirty) snapshot();
    const list = [...new Set([...failed, ...(dirty || busy() ? [cur] : [])])].map((m) => {
      const have = srcs(saved.get(m.id)?.html);
      return { id: m.id, at: m.at, html: m.html.replace(/ src="([^"]+)"/g, (x, u) => { const i = have.indexOf(u); return i < 0 ? x : ` src="#${i}"`; }) };
    });
    try { localStorage.setItem(DRAFT, JSON.stringify(list)); } catch {}
    if (dirty) flush();
  }
  const busy = () => (saved.get(cur.id)?.html ?? "") !== cur.html;
  window.addEventListener("pagehide", leave);
  document.addEventListener("visibilitychange", () => document.hidden && leave());

  /** 저장소의 메모를 읽는다. 아직 저장하지 못한 것은 화면의 것을 그대로 둔다. */
  const read = () => inLine(readNow);
  async function readNow() {
    const got = (await tx("readonly", (s) => s.getAll())) ?? [];
    saved.clear(); got.forEach((r) => saved.set(r.id, r));
    const keep = new Map([...failed].map((m) => [m.id, m]));
    all = [...got.filter((r) => !keep.has(r.id)).map((r) => ({ ...r })), ...[...failed].filter((m) => m.html)];
    byTime();
  }
  function load() {
    return (loaded ??= (async () => {
      ed.inert = true;   // 다 읽기 전에 친 글이 덮이지 않게
      try {
        await read();
        const d = JSON.parse(localStorage.getItem(DRAFT) ?? "[]");
        for (const x of Array.isArray(d) ? d : []) {
          if (typeof x?.html !== "string" || !x.id) continue;
          const m = all.find((y) => y.id === x.id), have = srcs(m?.html), t = el("div");
          if (m && m.at >= x.at) continue;
          t.append(clean(x.html.replace(/ src="#(\d+)"/g, (_, i) => ` src="${have[i] ?? ""}"`), true));
          const n = { id: x.id, html: empty(t) ? "" : t.innerHTML, title: titleOf(toText(t)), at: x.at };
          all = [...(n.html ? [n] : []), ...all.filter((y) => y !== m)];
          await store(n);
        }
        if (!failed.size) localStorage.removeItem(DRAFT);
      } catch (e) { loaded = null; o.toast(`메모를 불러오지 못했습니다. (${e?.message ?? e})`, 5000); }
      byTime();
      if (!cur || !failed.has(cur)) show(all[0] ?? fresh());
      ed.inert = false;
    })());
  }
  const fresh = () => ({ id: newId(), html: "", title: "", at: Date.now() });
  function show(m, keepList) {
    cur = m; caret = null; dirty = false; clearTimeout(timer);
    ed.replaceChildren(clean(m.html, true));
    foot.textContent = count(toText(ed)); ed.scrollTop = 0; hint();
    if (!keepList) listing(false);
  }
  function go(m) { flush(); show(all.find((x) => x.id === m.id) ?? m); ed.focus(); toEnd(); }
  /** 내용을 갈아 끼워도 쓰던 자리를 지킨다. 돌려주는 함수를 부르면 그 자리로 돌아간다. */
  function stay() {
    const s = getSelection(), top = ed.scrollTop;
    if (document.activeElement !== ed || !s.rangeCount || !ed.contains(s.focusNode)) return () => { ed.scrollTop = top; };
    const r = document.createRange(); r.selectNodeContents(ed); const all0 = r.toString(); r.setEnd(s.focusNode, s.focusOffset); const before = r.toString(), after = all0.length - before.length;
    return () => {
      const now = ed.textContent, tw = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
      let n = now.startsWith(before) ? before.length : Math.max(0, now.length - after), t = tw.nextNode(), last = null;
      while (t && n > t.length) { n -= t.length; last = t; t = tw.nextNode(); }
      if (t) getSelection().collapse(t, n); else if (last) getSelection().collapse(last, last.length); else toEnd();
      ed.scrollTop = top;
    };
  }
  // 다른 창(탭)에서 메모가 바뀌었을 때
  let making = false, late = false;   // 한글 조합 중에 내용을 갈아 끼우면 조합하던 글자가 갈라진다: 끝난 뒤로 미룬다
  ed.addEventListener("compositionstart", () => (making = true));
  ed.addEventListener("compositionend", () => { making = false; if (late) { late = false; setTimeout(sync); } });
  async function sync() {
    if (!loaded) return;
    await loaded;
    if (making) { late = true; return; }
    if (dirty || timer) return;
    try { await read(); } catch { return; }
    if (making) { late = true; if (all.some((x) => x.id === cur?.id)) all[all.findIndex((x) => x.id === cur.id)] = cur; return; }
    const m = all.find((x) => x.id === cur?.id);
    if (dirty) { if (m) { all[all.indexOf(m)] = cur; } return; }
    if (m && m.html !== cur.html) { const back = stay(); show(m, true); back(); } else if (m) cur = m; else if (cur?.html) show(all[0] ?? fresh(), true);
    if (!list.hidden) listing(true);
  }
  chan?.addEventListener("message", sync);

  // ───── 목록 ─────
  const when = (t) => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString("ko-KR", { ...(d.getFullYear() !== n.getFullYear() ? { year: "numeric" } : {}), month: "long", day: "numeric" }); };
  function listing(on) {
    list.hidden = !on; ed.hidden = on; $("memoFoot").hidden = on; $("memoAll").classList.toggle("on", on);
    if (!on) return;
    byTime();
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
    if (m === cur) { if (dirty) snapshot(); dirty = false; clearTimeout(timer); timer = 0; }
    const wasList = !list.hidden;
    all = all.filter((x) => x !== m); failed.delete(m);
    try { await inLine(() => tx("readwrite", (s) => s.delete(m.id))); saved.delete(m.id); chan?.postMessage("바뀜"); }
    catch (e) { all.push(m); byTime(); listing(wasList); return o.toast(`메모를 지우지 못했습니다. (${e?.message ?? e})`, 5000); }
    if (m === cur) show(all[0] ?? fresh());
    listing(wasList);
    gone.push(m); $("memoGone").hidden = false; clearTimeout(goneTimer);
    goneTimer = setTimeout(() => { gone = []; $("memoGone").hidden = true; }, 10000);
  }
  $("memoBack").onclick = async () => {
    const m = gone.pop(); if (!m) return;   // 잇달아 지웠으면 누를 때마다 하나씩 되살린다
    if (!gone.length) { $("memoGone").hidden = true; clearTimeout(goneTimer); }
    flush(); all.push(m); byTime(); show(m); store(m);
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
    const d = el("div");
    if (html) d.append(clean(html));
    const onlyPic = pic && !d.querySelector("img, table") && (!d.textContent.replaceAll(NOPIC, "").trim() || (!text.trim() && !new DOMParser().parseFromString(html, "text/html").body.textContent.trim()));   // 한글·Word에서 그림만 복사하면 글에는 파일 주소뿐이다
    if (html && !onlyPic) {
      const rich = d.querySelector("table, ul, ol, b, i, u, s, sup, sub") || d.querySelector("img") || /<math[\s>]|mwe-math/i.test(html);   // 수식은 줄글로 받으면 조각마다 줄이 갈린다
      if (rich && (d.textContent.trim() || d.querySelector("img"))) { if (d.lastElementChild?.tagName === "TABLE" && d.lastElementChild === d.lastChild) d.append(el("div", {}, el("br"))); insertHtml(d.innerHTML); return true; }   // 표 뒤에 이어 쓸 줄을 둔다
      if (d.textContent.trim() && (!text.trim() || d.textContent.includes(NOPIC))) { insertText(toText(d).replace(/\n$/, "")); return true; }
    }
    if (text.trim() && !onlyPic) { insertText(text.replace(/\n$/, "")); return true; }
    if (!pic) { if (text && !plain) insertText(text); return !!text; }
    const at = cur, src = await shrink(pic);
    if (at !== cur) return false;
    place(false); insertHtml(`<img src="${src}" alt="">`); flush();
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
    document.body.classList.remove("dragging");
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
  ed.addEventListener("dragstart", () => (moving = true)); ed.addEventListener("dragend", () => { moving = false; document.body.classList.remove("dragging"); });
  ed.addEventListener("input", () => { for (const n of ed.getElementsByClassName("src")) if (!n.textContent) { n.removeAttribute("class"); break; } hint(); touch(); });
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
    if (on) { await load(); if (!o.selected()) place(false); } else { if (box.contains(document.activeElement)) document.activeElement.blur(); await flush(); }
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
    const end = ed.lastElementChild;
    if (!blank() && !(end === ed.lastChild && end.tagName === "DIV" && !end.textContent && !end.querySelector("img"))) ed.append(el("div", {}, el("br")));   // 목록이나 표 안이 아니라 새 줄에
    place(true); insertHtml(d.innerHTML);
    ed.scrollTop = ed.scrollHeight; ed.blur(); getSelection().removeAllRanges();
    o.toast("메모에 담았습니다.", 1600);
  }
  const keep = (id, f) => { const b = $(id); b.addEventListener("mousedown", (e) => e.preventDefault()); b.onclick = f; };   // 눌러도 문서에서 고른 글이 풀리지 않게
  $("btnMemo").onclick = () => open();
  keep("memoAdd", add); keep("memoClose", () => open(false));
  $("memoNew").onclick = async () => { await load(); flush(); show(fresh()); ed.focus(); };   // 저장은 기다리지 않는다(그사이 친 글이 사라지지 않게)
  $("memoAll").onclick = async () => { await load(); flush(); listing(list.hidden); };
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
    if (!dt.getData("text/plain") && !dt.getData("text/html") && ![...dt.files].some((f) => /^image\//.test(f.type))) return o.toast("그림이 아닌 파일은 메모장에 붙여 넣을 수 없습니다. 파일을 보려면 창에 끌어다 놓으세요.", 4000);
    // 붙여넣기 자료는 이 순간에만 읽을 수 있으므로 옮겨 담아 둔다
    const got = { "text/plain": dt.getData("text/plain"), "text/html": dt.getData("text/html") }, files = [...dt.files], copy = { getData: (k) => got[k] ?? "", files };
    await open(true); await load(); listing(false); place(false);
    try { await insertData(copy); } catch (err) { o.toast(`붙여 넣을 수 없습니다. (${err?.message ?? err})`, 4000); }
  }
  hint();
  return { open, add, pasteFromDoc, flush, has: (n) => box.contains(n), get isOpen() { return !box.hidden; } };
}
