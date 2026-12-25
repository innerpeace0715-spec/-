// 문서 내용 고치기: 문서를 '문단(또는 칸) 단위로 고칠 수 있는 화면'으로 펼치고, 바뀐 글자만 원본 구조에 되돌려 넣는다.
// 서식·표·그림·머리말·매크로 등 손대지 않은 것은 원본 바이트 그대로 남는다. 결과는 언제나 새 파일이다(저장은 app.js가 한다).
import { openZip, openCfb, utf8, inflate, deflate } from "./pack.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const HINT = "글자를 눌러 바로 고치세요. 저장하면 새 파일이 만들어지고 원본은 그대로입니다.";

/** @returns {Promise<{html, css, kind: "paper"|"grid"|"text", hint, start(doc), save(doc): Promise<{bytes, note?}>}>} */
export async function openDoc(bytes, ext) {
  if (["docx", "docm", "dotx", "dotm"].includes(ext)) return xmlDoc(bytes, DOCX);
  if (["pptx", "pptm", "ppsx", "potx"].includes(ext)) return xmlDoc(bytes, PPTX);
  if (ext === "hwpx") return xmlDoc(bytes, HWPX);
  if (ext === "odt" || ext === "odp") return xmlDoc(bytes, ODF);
  if (ext === "hwp" || ext === "hwt") return bytes[0] === 0x50 && bytes[1] === 0x4b ? xmlDoc(bytes, HWPX) : hwpDoc(bytes);
  if (["xlsx", "xlsm", "xltx"].includes(ext)) return (await import("./editsheet.js")).openSheet(bytes);
  if (ext === "csv" || ext === "tsv") return (await import("./editsheet.js")).openCsv(bytes, ext, textCodec);
  return textDoc(bytes);
}

// ───────── 바뀐 글자 찾기 ─────────
/**
 * 두 낱글자 목록을 견줘 [["keep", 원래 자리], ["del", 원래 자리], ["ins", 글자]] 차례로 돌려준다.
 * 그림·수식 같은 덩어리는 옮길 수 없으므로 먼저 서로 맞춰 못을 박고, 그 사이의 글자만 견준다(글이 덩어리 반대편에 남지 않게).
 */
export function diff(a, b) {
  const at = new Map(); a.forEach((t, i) => { if (t.startsWith("\uE000obj")) at.set(t, i); });
  if (!at.size) return plainDiff(a, b);
  const out = []; let i = 0, j = 0;
  const upto = (x, y) => { for (const [op, v] of plainDiff(a.slice(i, x), b.slice(j, y))) out.push([op, op === "ins" ? v : v + i]); };
  for (const y of inOrder(b, at)) { const x = at.get(b[y]); upto(x, y); out.push(["keep", x]); i = x + 1; j = y + 1; }
  upto(a.length, b.length);
  return out;
}
/** b에 남은 덩어리 가운데 원래 차례를 지키는 가장 긴 무리(b에서의 자리) */
function inOrder(b, at) {
  const tail = [], prev = new Map();   // tail[k]: 길이 k+1인 무리의 끝 자리
  b.forEach((t, y) => {
    const x = at.get(t); if (x === undefined) return;
    let lo = 0, hi = tail.length; while (lo < hi) { const m = (lo + hi) >> 1; if (at.get(b[tail[m]]) < x) lo = m + 1; else hi = m; }
    prev.set(y, lo ? tail[lo - 1] : -1); tail[lo] = y;
  });
  const out = []; for (let y = tail.length ? tail.at(-1) : -1; y >= 0; y = prev.get(y)) out.push(y);
  return out.reverse();
}
function plainDiff(a, b) {
  let s = 0, e = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const out = [];
  for (let i = 0; i < s; i++) out.push(["keep", i]);
  const n = a.length - s - e, m = b.length - s - e;
  if (n * m > 4e6) out.push(...myers(a, b, s, n, m));
  else if (!n || !m) { for (let i = 0; i < n; i++) out.push(["del", s + i]); for (let j = 0; j < m; j++) out.push(["ins", b[s + j]]); }
  else {
    const W = m + 1, L = new Uint16Array((n + 1) * W);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W + j] = a[s + i] === b[s + j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && a[s + i] === b[s + j]) { out.push(["keep", s + i]); i++; j++; }
      else if (i < n && (j >= m || L[(i + 1) * W + j] >= L[i * W + j + 1])) { out.push(["del", s + i]); i++; }
      else { out.push(["ins", b[s + j]]); j++; }
    }
  }
  for (let i = a.length - e; i < a.length; i++) out.push(["keep", i]);
  return out;
}

/** 긴 문단용(Myers): 바뀐 곳이 적으면 길이와 상관없이 빠르다. */
function myers(a, b, s, n, m) {
  const MAX = Math.min(n + m, 3000), off = MAX + 1, V = new Int32Array(2 * MAX + 3), trace = [];
  let end = -1;
  for (let d = 0; d <= MAX && end < 0; d++) {
    trace.push(V.slice(off - d - 1, off + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && V[off + k - 1] < V[off + k + 1]) ? V[off + k + 1] : V[off + k - 1] + 1, y = x - k;
      while (x < n && y < m && a[s + x] === b[s + y]) { x++; y++; }
      V[off + k] = x;
      if (x >= n && y >= m) { end = d; break; }
    }
  }
  const out = [];
  if (end < 0) {   // 거의 다 바뀐 문단: 그림 같은 덩어리의 자리만 맞추고 나머지는 갈아 끼운다
    let i = 0, j = 0;
    const flush = (x, y) => { for (; i < x; i++) out.push(["del", s + i]); for (; j < y; j++) out.push(["ins", b[s + j]]); };
    for (let y = 0; y < m; y++) if (b[s + y].startsWith("\uE000obj")) { const x = a.indexOf(b[s + y], s + i) - s; if (x >= i && x < n) { flush(x, y); out.push(["keep", s + x]); i++; j++; } }
    flush(n, m); return out;
  }
  let x = n, y = m;
  for (let d = end; d > 0; d--) {
    const v = trace[d], at = (k) => v[k + d + 1], k = x - y, down = k === -d || (k !== d && at(k - 1) < at(k + 1)), pk = down ? k + 1 : k - 1, px = at(pk), py = px - pk;
    while (x > px && y > py && x > 0 && y > 0 && a[s + x - 1] === b[s + y - 1] && (down ? x > px : x > px + 1)) { out.push(["keep", s + --x]); y--; }
    if (down) out.push(["ins", b[s + --y]]); else out.push(["del", s + --x]);
  }
  while (x > 0) { out.push(["keep", s + --x]); y--; }
  return out.reverse();
}

// ───────── 화면의 문단 ─────────
// 문단 하나 = <p class="ed" data-e="번호" contenteditable>. 글자가 아닌 것(그림·수식·각주 표시 등)은 <span class="ob" data-o="번호">.
const OBJ = (n) => "\uE000obj" + n;   // 비교할 때 쓰는 한 덩어리 표시
/** 붙여 넣은 글에 섞인 제어 글자를 치운다(문서 형식에서 금지된 글자라 그대로 넣으면 파일이 깨진다). */
export const tidy = (t) => t.replace(/\r\n?|[\v\f\u2028\u2029]/g, "\n").replace(/[\0-\x08\x0e-\x1f\ufffe\uffff]/g, "");
/** 화면 문단의 지금 내용(낱글자와 덩어리 목록). 줄바꿈은 "\n". */
function readPara(n) {
  const out = [];
  const walk = (x) => {
    for (const c of x.childNodes) {
      if (c.nodeType === 3) out.push(...tidy(c.data));
      else if (c.nodeType !== 1) continue;
      else if (c.dataset.o !== undefined) out.push(OBJ(c.dataset.o));
      else if (c.tagName === "BR") out.push("\n");
      else { if (/^(DIV|P)$/.test(c.tagName) && out.length && out[out.length - 1] !== "\n") out.push("\n"); walk(c); }
    }
  };
  walk(n);
  if (out[out.length - 1] === "\n") out.pop();   // 맨 끝 줄바꿈 하나는 화면에 줄을 만들지 않는다(편집기가 붙인 자리표)
  return out;
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** 문단 사이를 화살표·지우기로 자연스럽게 오가게 한다(문단마다 따로 고치는 칸이라 브라우저가 해 주지 않는다). */
function wireParagraphs(d) {
  const w = d.defaultView;
  const all = () => [...d.querySelectorAll(".ed")];
  const caret = (n, end) => { n.focus({ preventScroll: true }); const s = w.getSelection(); s.selectAllChildren(n); end ? s.collapseToEnd() : s.collapseToStart(); n.scrollIntoView({ block: "nearest" }); };
  const edge = (n, start) => {
    const s = w.getSelection(); if (!s.isCollapsed || !s.rangeCount) return false;
    const r = d.createRange(); r.selectNodeContents(n); const g = s.getRangeAt(0);
    if (start) r.setEnd(g.startContainer, g.startOffset); else r.setStart(g.endContainer, g.endOffset);
    return !r.toString().replace(/\n$/, "") && !r.cloneContents().querySelector?.("[data-o]");
  };
  d.addEventListener("keydown", (e) => {
    const n = e.target.closest?.(".ed");
    if (!n || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    const list = all(), i = list.indexOf(n), to = (k, end) => { const t = list[k]; if (t) { e.preventDefault(); caret(t, end); } };
    if (e.key === "Tab") { e.preventDefault(); if (n.closest("td")) to(i + (e.shiftKey ? -1 : 1), true); else d.execCommand("insertText", false, "\t"); return; }
    if (e.shiftKey) return;
    if (e.key === "ArrowLeft" && edge(n, true)) to(i - 1, true);
    else if (e.key === "ArrowRight" && edge(n, false)) to(i + 1, false);
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      const s = w.getSelection(); if (!s.rangeCount) return;
      const g = s.getRangeAt(0), c = g.getClientRects()[0] ?? n.getBoundingClientRect(), r = n.getBoundingClientRect(), up = e.key === "ArrowUp", h = c.height || 18;
      if (n.textContent && (up ? c.top - r.top > h * 0.8 : r.bottom - c.bottom > h * 0.8)) return;
      const t = list[i + (up ? -1 : 1)]; if (!t) return;
      e.preventDefault(); t.focus({ preventScroll: true }); t.scrollIntoView({ block: "nearest" });
      const q = t.getBoundingClientRect(), p = d.caretPositionFromPoint?.(Math.min(Math.max(c.left, q.left + 1), q.right - 1), up ? q.bottom - Math.min(8, q.height / 2) : q.top + Math.min(8, q.height / 2)) ;
      if (p && t.contains(p.offsetNode)) s.collapse(p.offsetNode, p.offset); else caret(t, up);
    } else if (e.key === "Backspace" && edge(n, true)) {
      // 문단 맨 앞에서 지우기: 앞 문단 끝에 잇는다(같은 칸·글상자 안에서만). 빈 문단은 저장할 때 없어진다.
      const prev = list[i - 1];
      if (!prev || prev.dataset.g !== n.dataset.g || n.querySelector("[data-o]")) return;
      e.preventDefault();
      const t = readPara(n).join("");
      w.getSelection().selectAllChildren(n); if (t) d.execCommand("delete");
      n.dataset.j = prev.dataset.e; n.classList.add("gone");   // j: 앞 문단에 이은 자리(되돌리기·다시 하기로 비고 차는 것을 따라간다)
      caret(prev, true);
      if (t) { const g = w.getSelection().getRangeAt(0).cloneRange(); d.execCommand("insertText", false, t); void g; for (let k = 0; k < [...t].length; k++) w.getSelection().modify("move", "backward", "character"); }
      n.dispatchEvent(new w.Event("input", { bubbles: true }));
    }
  });
  d.addEventListener("input", (e) => { const n = e.target.closest?.(".ed"); if (n && n.textContent.trim()) n.classList.remove("gone"); for (const j of d.querySelectorAll("[data-j]")) j.classList.toggle("gone", !j.textContent.replace(/\n/g, "")); });
  d.addEventListener("dragstart", (e) => e.preventDefault());   // 글자를 끌어 다른 문단에 떨어뜨리면 구조가 섞인다
  d.addEventListener("drop", (e) => e.preventDefault());
}

const PAPER_CSS = `
  .sheet p.ed, .ed { margin: 0; min-height: 1.55em; white-space: pre-wrap; word-break: break-word; border-radius: 4px; outline: none; transition: background-color .12s; }
  .ed:hover { background: rgba(0, 122, 255, .06); } .ed:focus { background: rgba(0, 122, 255, .09); box-shadow: 0 0 0 1.5px rgba(0, 122, 255, .45); }
  .ed.gone { min-height: 0; height: 7px; overflow: hidden; background: repeating-linear-gradient(90deg, #ff3b30 0 6px, transparent 6px 11px) center / 100% 1px no-repeat; }
  .ob { user-select: none; } .ob img, .pic { max-width: 100%; vertical-align: bottom; } .chip { font-size: 11px; color: #6e6e73; background: #f2f2f7; border-radius: 5px; padding: 1px 6px; }
  .part { margin: 26px 0 8px; padding-top: 12px; border-top: 1px solid #e3e3e8; font-size: 12px; font-weight: 600; color: #8e8e93; } .part:first-child { margin-top: 0; padding-top: 0; border: 0; }
  .sheet table { margin: 6px 0; width: auto; max-width: 100%; } .sheet td { min-width: 28px; } td p.ed { min-height: 1.4em; }
  .tbox { border: 1px solid #d2d2d7; border-radius: 6px; padding: 8px 12px; margin: 6px 0; }
  .num { color: #6e6e73; user-select: none; float: left; margin-right: .5em; }
  .slide { padding: 20px 26px 16px 52px; } .slide p.ed:first-of-type { font-size: inherit; font-weight: inherit; }
`;
const style = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== false).map(([k, v]) => `${k}:${v}`).join(";");
/** 글자 조각 하나의 화면 모양 */
const span = (t, st) => { const s = style(st); return s ? `<span style="${esc(s)}">${esc(t)}</span>` : esc(t); };
const para = (id, inner, st = {}, before = "") => `${before}<p class="ed" contenteditable="plaintext-only" spellcheck="false" data-e="${id}"${style(st) ? ` style="${esc(style(st))}"` : ""}>${inner}${/\n(<\/span>)?$/.test(inner) ? "\n" : ""}</p>`;

// ───────── XML 문서(docx·pptx·hwpx·odt) 공통 ─────────
const L = (n) => n.localName;
const kids = (n, name) => [...n.children].filter((c) => c.localName === name);
const kid = (n, name) => n && [...n.children].find((c) => c.localName === name);
const at = (n, name) => { if (!n) return null; for (const a of n.attributes) if (a.localName === name) return a.value; return null; };
function parseXml(text) {
  const x = new DOMParser().parseFromString(text, "application/xml");
  if (x.getElementsByTagName("parsererror").length) throw new Error("문서 안의 내용을 읽을 수 없습니다.");
  return x;
}
function writeXml(x, src) {
  let s = new XMLSerializer().serializeToString(x);
  const decl = /^\s*(<\?xml[^>]*\?>)/.exec(src)?.[1];
  s = s.replace(/^\s*<\?xml[^>]*\?>\s*/, "");
  parseXml(s);   // 다시 읽히는지 확인하고 내보낸다
  return utf8((decl ? decl.replace(/encoding=(["'])[^"']*\1/i, 'encoding="UTF-8"') + "\r\n" : "") + s);
}

/**
 * 문단 하나의 글자를 새 내용으로 바꾼다. parts는 문단을 차례로 훑은 조각들: { t: 글자, set(글자) }, { ch: "\t"나 "\n", el }(탭·줄바꿈 표시), { o: 번호, el }(그림 등).
 * 남은 글자는 원래 조각(서식)에 그대로 두고, 새 글자는 바로 앞 글자의 서식을 따른다.
 */
function applyPara(fmt, p, parts, tokens) {
  const own = [], a = [];   // own: 낱글자 → 조각 번호
  const word = (q) => q.t !== undefined;
  parts.forEach((q, i) => { for (const c of word(q) ? q.t : [q.ch ?? OBJ(q.o)]) { a.push(c); own.push(i); } });
  const text = parts.map((q) => (word(q) ? "" : null)), dead = new Set();
  const extra = [];   // 덩어리 바로 뒤(또는 빈 문단)에 새로 만들어야 하는 조각: [앞 조각 번호, 글자]
  let last = -1;      // 방금 지난 조각
  for (const [op, v] of diff(a, tokens)) {
    if (op !== "ins") {
      const i = own[v]; last = i;
      if (!word(parts[i])) { if (op === "del" && parts[i].ch) dead.add(i); }   // 그림 등은 지우지 않는다
      else if (op === "keep") text[i] += a[v];
      continue;
    }
    if (v.startsWith("\uE000obj")) continue;   // 복사된 덩어리는 글자가 아니므로 넣지 않는다
    // 지난 조각이 글자면 거기에, 덩어리면 바로 뒤 글자 조각에, 그것도 없으면 새 조각에
    const i = last >= 0 && word(parts[last]) ? last : parts[last + 1] && word(parts[last + 1]) ? last + 1 : -1;
    if (i >= 0) { text[i] += v; continue; }
    const e = extra.find((x) => x[0] === last);
    if (e) e[1] += v; else extra.push([last, v]);
  }
  for (const [i, t] of extra) fmt.addText(p, i >= 0 ? parts[i] : null, t, parts[0]);
  parts.forEach((q, i) => { if (word(q)) { if (text[i] !== q.t) q.set(text[i]); } else if (dead.has(i)) q.el.remove(); });
}
/** 문단 안의 "\n"마다 문단을 나눈다. 속성(props)은 양쪽에 모두 남긴다. */
function splitPara(p, fmt) {
  const d = p.ownerDocument, made = [p];
  for (let guard = 0; guard < 5000; guard++) {
    const q = made[made.length - 1], tw = d.createTreeWalker(q, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (fmt.isText(n) && n.data.includes("\n") && fmt.paraOf(n) === q ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
    const tn = tw.nextNode();
    if (!tn) break;
    const i = tn.data.indexOf("\n");
    let right = d.createTextNode(tn.data.slice(i + 1)), node = tn;
    tn.data = tn.data.slice(0, i);
    while (node !== q) {
      const up = node.parentNode, c = up.cloneNode(false);
      for (const k of [...up.children]) if (fmt.props.includes(L(k)) && k !== node) { c.append(k.cloneNode(true)); }
      c.append(right);
      while (node.nextSibling) { if (fmt.tail?.includes(L(node.nextSibling) ?? "")) { c.append(node.nextSibling); continue; } c.append(node.nextSibling); }
      right = c; node = up;
    }
    q.after(right); fmt.onSplit?.(q, right);
    made.push(right);
  }
  return made;
}

async function xmlDoc(bytes, F) {
  const zip = openZip(bytes);
  if (F.check) await F.check(zip);
  const parts = await F.parts(zip);
  if (!parts.length) throw new Error("본문을 찾을 수 없습니다.");
  const ctx = await F.context(zip, parts);
  let html = "", id = 0;
  const first = new Map(), group = [];   // 문단 번호 → 처음 내용, 들어 있는 칸(같은 칸 안에서만 문단을 이을 수 있다)
  for (const part of parts) {
    part.src = await zip.text(part.name);
    const x = parseXml(part.src);
    // 문단 번호는 훑는 차례로 미리 매긴다(그리는 차례와 상관없이 되돌려 쓸 때 같은 문단을 찾게)
    const no = new Map(), box = new Map();
    part.from = id; F.walk(x, (p) => { const b = F.group?.(p) ?? p.parentNode; if (!box.has(b)) box.set(b, part.from + "/" + box.size); group.push(box.get(b)); no.set(p, id++); });
    const r = F.render(x, ctx, part, (p) => no.get(p));
    if (part.optional && !r.replace(/<[^>]*>/g, "").trim()) { part.skip = true; continue; }
    html += (part.label ? `<div class="part">${esc(part.label)}</div>` : "") + r;
  }
  return {
    kind: "paper", css: PAPER_CSS + (F.css ?? ""), hint: HINT + (F.hint ? " " + F.hint : ""),
    html: `<div class="sheet">${html}</div>`,
    start(d) { begin(d, first, group); },
    async save(d) {
      const { now, join } = changes(d, first), out = new Map(), note = leftNote(now, first);
      for (const part of parts) {
        const x = parseXml(part.src), list = [];
        F.walk(x, (p) => list.push(p));
        let touched = false;
        if (part.skip) continue;
        // 앞 문단에 이은 문단: 속 내용을 서식·책갈피째 옮긴다(뒤에서부터 해야 잇달아 이은 것도 맞는다)
        for (let i = list.length - 1; i >= 0; i--) { const to = join.get(part.from + i); if (to === undefined) continue; const p = list[i], t = list[to - part.from]; F.changed?.(p, x); F.merge(t, p); F.drop ? F.drop(p) : p.remove(); list[i] = null; }
        list.forEach((p, i) => {
          const c = p && now.get(part.from + i);
          if (!c) return;
          touched = true;
          applyPara(F, p, F.pieces(p), c);
          for (const q of c.includes("\n") ? splitPara(p, F) : [p]) F.finish?.(q);
          F.changed?.(p, x);
        });
        if (touched) out.set(part.name, writeXml(x, part.src));
      }
      if (out.size && zip.has("Preview/PrvText.txt")) out.set("Preview/PrvText.txt", utf8(summary(d)));
      return { bytes: await zip.build(out), note };
    },
  };
}
/** 화면에 보이는 그림·수식·각주 등을 지우거나 차례를 바꿨으면 알려 준다(문서에는 그대로 남는다). 보이지 않는 표시(구역 정의·책갈피)는 세지 않는다. */
function leftNote(now, first) {
  for (const [id, t] of now) {
    const was = first.get(id).filter((x) => first.seen.has(id + x)), still = new Set(t), kept = t.filter((x) => first.seen.has(id + x));
    if (was.some((x) => !still.has(x)) || !same([...new Set(kept)], was.filter((x) => still.has(x)))) return "그림·수식·각주 등은 지우거나 옮길 수 없어 원래 자리에 그대로 남겼습니다. 글자만 고칠 수 있습니다.";
  }
}
function begin(d, first, group) { first.seen = new Set(); for (const n of d.querySelectorAll(".ed")) { for (const c of n.querySelectorAll("[data-o]:not(.ohg)")) if (c.textContent || c.querySelector("img")) first.seen.add(n.dataset.e + OBJ(c.dataset.o)); first.set(+n.dataset.e, readPara(n)); n.dataset.g = group[+n.dataset.e]; } wireParagraphs(d); }
/** 바뀐 문단들. now: 번호 → 새 내용, join: 없어진 문단 → 이어 붙인 앞 문단 */
function changes(d, first) {
  const now = new Map(), join = new Map(), cur = new Map();
  for (const n of d.querySelectorAll(".ed")) { const id = +n.dataset.e, t = readPara(n); cur.set(id, t); if (n.dataset.j !== undefined && n.classList.contains("gone") && !t.length) join.set(id, +n.dataset.j); else if (!same(t, first.get(id))) now.set(id, t); }
  for (const [id, to] of join) { now.delete(id); if (!join.has(to)) now.set(to, cur.get(to)); }
  return { now, join };
}
/** 한글 문서에 딸린 '미리 보기 글'을 새 내용으로 */
const summary = (d) => [...d.querySelectorAll(".ed:not(.gone)")].map((n) => n.textContent).join("\r\n").slice(0, 1000);
/** 문단을 문서 차례대로 훑는다(그릴 때와 되돌려 쓸 때 같은 차례라 번호가 맞는다). */
function walkParas(root, F, f) {
  const go = (n) => { for (const c of n.children) { if (F.skip?.(c)) continue; if (F.isPara(c)) f(c); go(c); } };
  go(root.documentElement ?? root);
}

const EMU = 9525;
const mimeOf = (n) => ({ png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", svg: "image/svg+xml", webp: "image/webp" })[n.split(".").pop().toLowerCase()];
function dataUrl(b, type) { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return `data:${type};base64,${btoa(s)}`; }
/** 문서 안 그림들을 data 주소로(너무 크면 자리만 보여 준다) */
async function loadPics(zip, names) {
  const m = new Map(); let sum = 0;
  for (const n of names) { const type = mimeOf(n); if (!type || !zip.has(n)) continue; const b = await zip.bytes(n); sum += b.length; if (sum > 40e6) break; m.set(n, dataUrl(b, type)); }
  return m;
}
async function rels(zip, part) {
  const n = part.replace(/([^/]+)$/, "_rels/$1.rels"), m = new Map();
  if (!zip.has(n)) return m;
  const dir = part.replace(/[^/]+$/, "");
  for (const r of parseXml(await zip.text(n)).documentElement.children) {
    let t = r.getAttribute("Target") ?? "";
    if (r.getAttribute("TargetMode") === "External") continue;
    t = t.startsWith("/") ? t.slice(1) : dir + t;
    const seg = []; for (const s of t.split("/")) s === ".." ? seg.pop() : s !== "." && seg.push(s);
    m.set(r.getAttribute("Id"), seg.join("/"));
  }
  return m;
}
const byNo = (a, b) => parseInt(a.match(/\d+/g)?.pop() ?? 0) - parseInt(b.match(/\d+/g)?.pop() ?? 0);
const chip = (o, t) => `<span class="ob chip" contenteditable="false" data-o="${o}">${esc(t)}</span>`;
const glyph = (o, t) => `<span class="ob" contenteditable="false" data-o="${o}">${t}</span>`;

// ───────── Word ─────────
const DOCX = {
  props: ["pPr", "rPr"],
  isPara: (n) => L(n) === "p" && /wordprocessingml/.test(n.namespaceURI),
  skip: (n) => ["Fallback", "pPr", "rPr", "sectPr", "del", "moveFrom"].includes(L(n)),
  isText: (n) => L(n.parentNode) === "t",
  paraOf(n) { while (n && !this.isPara(n)) n = n.parentNode; return n; },
  walk(x, f) { walkParas(x, this, f); },
  async parts(zip) {
    const main = ["word/document.xml", ...zip.names.filter((n) => /^word\/document\d+\.xml$/.test(n))].find((n) => zip.has(n));
    if (!main) return [];
    const pick = (re, label) => zip.names.filter((n) => re.test(n)).sort(byNo).map((name) => ({ name, label, optional: true }));
    return [{ name: main }, ...pick(/^word\/header\d*\.xml$/, "머리말"), ...pick(/^word\/footer\d*\.xml$/, "꼬리말"), ...pick(/^word\/footnotes\.xml$/, "각주"), ...pick(/^word\/endnotes\.xml$/, "미주")];
  },
  async context(zip, parts) {
    const c = { styles: new Map(), nums: new Map(), rels: new Map(), counts: {} };
    for (const p of parts) c.rels.set(p.name, await rels(zip, p.name));
    c.pics = await loadPics(zip, new Set([...c.rels.values()].flatMap((m) => [...m.values()]).filter((n) => /\/media\//.test(n))));
    if (zip.has("word/styles.xml")) {
      const x = parseXml(await zip.text("word/styles.xml")), raw = new Map();
      for (const s of kids(x.documentElement, "style")) raw.set(at(s, "styleId"), s);
      const get = (id, n = 0) => {
        const s = raw.get(id); if (!s || n > 12) return {};
        const base = kid(s, "basedOn");
        return { ...(base ? get(at(base, "val"), n + 1) : {}), ...DOCX.run(kid(s, "rPr")), ...DOCX.par(kid(s, "pPr")) };
      };
      const def = kid(x.documentElement, "docDefaults");
      c.base = { "font-size": "10pt", ...DOCX.run(kid(kid(def, "rPrDefault"), "rPr")) };
      for (const [id, s] of raw) { c.styles.set(id, get(id)); if (at(s, "type") === "paragraph" && at(s, "default") === "1") c.normal = get(id); }
    }
    if (zip.has("word/numbering.xml")) {
      const x = parseXml(await zip.text("word/numbering.xml")).documentElement, abs = new Map();
      for (const a of kids(x, "abstractNum")) abs.set(at(a, "abstractNumId"), new Map(kids(a, "lvl").map((l) => [at(l, "ilvl"), { fmt: at(kid(l, "numFmt"), "val"), text: at(kid(l, "lvlText"), "val") ?? "", start: +(at(kid(l, "start"), "val") ?? 1) }])));
      for (const n of kids(x, "num")) c.nums.set(at(n, "numId"), abs.get(at(kid(n, "abstractNumId"), "val")));
    }
    return c;
  },
  run(pr) {
    if (!pr) return {};
    const on = (n) => { const k = kid(pr, n); return k ? !/^(0|false|none|off)$/.test(at(k, "val") ?? "1") : undefined; }, o = {};
    const b = on("b"), i = on("i"), u = on("u"), s = on("strike"), sz = kid(pr, "sz"), col = at(kid(pr, "color"), "val"), hl = at(kid(pr, "highlight"), "val"), v = at(kid(pr, "vertAlign"), "val");
    if (b !== undefined) o["font-weight"] = b ? "bold" : "normal";
    if (i !== undefined) o["font-style"] = i ? "italic" : "normal";
    if (u || s) o["text-decoration"] = [u && "underline", s && "line-through"].filter(Boolean).join(" ");
    if (sz) o["font-size"] = +at(sz, "val") / 2 + "pt";
    if (/^[0-9a-f]{6}$/i.test(col ?? "")) o.color = "#" + col;
    if (hl && hl !== "none") o.background = hl.replace("dark", "").toLowerCase();
    if (v === "superscript") o["vertical-align"] = "super"; else if (v === "subscript") o["vertical-align"] = "sub";
    if (on("vanish")) o.opacity = ".4";
    return o;
  },
  par(pr) {
    if (!pr) return {};
    const o = {}, j = at(kid(pr, "jc"), "val"), ind = kid(pr, "ind"), num = kid(pr, "numPr"), sp = kid(pr, "spacing");
    if (j) o["text-align"] = { center: "center", right: "right", end: "right", both: "justify", distribute: "justify" }[j] ?? "left";
    const l = +(at(ind, "left") ?? at(ind, "start") ?? 0), h = +(at(ind, "firstLine") ?? 0);
    if (l > 0) o["margin-left"] = Math.min(l / 20, 300) + "pt"; if (h > 0) o["text-indent"] = Math.min(h / 20, 120) + "pt";
    if (sp) { const b = +(at(sp, "before") ?? 0), a = +(at(sp, "after") ?? 0); if (b) o["margin-top"] = b / 20 + "pt"; if (a) o["margin-bottom"] = a / 20 + "pt"; }
    if (num) o._num = [at(kid(num, "numId"), "val"), at(kid(num, "ilvl"), "val") ?? "0"];
    return o;
  },
  pieces(p) {
    const out = []; let o = 0;
    const go = (n, r) => {
      for (const c of n.children) {
        const k = L(c);
        if (["pPr", "rPr", "del", "moveFrom", "instrText", "delText", "fldChar", "bookmarkStart", "bookmarkEnd", "proofErr", "lastRenderedPageBreak"].includes(k)) continue;
        if (k === "t") out.push({ t: c.textContent.replace(/[\r\n]/g, " "), el: c, r, set: (t) => { c.textContent = t; c.setAttribute("xml:space", "preserve"); } });
        else if (k === "r") go(c, c);
        else if (["hyperlink", "ins", "moveTo", "sdt", "sdtContent", "smartTag", "fldSimple", "customXml", "dir", "bdo"].includes(k)) go(c, r);
        else if (k === "tab" || k === "ptab") out.push({ ch: "\t", el: c, r });
        else if (k === "cr" || (k === "br" && !/page|column/.test(at(c, "type") ?? ""))) out.push({ ch: "\n", el: c, r });
        else if (k === "noBreakHyphen" || k === "softHyphen") out.push({ ch: k === "softHyphen" ? "\u00ad" : "\u2011", el: c, r });
        else out.push({ o: o++, el: c, k, r });
      }
    };
    go(p, null);
    return out;
  },
  addText(p, after, t) {
    const d = p.ownerDocument, ns = p.namespaceURI, pre = p.prefix ? p.prefix + ":" : "";
    const tx = d.createElementNS(ns, pre + "t"); tx.textContent = t; tx.setAttribute("xml:space", "preserve");
    const r = d.createElementNS(ns, pre + "r");
    const src = after?.r ? kid(after.r, "rPr") : kid(kid(p, "pPr"), "rPr");
    if (src) { const c = src.cloneNode(true); if (!after?.r) { const n = d.createElementNS(ns, pre + "rPr"); n.append(...[...c.childNodes].filter((q) => !["ins", "del", "moveFrom", "moveTo", "rPrChange"].includes(q.localName))); r.append(n); } else r.append(c); }
    r.append(tx);
    if (!after) { const pr = kid(p, "pPr"); if (pr) pr.after(r); else p.prepend(r); return; }
    if (after.r) after.el.after(tx); else after.el.after(r);   // 같은 조각 안이면 그 서식을 그대로 쓴다
  },
  /** 고친 글 속 탭은 Word의 탭 표시로 바꾼다. */
  finish(p) {
    const d = p.ownerDocument;
    for (const t of [...p.getElementsByTagNameNS(p.namespaceURI, "t")]) {
      if (!t.textContent.includes("\t") || DOCX.paraOf(t) !== p) continue;
      const seg = t.textContent.split("\t"); let ref = t; t.textContent = seg[0];
      for (const s of seg.slice(1)) { const tab = d.createElementNS(p.namespaceURI, (p.prefix ? p.prefix + ":" : "") + "tab"), n = t.cloneNode(false); n.textContent = s; ref.after(tab, n); ref = n; }
    }
  },
  onSplit(a, b) {
    kid(kid(a, "pPr"), "sectPr")?.remove();                       // 구역 나누기는 마지막 문단에만
    const br = kid(kid(b, "pPr"), "pageBreakBefore"); br?.remove();
    for (const q of [...b.attributes]) if (/^(paraId|textId)$/.test(q.localName)) b.removeAttributeNode(q);
  },
  /** 글상자는 같은 내용이 두 벌(새 방식·옛 방식) 들어 있다: 고친 쪽만 남긴다. */
  changed(p) { for (let n = p.parentNode; n; n = n.parentNode) { if (L(n) === "AlternateContent") kids(n, "Fallback").forEach((f) => f.remove()); if (L(n) === "sdt") kid(kid(n, "sdtPr"), "dataBinding")?.remove(); } },   // 다른 곳의 값과 묶인 칸은 묶음을 푼다(안 풀면 열 때 옛 값으로 돌아간다)
  merge(a, b) {
    const sec = kid(kid(b, "pPr"), "sectPr");
    if (sec) { let pr = kid(a, "pPr"); if (!pr) { pr = a.ownerDocument.createElementNS(a.namespaceURI, (a.prefix ? a.prefix + ":" : "") + "pPr"); a.prepend(pr); } kid(pr, "sectPr")?.remove(); const ch = kid(pr, "pPrChange"); ch ? ch.before(sec) : pr.append(sec); }
    for (const c of [...b.childNodes]) if (L(c) !== "pPr") a.append(c);
  },
  render(x, ctx, part, next) {
    const rel = ctx.rels.get(part.name);
    const pic = (el) => {
      const b = [...el.getElementsByTagName("*")].find((n) => L(n) === "blip" || L(n) === "imagedata"), src = b && ctx.pics.get(rel.get(at(b, "embed") ?? at(b, "id")));
      const ext = [...el.getElementsByTagName("*")].find((n) => L(n) === "extent"), w = ext && Math.round(+at(ext, "cx") / EMU);
      return src ? `<img src="${src}"${w ? ` style="width:${Math.min(w, 740)}px"` : ""} alt="">` : "";
    };
    const block = (n) => {
      let h = "";
      for (const c of n.children) {
        if (DOCX.skip(c)) continue;
        if (DOCX.isPara(c)) h += one(c);
        else if (L(c) === "tbl") h += `<table>${rows(c)}</table>`;
        else if (c.children.length) h += block(c);
      }
      return h;
    };
    const rows = (t) => { let h = ""; for (const r of deep(t, "tr")) { h += "<tr>"; for (const c of deep(r, "tc")) { const pr = kid(c, "tcPr"), sp = at(kid(pr, "gridSpan"), "val"), vm = kid(pr, "vMerge"), cont = vm && at(vm, "val") !== "restart", fill = at(kid(pr, "shd"), "fill"); h += `<td${sp > 1 ? ` colspan="${+sp}"` : ""} style="${cont ? "border-top-color:transparent;" : ""}${/^[0-9a-f]{6}$/i.test(fill ?? "") ? `background:#${fill}` : ""}">${block(c)}</td>`; } h += "</tr>"; } return h; };
    // 표 안을 내려가되 안쪽 표는 넘지 않는다(sdt로 싸인 줄·칸도 찾는다)
    const deep = (n, name) => [...n.children].flatMap((c) => (L(c) === name ? [c] : ["sdt", "sdtContent", "customXml", "ins"].includes(L(c)) ? deep(c, name) : []));
    const one = (p) => {
      const id = next(p), pr = kid(p, "pPr"), sid = at(kid(pr, "pStyle"), "val"), st = { ...ctx.base, ...ctx.normal, ...(sid ? ctx.styles.get(sid) : {}), ...DOCX.par(pr) };
      const num = st._num; delete st._num;
      const note = [];
      const inner = DOCX.pieces(p).map((q) => {
        const rs = kid(q.r && kid(q.r, "rPr"), "rStyle"), s = { ...(rs ? ctx.styles.get(at(rs, "val")) : {}), ...DOCX.run(q.r && kid(q.r, "rPr")) }; delete s._num;
        if (q.o === undefined) return span(q.t ?? q.ch, s);
        if (q.k === "br") return chip(q.o, "쪽 나눔");
        if (q.k === "oMath" || q.k === "oMathPara") return chip(q.o, "수식 " + q.el.textContent.slice(0, 40));
        if (["footnoteReference", "endnoteReference"].includes(q.k)) return chip(q.o, "주 " + (at(q.el, "id") ?? ""));
        const im = pic(q.el);
        const box = [...q.el.getElementsByTagName("*")].filter((n) => L(n) === "txbxContent" && !inside(n, "Fallback", q.el) && !inside(n, "txbxContent", q.el));
        for (const b of box) note.push(b);
        return im ? glyph(q.o, im) : box.length ? chip(q.o, "글상자") : ["drawing", "pict", "object", "AlternateContent"].includes(q.k) ? chip(q.o, "그림") : glyph(q.o, q.k === "sym" ? "□" : "");
      }).join("");
      let mark = "";
      if (num && num[0] !== "0" && inner) {
        const lv = ctx.nums.get(num[0]), l = lv?.get(num[1]);
        if (l) {
          const cn = (ctx.counts[num[0]] ??= {}), i = +num[1];
          cn[i] = (cn[i] ?? l.start - 1) + 1; for (const k of Object.keys(cn)) if (+k > i) delete cn[k];
          const f = (n, fm) => ({ lowerLetter: () => String.fromCharCode(96 + ((n - 1) % 26) + 1), upperLetter: () => String.fromCharCode(64 + ((n - 1) % 26) + 1), ganada: () => "가나다라마바사아자차카타파하"[(n - 1) % 14], decimalEnclosedCircle: () => String.fromCodePoint(0x2460 + ((n - 1) % 20)) })[fm]?.() ?? n;
          mark = l.fmt === "bullet" ? "•" : l.text.replace(/%(\d)/g, (_, k) => f(cn[k - 1] ?? 1, lv.get(String(k - 1))?.fmt));
        }
      }
      return para(id, inner, st, mark ? `<span class="num">${esc(mark)}</span>` : "") + note.map((b) => `<div class="tbox">${block(b)}</div>`).join("");
    };
    return block(x.documentElement);
  },
};
const inside = (n, name, stop) => { for (let u = n.parentNode; u && u !== stop.parentNode; u = u.parentNode) if (L(u) === name) return true; return false; };

// ───────── PowerPoint ─────────
const PPTX = {
  props: ["pPr", "rPr"], tail: ["endParaRPr"],
  hint: "그림과 배치는 그대로 두고 글자만 고칩니다.",
  isPara: (n) => L(n) === "p" && /drawingml/.test(n.namespaceURI),
  skip: (n) => ["Fallback", "pPr", "rPr"].includes(L(n)),
  isText: (n) => L(n.parentNode) === "t",
  paraOf(n) { while (n && !this.isPara(n)) n = n.parentNode; return n; },
  walk(x, f) { walkParas(x, this, f); },
  async parts(zip) {
    const slides = zip.names.filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort(byNo);
    // 실제 순서(발표 차례)로 늘어놓는다
    let order = slides;
    try {
      const x = parseXml(await zip.text("ppt/presentation.xml")), m = await rels(zip, "ppt/presentation.xml");
      const l = [...x.getElementsByTagName("*")].filter((n) => L(n) === "sldId").map((n) => m.get([...n.attributes].find((a) => a.localName === "id" && a.namespaceURI)?.value)).filter((n) => slides.includes(n));
      if (l.length === slides.length) order = l;
    } catch {}
    const out = [];
    for (const [i, name] of order.entries()) {
      out.push({ name, no: i + 1 });
      const n = [...(await rels(zip, name)).values()].find((v) => /notesSlides\/notesSlide\d+\.xml$/.test(v));
      if (n && zip.has(n)) out.push({ name: n, notes: true, label: `${i + 1}번 슬라이드 노트`, optional: true });
    }
    return out;
  },
  async context(zip, parts) {
    const c = { rels: new Map() };
    for (const p of parts) c.rels.set(p.name, await rels(zip, p.name));
    c.pics = await loadPics(zip, new Set([...c.rels.values()].flatMap((m) => [...m.values()]).filter((n) => /\/media\//.test(n))));
    return c;
  },
  run(pr) {
    if (!pr) return {};
    const o = {}, col = at(kid(kid(pr, "solidFill"), "srgbClr"), "val");
    if (at(pr, "b") === "1") o["font-weight"] = "bold"; if (at(pr, "i") === "1") o["font-style"] = "italic";
    if (at(pr, "u") && at(pr, "u") !== "none") o["text-decoration"] = "underline";
    if (at(pr, "sz")) o["font-size"] = Math.max(9, Math.min(34, at(pr, "sz") / 100 * 0.8)) + "pt";
    if (col && !/^f[a-f]f[a-f]f[a-f]$/i.test(col)) o.color = "#" + col;   // 흰 글자는 흰 바탕에서 안 보이므로 뺀다
    return o;
  },
  pieces(p) {
    const out = []; let o = 0;
    for (const r of p.children) {
      if (L(r) === "r" || L(r) === "fld") { const t = kid(r, "t"); if (t) { if (L(r) === "fld") out.push({ o: o++, el: r, k: "fld", r }); else out.push({ t: t.textContent.replace(/[\r\n\v]/g, " "), el: t, r, set: (s) => (t.textContent = s) }); } }
      else if (L(r) === "br") out.push({ ch: "\n", el: r, r });
      else if (!["pPr", "endParaRPr"].includes(L(r))) out.push({ o: o++, el: r, k: L(r), r });
    }
    return out;
  },
  addText(p, after, t) {
    const d = p.ownerDocument, ns = p.namespaceURI, pre = p.prefix ? p.prefix + ":" : "";
    const r = d.createElementNS(ns, pre + "r"), tx = d.createElementNS(ns, pre + "t"), src = after ? kid(after.el, "rPr") : kid(p, "endParaRPr");
    if (src) { const c = d.createElementNS(ns, pre + "rPr"); for (const a of src.attributes) c.setAttribute(a.name, a.value); c.append(...[...src.childNodes].map((n) => n.cloneNode(true))); r.append(c); }
    tx.textContent = t; r.append(tx);
    if (after) return after.el.after(r);
    const pr = kid(p, "pPr"); if (pr) pr.after(r); else p.prepend(r);
  },
  merge(a, b) { const end = kid(a, "endParaRPr"); for (const c of [...b.children]) if (!["pPr", "endParaRPr"].includes(L(c))) end ? end.before(c) : a.append(c); },
  render(x, ctx, part, next) {
    const rel = ctx.rels.get(part.name);
    const one = (p, st) => {
      const id = next(p), al = at(kid(p, "pPr"), "algn"), lv = +(at(kid(p, "pPr"), "lvl") ?? 0);
      return para(id, PPTX.pieces(p).map((q) => (q.o === undefined ? span(q.t ?? q.ch, PPTX.run(kid(q.r, "rPr"))) : chip(q.o, q.k === "fld" ? q.el.textContent || "자동" : "수식"))).join(""), { ...st, "text-align": { ctr: "center", r: "right", just: "justify" }[al], "margin-left": lv ? lv * 20 + "px" : "" });
    };
    const block = (n, st = {}) => {
      let h = "";
      for (const c of n.children) {
        if (PPTX.skip(c)) continue;
        if (PPTX.isPara(c)) h += one(c, st);
        else if (L(c) === "tbl") h += `<table>${kids(c, "tr").map((r) => `<tr>${kids(r, "tc").map((t) => (at(t, "hMerge") === "1" ? `<td hidden>${block(t)}</td>` : `<td${at(t, "gridSpan") > 1 ? ` colspan="${+at(t, "gridSpan")}"` : ""}>${block(t)}</td>`)).join("")}</tr>`).join("")}</table>`;
        else if (L(c) === "sp") {
          const ph = [...c.getElementsByTagName("*")].find((q) => L(q) === "ph"), t = at(ph, "type");
          const inner = block(c, /title/i.test(t ?? "") ? { "font-size": "20pt", "font-weight": "600" } : {});
          if (inner) h += `<div class="tbox">${inner}</div>`;
        } else if (L(c) === "pic") { const b = [...c.getElementsByTagName("*")].find((q) => L(q) === "blip"), src = b && ctx.pics.get(rel.get(at(b, "embed"))); if (src) h += `<img class="pic" src="${src}" style="max-height:220px" alt="">`; h += block(c); }
        else if (c.children.length) h += block(c, st);
      }
      return h;
    };
    const h = block(x.documentElement);
    return part.notes ? h : `<section class="slide"><span class="no">${part.no}</span>${h || `<p class="dim">(글자 없음)</p>`}</section>`;
  },
};

// ───────── 한글 새 형식(hwpx) ─────────
const HWPX = {
  props: [], hint: "표와 그림은 그대로 두고 글자만 고칩니다.",
  isPara: (n) => L(n) === "p" && /paragraph/.test(n.namespaceURI),
  skip: (n) => ["deleteBegin"].includes(L(n)),
  isText: (n) => { for (let u = n.parentNode; u && L(u) !== "run"; u = u.parentNode) if (L(u) === "t") return true; return false; },
  paraOf(n) { while (n && !this.isPara(n)) n = n.parentNode; return n; },
  walk(x, f) { walkParas(x, this, f); },
  async check(zip) { if (zip.has("META-INF/manifest.xml") && /encryption-data/.test(await zip.text("META-INF/manifest.xml"))) throw new Error("암호로 보호된 한글 문서입니다."); },
  async parts(zip) { return zip.names.filter((n) => /^Contents\/section\d+\.xml$/i.test(n)).sort(byNo).map((name) => ({ name })); },
  async context(zip) {
    const c = { ch: new Map(), pr: new Map(), pics: new Map() };
    const head = zip.names.find((n) => /^Contents\/header\.xml$/i.test(n));
    if (head) for (const n of parseXml(await zip.text(head)).getElementsByTagName("*")) {
      if (L(n) === "charPr") {
        const u = kid(n, "underline"), s = kid(n, "strikeout"), col = at(n, "textColor");
        c.ch.set(at(n, "id"), { "font-size": +at(n, "height") / 100 + "pt", color: /^#[0-9a-f]{6}$/i.test(col ?? "") && col.toLowerCase() !== "#ffffff" ? col : "", "font-weight": kid(n, "bold") ? "bold" : "", "font-style": kid(n, "italic") ? "italic" : "", "text-decoration": [u && !/^NONE$/i.test(at(u, "type") ?? "") && "underline", s && !/^(NONE|3D)$/i.test(at(s, "shape") ?? "NONE") && "line-through"].filter(Boolean).join(" ") });
      } else if (L(n) === "paraPr") { const a = kid(n, "align") ?? [...n.getElementsByTagName("*")].find((q) => L(q) === "align"); c.pr.set(at(n, "id"), { "text-align": { CENTER: "center", RIGHT: "right", LEFT: "left", JUSTIFY: "justify", DISTRIBUTE: "justify" }[at(a, "horizontal")] }); }
    }
    const opf = zip.names.find((n) => /content\.hpf$/i.test(n));
    if (opf) {
      const items = new Map(); for (const n of parseXml(await zip.text(opf)).getElementsByTagName("*")) if (L(n) === "item") items.set(at(n, "id"), at(n, "href"));
      const m = await loadPics(zip, [...items.values()].filter((n) => /BinData\//i.test(n ?? "")));
      for (const [id, h] of items) if (m.has(h)) c.pics.set(id, m.get(h));
    }
    return c;
  },
  pieces(p) {
    const out = []; let o = 0;
    const text = (t, r) => {
      if (!t.childNodes.length) return void out.push({ t: "", el: t, r, set: (s) => (t.textContent = s) });
      for (const c of t.childNodes) {
        if (c.nodeType === 3) out.push({ t: c.data.replace(/[\r\n]/g, " "), el: c, r, set: (s) => (c.data = s) });
        else if (c.nodeType === 1) { const k = L(c); if (["insertBegin", "insertEnd", "deleteBegin", "deleteEnd", "markpenBegin", "markpenEnd", "titleMark"].includes(k)) continue; out.push(k === "tab" ? { ch: "\t", el: c, r } : k === "lineBreak" ? { ch: "\n", el: c, r } : k === "nbSpace" ? { ch: "\u00a0", el: c, r } : k === "fwSpace" ? { ch: "\u2007", el: c, r } : k === "hyphen" ? { ch: "\u2011", el: c, r } : { o: o++, el: c, k, r }); }
      }
    };
    for (const r of kids(p, "run")) for (const c of r.children) {
      const k = L(c);
      if (k === "t") text(c, r);
      else if (k === "ctrl") { const w = L(c.firstElementChild ?? c); if (w === "footNote" || w === "endNote") out.push({ o: o++, el: c, k: w, r }); }
      else if (k !== "secPr") out.push({ o: o++, el: c, k, r });
    }
    return out;
  },
  addText(p, after, t, first) {
    const d = p.ownerDocument, ns = p.namespaceURI, pre = p.prefix ? p.prefix + ":" : "";
    if (!after && first && L(first.el.parentNode) === "t") return first.el.before(d.createTextNode(t));
    if (after && L(after.el.parentNode) === "t") return after.el.after(d.createTextNode(t));
    const tx = d.createElementNS(ns, pre + "t"); tx.textContent = t;
    if (after) return after.el.after(tx);
    if (first) return first.el.before(tx);   // 그림·수식으로 시작하는 문단의 맨 앞
    let r = kids(p, "run").pop();
    if (!r) { r = d.createElementNS(ns, pre + "run"); r.setAttribute("charPrIDRef", "0"); p.prepend(r); }
    r.append(tx);
  },
  finish(p) {
    const d = p.ownerDocument, tw = d.createTreeWalker(p, NodeFilter.SHOW_TEXT), list = [];
    for (let n = tw.nextNode(); n; n = tw.nextNode()) if (n.data.includes("\t") && HWPX.isText(n) && HWPX.paraOf(n) === p) list.push(n);
    for (const n of list) { const seg = n.data.split("\t"); n.data = seg[0]; let ref = n; for (const s of seg.slice(1)) { const tab = d.createElementNS(p.namespaceURI, (p.prefix ? p.prefix + ":" : "") + "tab"); for (const [k, v] of [["width", "4000"], ["leader", "0"], ["type", "1"]]) tab.setAttribute(k, v); const x = d.createTextNode(s); ref.after(tab, x); ref = x; } }
    HWPX.dropLines(p);
  },
  /** 줄 배치 기억(linesegarray)을 지운다: 한글이 열면서 다시 계산한다. 남겨 두면 글자가 겹쳐 보인다. */
  dropLines(p) { kids(p, "linesegarray").forEach((n) => n.remove()); },
  changed(p) { for (let n = p; n; n = n.parentNode) if (n.nodeType === 1 && HWPX.isPara(n)) HWPX.dropLines(n); },
  onSplit(a, b) { b.setAttribute("pageBreak", "0"); b.setAttribute("columnBreak", "0"); },
  merge(a, b) { for (const c of kids(b, "run")) a.append(c); },
  render(x, ctx, part, next) {
    const block = (n) => {
      let h = "";
      for (const c of n.children) {
        if (HWPX.skip(c)) continue;
        if (HWPX.isPara(c)) h += one(c);
        else if (L(c) === "tbl") h += `<table>${kids(c, "tr").map((r) => `<tr>${kids(r, "tc").map((t) => { const s = kid(t, "cellSpan"); return `<td${at(s, "colSpan") > 1 ? ` colspan="${+at(s, "colSpan")}"` : ""}${at(s, "rowSpan") > 1 ? ` rowspan="${+at(s, "rowSpan")}"` : ""}>${block(t)}</td>`; }).join("")}</tr>`).join("")}</table>` + kids(c, "caption").map(block).join("");
        else if (c.children.length) { const b = block(c); h += b && ["rect", "ellipse", "drawText", "header", "footer", "footNote", "endNote"].includes(L(c)) && L(c) !== "drawText" ? `<div class="tbox">${b}</div>` : b; }
      }
      return h;
    };
    const one = (p) => {
      const id = next(p), st = { ...ctx.pr.get(at(p, "paraPrIDRef")) }, ob = [];
      const inner = HWPX.pieces(p).map((q) => {
        if (q.o === undefined) return span(q.t ?? q.ch, ctx.ch.get(at(q.r, "charPrIDRef")) ?? {});
        if (q.k === "pic") { const im = [...q.el.getElementsByTagName("*")].find((n) => L(n) === "img"), src = im && ctx.pics.get(at(im, "binaryItemIDRef")), sz = kid(q.el, "sz") ?? kid(q.el, "curSz"); return src ? glyph(q.o, `<img src="${src}" style="width:${Math.min(740, Math.round((+at(sz, "width") || 30000) / 75))}px" alt="">`) : chip(q.o, "그림"); }
        if (q.k === "equation") return chip(q.o, "수식 " + (kid(q.el, "script")?.textContent ?? "").slice(0, 50));
        return chip(q.o, { tbl: "표", rect: "글상자", line: "선", container: "묶음", ole: "개체", footNote: "각주", endNote: "미주" }[q.k] ?? "개체");
      }).join("");
      for (const r of kids(p, "run")) ob.push(block(r));
      return para(id, inner, st) + ob.join("");
    };
    return block(x.documentElement);
  },
};

// ───────── LibreOffice(odt·odp) ─────────
const ODF = {
  props: [],
  isPara: (n) => (L(n) === "p" || L(n) === "h") && /opendocument.*text/.test(n.namespaceURI),
  skip: (n) => ["tracked-changes", "annotation", "forms", "sequence-decls", "automatic-styles", "font-face-decls", "scripts", "settings"].includes(L(n)),
  isText: (n) => !!n.parentNode,
  paraOf(n) { while (n && !(n.nodeType === 1 && this.isPara(n))) n = n.parentNode; return n; },
  walk(x, f) { walkParas(x, this, f); },
  async parts() { return [{ name: "content.xml" }]; },
  async check(zip) { if (!zip.has("content.xml")) throw new Error("본문을 찾을 수 없습니다."); if (zip.has("META-INF/manifest.xml") && /encryption-data/.test(await zip.text("META-INF/manifest.xml"))) throw new Error("암호로 보호된 문서입니다."); },
  async context(zip) { return { st: new Map(), pics: await loadPics(zip, zip.names.filter((n) => /^Pictures\//.test(n))) }; },
  pieces(p) {
    const out = []; let o = 0;
    const go = (n) => { for (const c of n.childNodes) {
      if (c.nodeType === 3) out.push({ t: c.data.replace(/[\r\n\t]+/g, " "), el: c, set: (s) => (c.data = s) });
      else if (c.nodeType === 1) { const k = L(c); if (k === "span" || k === "a") go(c); else if (/^(bookmark|soft-page|change|reference-mark)/.test(k)) continue; else if (k === "tab") out.push({ ch: "\t", el: c }); else if (k === "line-break") out.push({ ch: "\n", el: c });
        else if (k === "s") out.push({ t: " ".repeat(+(at(c, "c") ?? 1)), el: c, set: (s) => c.replaceWith(p.ownerDocument.createTextNode(s)) });
        else out.push({ o: o++, el: c, k }); }
    } };
    go(p); return out;
  },
  addText(p, after, t, first) { const n = p.ownerDocument.createTextNode(t); if (after) after.el.after(n); else if (first) first.el.before(n); else p.append(n); },
  /** 잇단 빈칸과 탭은 ODF 규칙대로 따로 적는다(그냥 두면 하나로 합쳐진다). */
  finish(p) {
    p.normalize();
    const d = p.ownerDocument, tw = d.createTreeWalker(p, NodeFilter.SHOW_TEXT), list = [];
    for (let n = tw.nextNode(); n; n = tw.nextNode()) if (ODF.paraOf(n) === p) list.push(n);
    const mk = (k) => d.createElementNS(p.namespaceURI, (p.prefix ? p.prefix + ":" : "") + k);
        // 문단 맨 앞과 맨 끝의 빈칸은 하나라도 따로 적어야 남는다
    const lead = list[0], tail = list.at(-1), first = lead && !lead.previousSibling && / /.test(lead.data[0] ?? ""), last = tail && !tail.nextSibling && tail.data.length > 1 && tail.data.endsWith(" ");
    const sp = (c) => { const x = mk("s"); x.setAttributeNS(p.namespaceURI, (p.prefix ? p.prefix + ":" : "") + "c", c); return x; };
    if (last) { const k = /( +)$/.exec(tail.data)[1].length; if (k < tail.data.length) { tail.data = tail.data.slice(0, -k); tail.after(sp(k)); } }
    if (first) { const k = /^( +)/.exec(lead.data)[1].length; lead.data = lead.data.slice(k); lead.before(sp(k)); }
    for (const n of list) { let ref = n; const seg = n.data.split(/(\t| {2,})/); n.data = seg[0]; for (const s of seg.slice(1)) { if (!s) continue; let x; if (s === "\t") x = [mk("tab")]; else if (/^ {2,}$/.test(s)) { const sp = mk("s"); sp.setAttributeNS(p.namespaceURI, (p.prefix ? p.prefix + ":" : "") + "c", s.length - 1); x = [d.createTextNode(" "), sp]; } else x = [d.createTextNode(s)]; ref.after(...x); ref = x[x.length - 1]; } }
  },
  onSplit(a, b) {
    for (const q of [...b.attributes]) if (q.localName === "id") b.removeAttributeNode(q);
    const li = a.parentNode; if (L(li) !== "list-item") return;   // 목록에서 나눈 문단은 새 항목이 된다
    const n = li.cloneNode(false); for (const q of [...n.attributes]) if (q.localName === "id" || q.localName === "start-value") n.removeAttributeNode(q);
    li.after(n); for (let c = b; c;) { const nx = c.nextSibling; n.append(c); c = nx; }
  },
  merge(a, b) { while (b.firstChild) a.append(b.firstChild); },
  group(p) { let n = p.parentNode; while (n && ["list-item", "list"].includes(L(n))) n = n.parentNode; return n; },
  drop(p) { let u = p.parentNode; p.remove(); while (u && ["list-item", "list"].includes(L(u)) && !u.children.length) { const q = u.parentNode; u.remove(); u = q; } },
  render(x, ctx, part, next) {
    let no = 0;
    const block = (n) => { let h = ""; for (const c of n.children) {
      if (ODF.skip(c)) continue;
      if (ODF.isPara(c)) h += one(c);
      else if (L(c) === "table") h += `<table>${[...c.getElementsByTagName("*")].filter((r) => L(r) === "table-row" && near(r, c)).map((r) => `<tr>${kids(r, "table-cell").map((t) => `<td${at(t, "number-columns-spanned") > 1 ? ` colspan="${+at(t, "number-columns-spanned")}"` : ""}>${block(t)}</td>`).join("")}</tr>`).join("")}</table>`;
      else if (L(c) === "page") h += `<section class="slide"><span class="no">${++no}</span>${block(c)}</section>`;
      else if (c.children.length) h += block(c);
    } return h; };
    const near = (r, t) => { for (let u = r.parentNode; u; u = u.parentNode) { if (u === t) return true; if (L(u) === "table") return false; } return false; };
    const one = (p) => {
      const id = next(p), sub = [];
      const inner = ODF.pieces(p).map((q) => {
        if (q.o === undefined) return esc(q.t ?? q.ch);
        const im = [...q.el.getElementsByTagName("*")].find((n) => L(n) === "image"), src = im && ctx.pics.get(at(im, "href"));
        if (q.k === "note") { sub.push(q.el); return chip(q.o, "주"); }
        if (src) return glyph(q.o, `<img src="${src}" alt="">`);
        if (q.el.children.length) sub.push(q.el);
        return chip(q.o, q.el.textContent.trim().slice(0, 20) || "개체");
      }).join("");
      const big = L(p) === "h" ? { "font-size": Math.max(13, 22 - 2 * +(at(p, "outline-level") ?? 1)) + "pt", "font-weight": "600" } : {};
      return para(id, inner, big) + sub.map((s) => { const b = block(s); return b ? `<div class="tbox">${b}</div>` : ""; }).join("");
    };
    return block(x.documentElement);
  },
};

// ───────── 한글(.hwp, 이진 5.0) ─────────
const T_ = { BIN: 18, CHAR: 21, PARA: 25, PH: 66, PT: 67, PCS: 68, PLS: 69, PRT: 70, CTRL: 71, LIST: 72, TABLE: 77, PIC: 85 };
const single = (c) => c === 0 || c === 10 || c === 13 || c >= 24;          // 한 자리만 차지하는 제어 글자. 나머지(<32)는 여덟 자리.
const extended = (c) => (c >= 1 && c <= 3) || c === 11 || c === 12 || (c >= 14 && c <= 18) || (c >= 21 && c <= 23);   // 따로 딸린 기록(CTRL_HEADER)이 있는 것
function records(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
  for (let i = 0; i + 4 <= b.length;) {
    const h = dv.getUint32(i, true); let n = h >>> 20; i += 4;
    if (n === 0xfff) { n = dv.getUint32(i, true); i += 4; }
    if (i + n > b.length) throw new Error("한글 문서의 본문을 끝까지 읽을 수 없습니다.");
    out.push({ tag: h & 0x3ff, level: (h >>> 10) & 0x3ff, data: b.slice(i, i + n) }); i += n;
  }
  return out;
}
function packRecords(list) {
  const out = new Uint8Array(list.reduce((a, r) => a + r.data.length + (r.data.length >= 0xfff ? 8 : 4), 0)), dv = new DataView(out.buffer);
  let i = 0;
  for (const r of list) {
    const n = r.data.length, big = n >= 0xfff;
    dv.setUint32(i, (r.tag | (r.level << 10) | ((big ? 0xfff : n) << 20)) >>> 0, true); i += 4;
    if (big) { dv.setUint32(i, n, true); i += 4; }
    out.set(r.data, i); i += n;
  }
  return out;
}
const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);

async function hwpDoc(bytes) {
  const cfb = openCfb(bytes);
  if (!cfb.has("FileHeader")) throw new Error("한글 97 이전 형식이라 고칠 수 없습니다. 한글에서 다시 저장해 주세요.");
  const fh = cfb.bytes("FileHeader"), flags = view(fh).getUint32(36, true), zipped = !!(flags & 1);
  if (flags & 2) throw new Error("암호로 보호된 한글 문서입니다.");
  if (flags & 4) throw new Error("배포용 문서라 내용을 고칠 수 없습니다.");
  if (flags & 0x110) throw new Error("보안(DRM)이 걸린 문서라 고칠 수 없습니다.");
  const open = async (n) => (zipped ? inflate(cfb.bytes(n)) : cfb.bytes(n));
  const names = cfb.names.filter((n) => /^BodyText\/Section\d+$/.test(n)).sort(byNo);
  if (!names.length) throw new Error("본문을 찾을 수 없습니다.");

  // 글자 모양·문단 모양·그림
  const chars = [], paras = [], bins = [];
  for (const r of records(await open("DocInfo"))) {
    const v = view(r.data);
    if (r.tag === T_.CHAR && r.data.length >= 56) { const a = v.getUint32(46, true), c = v.getUint32(52, true), hex = "#" + [c & 255, (c >> 8) & 255, (c >> 16) & 255].map((x) => x.toString(16).padStart(2, "0")).join(""); chars.push({ "font-size": Math.max(5, Math.min(60, v.getInt32(42, true) / 100)) + "pt", color: hex === "#ffffff" || hex === "#000000" ? "" : hex, "font-weight": a & 2 ? "bold" : "", "font-style": a & 1 ? "italic" : "", "text-decoration": ((a >> 2) & 3) === 1 ? "underline" : "" }); }
    else if (r.tag === T_.PARA) paras.push({ "text-align": ["justify", "left", "right", "center", "justify", "justify"][(v.getUint32(0, true) >> 2) & 7] });
    else if (r.tag === T_.BIN) {
      const a = v.getUint16(0, true);
      if ((a & 15) === 1 && r.data.length > 6) { const n = v.getUint16(4, true), ext = new TextDecoder("utf-16le").decode(r.data.subarray(6, 6 + n * 2)); bins.push({ name: `BinData/BIN${v.getUint16(2, true).toString(16).toUpperCase().padStart(4, "0")}.${ext}`, z: ((a >> 4) & 3) === 0 ? zipped : ((a >> 4) & 3) === 1 }); }
      else bins.push(null);
    }
  }
  const pics = [];
  let sum = 0;
  for (const b of bins) { let u = null; try { const type = b && mimeOf(b.name); if (type && cfb.has(b.name) && sum < 40e6) { const raw = cfb.bytes(b.name), d = b.z ? await inflate(raw) : raw; sum += d.length; u = dataUrl(d, type); } } catch {} pics.push(u); }

  const pua = /[\uE0BC-\uF8F7]/;   // 한컴 옛한글: 화면에는 첫가끝 자모로 보여 주되 한 덩어리로 둔다
  const secs = [];
  let id = 0, html = "", needPua = false;
  const first = new Map();
  /** 기록 목록 → 문단들. i번째가 문단 머리(PH)인 것만 본다. */
  const readParas = (rs, from, to, level) => {
    const out = [];
    for (let i = from; i < to; i++) {
      if (rs[i].tag !== T_.PH || rs[i].level !== level) continue;
      let end = i + 1; while (end < to && rs[end].level > level) end++;
      const p = { head: i, end, text: -1, shapes: -1, ctrls: [] };
      for (let k = i + 1; k < end; k++) {
        const r = rs[k]; if (r.level !== level + 1) continue;
        if (r.tag === T_.PT) p.text = k; else if (r.tag === T_.PCS) p.shapes = k;
        else if (r.tag === T_.CTRL) { let e = k + 1; while (e < end && rs[e].level > level + 1) e++; p.ctrls.push({ at: k, end: e }); }
      }
      out.push(p); i = end - 1;
    }
    return out;
  };
  /** 제어 기록 묶음 안의 글 목록(표의 칸·글상자·머리말·각주) */
  const lists = (rs, c) => {
    const out = [];
    for (let k = c.at + 1; k < c.end; k++) if (rs[k].tag === T_.LIST) { const lv = rs[k].level; let e = k + 1; while (e < c.end && !(rs[e].tag === T_.LIST && rs[e].level <= lv) && rs[e].level >= lv && !(rs[e].level === lv && rs[e].tag !== T_.PH)) e++; out.push({ at: k, end: e, level: lv }); k = e - 1; }
    return out;
  };
  /** 문단의 낱글자 목록: { k: 글자 또는 덩어리 이름, w: 원래 자리 수, at, code } */
  const units = (rs, p) => {
    const out = []; let o = 0;
    if (p.text < 0) return out;
    const d = rs[p.text].data, v = view(d), n = d.length >> 1;
    for (let i = 0; i < n;) {
      const c = v.getUint16(i * 2, true);
      if (c === 13 && i === n - 1) break;
      if (c < 32) { const w = single(c) ? 1 : 8; const as = { 9: "\t", 10: "\n", 24: "\u2011", 30: "\u00a0", 31: "\u2007" }[c]; out.push(as ? { k: as, w, at: i, code: c } : { k: OBJ(o), o: o++, w, at: i, code: c }); i += w; continue; }
      let s = String.fromCharCode(c), w = 1;
      if (c >= 0xd800 && c < 0xdc00 && i + 1 < n) { s += String.fromCharCode(v.getUint16(i * 2 + 2, true)); w = 2; }
      if (pua.test(s)) { needPua = true; out.push({ k: OBJ(o), o: o++, w, at: i, raw: s }); } else out.push({ k: s, w, at: i });
      i += w;
    }
    return out;
  };
  const shapeRuns = (rs, p) => { if (p.shapes < 0) return [[0, 0]]; const v = view(rs[p.shapes].data), out = []; for (let i = 0; i + 8 <= v.byteLength; i += 8) out.push([v.getUint32(i, true), v.getUint32(i + 4, true)]); return out.length ? out : [[0, 0]]; };
  const shapeAt = (runs, pos) => { let s = runs[0][1]; for (const [a, b] of runs) { if (a > pos) break; s = b; } return s; };
  const ctrlId = (r) => String.fromCharCode(r.data[3], r.data[2], r.data[1], r.data[0]);

  for (const name of names) {
    const rs = records(await open(name)), sec = { name, rs, paras: [] };
    const block = (from, to, level) => { const l = readParas(rs, from, to, level); return l.map((p) => one(p, from)).join(""); };
    const one = (p, box) => {
      const my = id++; sec.paras.push({ id: my, p, box });
      const us = units(rs, p), runs = shapeRuns(rs, p), v = view(rs[p.head].data);
      let h = "", buf = "", cur = -1, k = 0; const below = [];
      const flush = () => { if (buf) { h += span(buf, chars[cur] ?? {}); buf = ""; } };
      for (const u of us) {
        const s = shapeAt(runs, u.at); if (s !== cur) { flush(); cur = s; }
        if (u.o === undefined) { buf += u.k; continue; }
        flush();
        if (u.raw) h += `<span class="ob ohg" contenteditable="false" data-o="${u.o}">${esc(u.raw)}</span>`;
        else if (extended(u.code)) {
          const c = p.ctrls[k++], cid = c && ctrlId(rs[c.at]); let label = { "tbl ": "표", eqed: "수식", "gso ": "그림", "head": "머리말", foot: "꼬리말", "fn  ": "각주", "en  ": "미주" }[cid] ?? "";
          let img = "";
          if (cid === "gso ") for (let q = c.at; q < c.end; q++) if (rs[q].tag === T_.PIC && rs[q].data.length > 72) { const src = pics[view(rs[q].data).getUint16(71, true) - 1]; if (src) img += `<img src="${src}" style="width:${Math.min(740, Math.max(20, Math.round(view(rs[c.at].data).getUint32(16, true) / 75)))}px" alt="">`; }
          if (cid === "eqed") { const e = rs.slice(c.at, c.end).find((r) => r.tag === 88); if (e) label += " " + new TextDecoder("utf-16le").decode(e.data.subarray(6)).slice(0, 50).replace(/\0[^]*/, ""); }
          h += img ? glyph(u.o, img) : label ? chip(u.o, label) : glyph(u.o, "");
          if (c) below.push([c, cid]);
        } else h += glyph(u.o, "");
      }
      flush();
      if (us.length === 0) cur = runs[0][1];
      return para(my, h, { ...paras[v.getUint16(8, true)], "font-size": chars[runs[0][1]]?.["font-size"] }) + below.map(([c, cid]) => ctrl(c, cid)).join("");
    };
    const ctrl = (c, cid) => {
      const ls = lists(rs, c), tb = rs.findIndex((r, i) => i > c.at && i < c.end && r.tag === T_.TABLE && r.level === rs[c.at].level + 1);
      const body = (l) => block(l.at + 1, l.end, l.level);
      if (cid !== "tbl " || tb < 0) return ls.map((l) => { const b = body(l); return b ? `<div class="tbox">${b}</div>` : ""; }).join("");
      let out = "", row = -1, open = false;
      for (const l of ls) {
        if (l.at < tb) { out += body(l); continue; }   // 표 제목
        const v = view(rs[l.at].data); if (v.byteLength < 16) { out += body(l); continue; }
        const r = v.getUint16(10, true), cs = v.getUint16(12, true), rr = v.getUint16(14, true);
        if (!open) { out += "<table>"; open = true; }
        if (r !== row) { while (row < r) { out += (row >= 0 ? "</tr>" : "") + "<tr>"; row++; } }
        out += `<td${cs > 1 ? ` colspan="${cs}"` : ""}${rr > 1 ? ` rowspan="${rr}"` : ""}>${body(l)}</td>`;
      }
      return out + (open ? "</tr></table>" : "");
    };
    html += block(0, rs.length, 0);
    secs.push(sec);
  }
  if (needPua) { const { fixPuaHtml } = await import("./hypua.js"); html = html.replace(/(<span class="ob ohg"[^>]*>)([^<]*)(<\/span>)/g, (_, a, t, z) => a + fixPuaHtml(t).replace(/<[^>]*>/g, "") + z); }

  return {
    kind: "paper", css: PAPER_CSS, hint: HINT + " 표와 그림은 그대로 둡니다.", html: `<div class="sheet">${html}</div>`,
    start(d) { const group = []; secs.forEach((sec, i) => sec.paras.forEach((q) => (group[q.id] = i + "/" + q.box))); begin(d, first, group); },
    async save(d) {
      const { now, join } = changes(d, first), out = new Map(), note = leftNote(now, first);
      for (const sec of secs) {
        if (!sec.paras.some((x) => now.has(x.id) || join.has(x.id))) continue;
        const rs = sec.rs.map((r) => ({ ...r })), swap = new Map();   // 문단 머리 자리 → 새 기록 묶음들(문단을 나눴으면 여럿)
        const dropLs = new Set();
        // 바깥 문단(표가 든 문단)의 줄 배치도 다시 계산하게 한다
        const mark = (at) => { for (const { p } of sec.paras) if (p.head <= at && at < p.end) dropLs.add(p.head); };
        const byId = new Map(sec.paras.map((q) => [q.id, q.p])), tails = new Map();   // 문단 번호 → 이어 붙일 문단들
        for (let i = sec.paras.length - 1; i >= 0; i--) { const q = sec.paras[i], to = join.get(q.id); if (to !== undefined) tails.set(to, [q.p, ...(tails.get(q.id) ?? []), ...(tails.get(to) ?? [])]); }
        for (const { id: n, p } of sec.paras) {
          if (join.has(n)) { mark(p.head); swap.set(p.head, []); }
          else if (now.has(n)) { mark(p.head); swap.set(p.head, rebuild(rs, [p, ...(tails.get(n) ?? [])], now.get(n))); }
        }
        const parts = new Map(sec.paras.map(({ p }) => [p.head, p]));
        /** from~to의 기록을 새로 늘어놓는다. 문단이 늘거나 준 만큼 목록 머리의 문단 수를 고친다. */
        const emit = (from, to) => {
          const res = [];
          for (let i = from; i < to;) {
            const r = rs[i], p = r.tag === T_.PH && parts.get(i);
            if (!p) { res.push(r); i++; continue; }
            const pieces = swap.get(i) ?? [null];
            for (const pc of pieces) {
              const g = pc ?? { head: r, own: rs.slice(i + 1, p.end).filter((q) => q.level === r.level + 1 && ![T_.CTRL].includes(q.tag)), ctrls: p.ctrls };
              let own = g.own, head = g.head;
              if (dropLs.has(i)) { own = own.filter((q) => q.tag !== T_.PLS); head = { ...head, data: head.data.slice() }; view(head.data).setUint16(16, 0, true); }
              res.push(head, ...own);
              for (const c of g.ctrls) res.push(...emit(c.at, c.end));
            }
            i = p.end;
          }
          return res;
        };
        const flat = fixLists(emit(0, rs.length));
        const raw = packRecords(flat);
        records(raw);   // 다시 읽어 구조가 맞는지 본다
        out.set(sec.name, zipped ? await deflate(raw) : raw);
      }
      if (!out.size) return { bytes: bytes.slice() };
      if (cfb.has("PrvText")) { const t = summary(d), b = new Uint8Array(t.length * 2); for (let i = 0; i < t.length; i++) view(b).setUint16(i * 2, t.charCodeAt(i), true); out.set("PrvText", b); }
      return { bytes: cfb.build(out), note };
    },
  };

  /** 문단을 새 내용으로 다시 만든다. ps: 원래 문단과 거기에 이어 붙인 문단들. 줄바꿈("\n")마다 문단을 나눈다. */
  function rebuild(rs, ps, tokens) {
    const p = ps[0], head = rs[p.head], us = [], orphans = [];
    for (const q of ps) {
      const src = q.text >= 0 ? view(rs[q.text].data) : null, runs = shapeRuns(rs, q); let k = 0;
      for (const u of units(rs, q)) us.push({ ...u, q, src, s: shapeAt(runs, u.at), c: u.o !== undefined && extended(u.code) ? q.ctrls[k++] ?? null : undefined });
      orphans.push(...q.ctrls.slice(k));
    }
    const runs = shapeRuns(rs, p), src = p.text >= 0 ? view(rs[p.text].data) : null, seq = [];   // seq: { w: [부호값…], shape, code?, c?: 딸린 제어 기록 }
    let cur = us[0]?.s ?? runs[0][1];
    for (const [op, v] of diff(us.map((u) => u.k), tokens)) {
      if (op === "ins") {
        if (v.startsWith("\uE000obj")) continue;
        if (v === "\n") { seq.push({ nl: true, shape: cur }); continue; }
        if (v === "\t") { seq.push({ w: [9, 4000, 0, 0x0100, 0, 0, 0, 9], shape: cur, code: 9 }); continue; }
        if (v < " ") continue;
        seq.push({ w: [...v].flatMap((c) => Array.from({ length: c.length }, (_, i) => c.charCodeAt(i))), shape: cur }); continue;
      }
      const u = us[v]; cur = u.s;
      if (op === "del" && (u.o === undefined || u.raw)) continue;   // 표·그림 등은 지우지 않는다
      seq.push({ w: Array.from({ length: u.w }, (_, i) => u.src.getUint16((u.at + i) * 2, true)), shape: u.s, code: u.code, c: u.c, at: u.at, q: u.q });
    }
    const groups = [[]];
    const canSplit = orphans.length === 0 && !us.some((u) => u.c === null);
    for (const q of seq) { if (q.nl) { if (canSplit) groups.push([]); else groups.at(-1).push({ w: [10], shape: q.shape, code: 10 }); } else groups.at(-1).push(q); }
    const hv0 = view(head.data), lastFlag = hv0.getUint32(0, true) & 0x80000000, endShape = shapeAt(runs, src ? (src.byteLength >> 1) - 1 : 0);
    return groups.map((g, i) => {
      const w = [], sh = [];
      for (const q of g) { q.to = w.length; if (!sh.length || sh.at(-1)[1] !== q.shape) sh.push([w.length, q.shape]); w.push(...q.w); }
      if (!sh.length) sh.push([0, g.length ? g[0].shape : cur0(groups, i, endShape)]);
      w.push(13);
      const h = head.data.slice(), hv = view(h);
      hv.setUint32(0, (w.length | (i === groups.length - 1 ? lastFlag : 0)) >>> 0, true);
      let mask = 0; for (const q of g) if (q.code !== undefined && q.code < 32) mask |= 1 << q.code;
      hv.setUint32(4, mask >>> 0, true);
      if (i > 0) { h[11] = 0; if (h.length >= 22) hv.setUint32(18, 0, true); }   // 쪽 나눔은 첫 문단에만
      const own = [];
      if (w.length > 1) { const t = new Uint8Array(w.length * 2), tv = view(t); w.forEach((c, j) => tv.setUint16(j * 2, c, true)); own.push({ tag: T_.PT, level: head.level + 1, data: t }); }
      const sd = new Uint8Array(sh.length * 8), sv = view(sd); sh.forEach(([a, b], j) => { sv.setUint32(j * 8, a, true); sv.setUint32(j * 8 + 4, b, true); });
      own.push({ tag: T_.PCS, level: head.level + 1, data: sd }); hv.setUint16(12, sh.length, true);
      // 형광펜 등 범위 표시: 남은 글자의 새 자리로 옮긴다
      let nr = 0;
      const marks = [];
      for (const o of ps) for (let q = o.head + 1; q < o.end; q++) if (rs[q].tag === T_.PRT && rs[q].level === head.level + 1) {
        const rv = view(rs[q].data), keep = marks;
        for (let b = 0; b + 12 <= rv.byteLength; b += 12) { const a = rv.getUint32(b, true), z = rv.getUint32(b + 4, true), hit = g.filter((u) => u.q === o && u.at >= a && u.at < z); if (hit.length) keep.push([hit[0].to, hit.at(-1).to + hit.at(-1).w.length, rv.getUint32(b + 8, true)]); }
      }
      { const keep = marks; if (keep.length) { const rd = new Uint8Array(keep.length * 12), wv = view(rd); keep.forEach((x, j) => x.forEach((y, m) => wv.setUint32(j * 12 + m * 4, y, true))); own.push({ tag: T_.PRT, level: head.level + 1, data: rd }); nr = keep.length; }
      }
      hv.setUint16(14, nr, true); hv.setUint16(16, 0, true);
      return { head: { ...head, data: h }, own, ctrls: [...g.map((q) => q.c).filter(Boolean), ...(i === groups.length - 1 ? orphans : [])] };
    });
  }
}
const cur0 = (groups, i, end) => { for (let k = i - 1; k >= 0; k--) if (groups[k].length) return groups[k].at(-1).shape; return end; };
/** 목록 머리(LIST_HEADER)의 문단 수와 '마지막 문단' 표시를 실제에 맞춘다. */
function fixLists(rs) {
  const close = (heads) => heads.forEach((h, i) => { const d = h.data.slice(), v = view(d), n = v.getUint32(0, true) & 0x7fffffff; v.setUint32(0, (n | (i === heads.length - 1 ? 0x80000000 : 0)) >>> 0, true); h.data = d; });
  for (let i = 0; i < rs.length; i++) if (rs[i].tag === T_.LIST) {
    const lv = rs[i].level, heads = [];
    for (let k = i + 1; k < rs.length && rs[k].level >= lv && !(rs[k].level === lv && rs[k].tag !== T_.PH); k++) if (rs[k].tag === T_.PH && rs[k].level === lv) heads.push((rs[k] = { ...rs[k] }));
    if (!heads.length || (view(rs[i].data).getUint16(0, true) === heads.length && heads.every((h, k) => !!(view(h.data).getUint32(0, true) & 0x80000000) === (k === heads.length - 1)))) continue;
    const d = rs[i].data.slice(); view(d).setUint16(0, heads.length, true); rs[i] = { ...rs[i], data: d }; close(heads);
  }
  const top = rs.flatMap((r, i) => (r.tag === T_.PH && r.level === 0 ? [i] : []));
  if (top.length && !(view(rs[top.at(-1)].data).getUint32(0, true) & 0x80000000)) close(top.map((i) => (rs[i] = { ...rs[i] })));
  return rs;
}

// ───────── 글 파일 ─────────
let krMap = null;
/** 원래 글자 부호(UTF-8·UTF-16·한국어 Windows)를 알아내 그대로 되돌려 쓴다. */
export function textCodec(bytes) {
  const u16 = (le) => ({ text: new TextDecoder(le ? "utf-16le" : "utf-16be").decode(bytes.subarray(2)), enc: (s) => { const o = new Uint8Array(2 + s.length * 2), v = view(o); v.setUint16(0, 0xfeff, le); for (let i = 0; i < s.length; i++) v.setUint16(2 + i * 2, s.charCodeAt(i), le); return o; } });
  let c;
  if (bytes[0] === 0xff && bytes[1] === 0xfe) c = u16(true);
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) c = u16(false);
  else {
    const bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
    try { c = { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), enc: (s) => (bom ? utf8("\ufeff" + s) : utf8(s)) }; }
    catch {
      const t = new TextDecoder("euc-kr").decode(bytes);
      c = { text: t, enc: (s) => {
        if (!krMap) { krMap = new Map(); const dec = new TextDecoder("euc-kr"); for (let a = 0x81; a < 0xff; a++) for (let b = 0x41; b < 0xff; b++) { const q = dec.decode(new Uint8Array([a, b])); if (q.length === 1 && q !== "\ufffd" && !krMap.has(q)) krMap.set(q, [a, b]); } }
        const o = [];
        for (const ch of s) { const k = ch.codePointAt(0); if (k < 0x80) o.push(k); else { const q = krMap.get(ch); if (!q) { c.note = "원래 부호(한국어 Windows)에 없는 글자가 있어 UTF-8로 저장했습니다."; return utf8("\ufeff" + s); } o.push(...q); } }
        return new Uint8Array(o);
      } };
      if (t.includes("\ufffd")) c.bad = true;
    }
  }
  return c;
}
function textDoc(bytes) {
  if (bytes.length > 8e6) throw new Error("8MB가 넘는 글 파일은 고칠 수 없습니다.");
  const c = textCodec(bytes);
  if (c.bad || c.text.includes("\0")) throw new Error("글자 부호를 알 수 없어, 저장하면 글자가 깨질 수 있습니다.");
  const crlf = (c.text.match(/\r\n/g) ?? []).length, lf = (c.text.match(/\n/g) ?? []).length - crlf, cr = !crlf && !lf && c.text.includes("\r");
  const eol = cr ? "\r" : crlf > lf ? "\r\n" : "\n";
  return {
    kind: "text", hint: HINT,
    css: `body { padding: 14px; height: 100vh; box-sizing: border-box; } textarea { display: block; width: 100%; height: 100%; box-sizing: border-box; border: 0; outline: 0; resize: none; border-radius: 12px; padding: 26px 32px; background: #fff; color: #1d1d1f; font: 13.5px/1.65 "Cascadia Code", Consolas, "D2Coding", "Malgun Gothic", monospace; tab-size: 4; box-shadow: 0 1px 2px rgba(0,0,0,.06), 0 8px 30px rgba(0,0,0,.08); }`,
    html: `<textarea spellcheck="false" id="t"></textarea>`,
    start(d) {
      const t = d.getElementById("t"); t.value = c.text; t.focus(); t.setSelectionRange(0, 0);
      t.addEventListener("keydown", (e) => { if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.shiftKey) { e.preventDefault(); d.execCommand("insertText", false, "\t"); } });
    },
    async save(d) { 
      const s = d.getElementById("t").value, src = c.text.split(/\r\n|\r|\n/), ends = c.text.match(/\r\n|\r|\n/g) ?? [], ls = s.split("\n");
      // 손대지 않은 줄은 원래 줄바꿈 부호까지 그대로 둔다(섞여 있는 파일도 있다)
      let a = 0, z = 0; while (a < src.length && a < ls.length && src[a] === ls[a]) a++;
      while (z < src.length - a && z < ls.length - a && src[src.length - 1 - z] === ls[ls.length - 1 - z]) z++;
      let out = ""; ls.forEach((t, i) => { out += t; if (i < ls.length - 1) out += (i < a ? ends[i] : i >= ls.length - z ? ends[i - ls.length + src.length] : null) ?? eol; });
      const b = c.enc(out); return { bytes: b, note: c.note };
    },
  };
}
