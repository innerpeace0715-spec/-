// 표(xlsx·csv) 내용 고치기: 칸을 눌러 바로 고치고, 바뀐 칸만 원본 구조에 되돌려 넣는다.
import { openZip, utf8 } from "./pack.js";
import { tidy } from "./edit.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const colName = (n) => { let s = ""; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
const colNo = (s) => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
const splitRef = (r) => { const m = /^\$?([A-Z]+)\$?(\d+)$/.exec(r); return [+m[2] - 1, colNo(m[1])]; };

const CSS = `
  body { padding: 18px 18px 40px; } .sheet.wide { padding: 18px 20px !important; }
  table.gr { border-collapse: separate; border-spacing: 0; margin: 0 0 26px; font-size: 13px; }
  .gr td, .gr th { border: 0; border-right: 1px solid #e3e3e8; border-bottom: 1px solid #e3e3e8; padding: 3px 8px; min-width: 56px; max-width: 420px; height: 24px; box-sizing: border-box; vertical-align: middle; white-space: pre-wrap; word-break: break-word; }
  .gr th { position: sticky; top: 0; z-index: 2; background: #f5f5f7; color: #6e6e73; font-weight: 500; font-size: 11.5px; text-align: center; border-top: 1px solid #e3e3e8; user-select: none; }
  .gr th.r { position: sticky; left: 0; top: auto; z-index: 1; min-width: 40px; border-left: 1px solid #e3e3e8; } .gr th.c { z-index: 3; left: 0; border-left: 1px solid #e3e3e8; min-width: 40px; }
  .gr td.n { text-align: right; font-variant-numeric: tabular-nums; } .gr td.f { color: #0a5bb5; } .gr td.x { background: #fff8d6; }
  .gr td:hover { background: rgba(0,122,255,.06); } .gr td:focus { outline: 2px solid #007aff; outline-offset: -2px; background: #fff; }
`;
/** 칸을 그린다. rows: [[{ t: 보이는 글자, cls, span:[행,열], skip }]] */
function grid(rows, id, head = true) {
  const w = Math.max(0, ...rows.map((r) => r.length));
  let h = `<table class="gr" data-t="${id}">`;
  if (head) h += `<thead><tr><th class="c"></th>${Array.from({ length: w }, (_, c) => `<th>${colName(c)}</th>`).join("")}</tr></thead>`;
  h += "<tbody>";
  rows.forEach((r, i) => { h += `<tr><th class="r">${i + 1}</th>`; for (let c = 0; c < w; c++) { const x = r[c] ?? {}; if (x.skip) continue; h += `<td tabindex="0" data-k="${id}!${i},${c}"${x.cls ? ` class="${x.cls}"` : ""}${x.span?.[0] > 1 ? ` rowspan="${x.span[0]}"` : ""}${x.span?.[1] > 1 ? ` colspan="${x.span[1]}"` : ""}>${esc(x.t ?? "")}</td>`; } h += "</tr>"; });
  return h + "</tbody></table>";
}
/** 표에서 칸 고치기·옮겨 다니기. raw(k): 고칠 때 보일 원래 값(수식 등). */
function wireGrid(d, edits, raw, shown) {
  const w = d.defaultView;
  const undo = [], redo = [];
  let was = null;
  const put = (k, v) => { if (v === undefined) edits.delete(k); else edits.set(k, v); const td = d.querySelector(`[data-k="${k}"]`); if (td && d.activeElement !== td) paint(td); else if (td) td.textContent = v ?? raw(k); };
  const paint = (td) => { const k = td.dataset.k; td.textContent = edits.has(k) ? edits.get(k) : shown(k); td.classList.toggle("x", edits.has(k)); };
  const tell = () => d.dispatchEvent(new w.Event("input", { bubbles: true }));
  const commit = (td) => {
    const k = td.dataset.k, v = read(td);
    if (was === null || v === was) return;
    const old = edits.get(k), now = v === raw(k) ? undefined : v;
    undo.push([k, old, now]); redo.length = 0;
    if (now === undefined) edits.delete(k); else edits.set(k, now);
    was = v; tell();
  };
  const read = (td) => { let s = ""; const go = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) s += c.data; else if (c.tagName === "BR") s += "\n"; else go(c); } }; go(td); return tidy(s).replace(/\n$/, ""); };
  d.addEventListener("focusin", (e) => {
    const td = e.target.closest?.("td[data-k]"); if (!td) return;
    td.contentEditable = "plaintext-only"; td.spellcheck = false;
    td.textContent = was = edits.has(td.dataset.k) ? edits.get(td.dataset.k) : raw(td.dataset.k);
    w.getSelection().selectAllChildren(td);   // 바로 치면 덮어쓰고, 한 번 더 누르면 그 자리부터 고친다
  });
  d.addEventListener("focusout", (e) => { const td = e.target.closest?.("td[data-k]"); if (!td) return; commit(td); td.removeAttribute("contenteditable"); was = null; paint(td); });
  d.addEventListener("keydown", (e) => {
    const td = e.target.closest?.("td[data-k]"); if (!td || e.isComposing) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && /^(KeyZ|KeyY)$/.test(e.code)) { e.preventDefault(); e.stopPropagation(); return api[e.code === "KeyY" || e.shiftKey ? "redo" : "undo"](); }
    const [t, rc] = td.dataset.k.split("!"), [r, c] = rc.split(",").map(Number), go = (dr, dc) => {
      e.preventDefault();
      for (let k = 1; k < 400; k++) { const n = d.querySelector(`[data-k="${t}!${r + dr * k},${c + dc * k}"]`); if (n) { n.focus(); n.scrollIntoView({ block: "nearest", inline: "nearest" }); return; } if (r + dr * k < 0 || c + dc * k < 0) return; }
    };
    if (e.key === "Enter" && !e.altKey) return go(e.shiftKey ? -1 : 1, 0);
    if (e.key === "Enter") { e.preventDefault(); return d.execCommand("insertText", false, "\n"); }
    if (e.key === "Tab") return go(0, e.shiftKey ? -1 : 1);
    if (e.key === "Escape") { td.textContent = was; return td.blur(); }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") { if (!td.textContent.includes("\n")) go(e.key === "ArrowUp" ? -1 : 1, 0); return; }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { const s = w.getSelection(); const whole = s.toString() === td.textContent; if (whole || !td.textContent) go(0, e.key === "ArrowLeft" ? -1 : 1); }
  });
  const api = {
    can: (b) => (b === "undo" ? undo.length > 0 : redo.length > 0),
    flush() { const a = d.activeElement?.closest?.("td[data-k]"); if (a) commit(a); },
    undo() { api.flush(); const u = undo.pop(); if (!u) return; redo.push(u); put(u[0], u[1]); was = d.activeElement?.dataset?.k === u[0] ? read(d.activeElement) : was; tell(); },
    redo() { const u = redo.pop(); if (!u) return; undo.push(u); put(u[0], u[2]); was = d.activeElement?.dataset?.k === u[0] ? read(d.activeElement) : was; tell(); },
  };
  return api;
}

const HINT = "칸을 눌러 고치세요. Enter는 아래, Tab은 오른쪽 칸입니다. 저장하면 새 파일이 만들어지고 원본은 그대로입니다.";

// ───────── CSV ─────────
export function openCsv(bytes, ext, textCodec) {
  const c = textCodec(bytes);
  if (c.bad) throw new Error("글자 부호를 알 수 없어, 저장하면 글자가 깨질 수 있습니다.");
  const s = c.text.replace(/^\ufeff/, ""), one = s.split("\n", 1)[0], sep = ext === "tsv" || (one.includes("\t") && !one.includes(",")) ? "\t" : one.includes(";") && !one.includes(",") ? ";" : ",";
  // 칸마다 원문 자리를 기억해, 고치지 않은 칸은 따옴표·빈칸까지 그대로 둔다
  const rows = []; let row = [], from = 0, q = false;
  const cell = (to) => { let t = s.slice(from, to); const raw = t; if (/^"[^]*"$/.test(t)) t = t.slice(1, -1).replace(/""/g, '"'); row.push({ t, raw, at: from, to }); };
  let i = 0;
  for (; i < s.length; i++) {
    const h = s[i];
    if (q) { if (h === '"') { if (s[i + 1] === '"') i++; else q = false; } continue; }
    if (h === '"' && i === from) q = true;
    else if (h === sep) { cell(i); from = i + 1; }
    else if (h === "\n" || h === "\r") { cell(i); if (h === "\r" && s[i + 1] === "\n") i++; rows.push(row); row = []; from = i + 1; }
  }
  if (from < s.length || row.length) { cell(s.length); rows.push(row); }
  const eol = s.includes("\r\n") ? "\r\n" : s.includes("\n") ? "\n" : s.includes("\r") ? "\r" : "\r\n";
  const show = rows.slice(0, 3000), w = Math.max(1, ...show.map((r) => r.length)), edits = new Map();
  const view = [...show.map((r) => [...r, {}]), ...(rows.length <= 3000 ? Array.from({ length: 3 }, () => []) : [])];
  view[0] ??= []; while (view[0].length < w + 1) view[0].push({});
  let api;
  const val = (k) => { const [r, x] = k.split("!")[1].split(",").map(Number); return rows[r]?.[x]?.t ?? ""; };
  const quote = (t) => (t.includes(sep) || /["\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t);
  return {
    kind: "grid", css: CSS, hint: HINT + (rows.length > 3000 ? " 앞의 3,000줄만 고칠 수 있고 나머지는 그대로 남습니다." : ""),
    html: `<div class="sheet wide">${grid(view, 0)}</div>`,
    start(d) { api = wireGrid(d, edits, val, val); this.undo = api.undo; this.redo = api.redo; this.can = api.can; },
    async save() {
      api.flush();
      const by = new Map(); for (const [k, v] of edits) { const [r, x] = k.split("!")[1].split(",").map(Number); if (!by.has(r)) by.set(r, new Map()); by.get(r).set(x, v); }
      let out = "", at = 0;
      const line = (r, m) => { const a = (rows[r] ?? []).map((q) => q.raw); for (const [x, v] of [...m].sort((p, q) => p[0] - q[0])) { while (a.length <= x) a.push(""); a[x] = quote(v); } return a.join(sep); };
      for (const [r, m] of [...by].sort((a, b) => a[0] - b[0])) if (rows[r]) { out += s.slice(at, rows[r][0].at) + line(r, m); at = rows[r].at(-1).to; }
      out += s.slice(at);
      const added = [...by].filter(([r]) => !rows[r]).sort((a, b) => a[0] - b[0]);
      if (added.length) { const end = /[\r\n]$/.test(out) || !out; if (!end) out += eol; for (let r = rows.length; r <= added.at(-1)[0]; r++) out += line(r, by.get(r) ?? new Map()) + eol; if (!end) out = out.slice(0, -eol.length); }
      return { bytes: c.enc(out), note: c.note };
    },
  };
}

// ───────── Excel ─────────
const L = (n) => n.localName;
const kids = (n, name) => (n ? [...n.children].filter((c) => L(c) === name) : []);
const parse = (t) => { const x = new DOMParser().parseFromString(t, "application/xml"); if (x.getElementsByTagName("parsererror").length) throw new Error("시트를 읽을 수 없습니다."); return x; };
function write(x, src) { const s = new XMLSerializer().serializeToString(x).replace(/^\s*<\?xml[^>]*\?>\s*/, ""), decl = /^\s*(<\?xml[^>]*\?>)/.exec(src)?.[1] ?? '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'; parse(s); return utf8(decl.replace(/encoding=(["'])[^"']*\1/i, 'encoding="UTF-8"') + "\r\n" + s); }
const relId = (n) => [...n.attributes].find((a) => a.localName === "id" && a.namespaceURI)?.value;
function path(from, t) { if (t.startsWith("/")) return t.slice(1); const seg = from.split("/").slice(0, -1); for (const s of t.split("/")) s === ".." ? seg.pop() : s !== "." && seg.push(s); return seg.join("/"); }
async function rels(zip, part) { const n = part.replace(/([^/]+)$/, "_rels/$1.rels"), m = new Map(); if (zip.has(n)) for (const r of parse(await zip.text(n)).documentElement.children) if (r.getAttribute("TargetMode") !== "External") m.set(r.getAttribute("Id"), { type: r.getAttribute("Type"), to: path(part, r.getAttribute("Target")) }); return m; }
const isDate = (z) => typeof z === "string" && /[ymdhs년월일]/i.test(z.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "")) && !/general/i.test(z);

/** 수식을 (dr, dc)칸 옮겨 쓴다. 따옴표 안의 글·시트 이름·표 이름([…])은 건드리지 않는다. */
export function shiftFormula(t, dr, dc) {
  const W = "\\w.\\u0080-\\uffff", re = new RegExp(`"(?:[^"]|"")*"|'(?:[^']|'')*'|\\[(?:[^\\[\\]]|\\[[^\\[\\]]*\\])*\\]|[${W}]+(?::[${W}]+)?!|(?<![${W}$])(\\$?)([A-Za-z]{1,3})(\\$?)(\\d{1,7})(?![${W}(!])|(?<![${W}$])(\\$?)([A-Za-z]{1,3}):(\\$?)([A-Za-z]{1,3})(?![${W}(!])|(?<![${W}$:])(\\$?)(\\d{1,7}):(\\$?)(\\d{1,7})(?![${W}])`, "g");
  let bad = false;
  const C = (abs, c) => { if (abs) return "$" + c; const n = colNo(c.toUpperCase()) + dc; if (n < 0 || n > 16383) bad = true; return colName(Math.max(0, n)); }, R = (abs, r) => { if (abs) return "$" + r; const n = +r + dr; if (n < 1 || n > 1048576) bad = true; return String(n); };
  return t.replace(re, (all, a, b, c, d, e, f, g, h, i, j, k, l) => {
    let out = all; bad = false;
    if (b) out = C(a, b) + R(c, d); else if (f) out = C(e, f) + ":" + C(g, h); else if (j) out = R(i, j) + ":" + R(k, l);
    return bad ? "#REF!" : out;
  });
}
const pad = (n) => String(n).padStart(2, "0");

export async function openSheet(bytes) {
  if (!window.XLSX) await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "vendor/xlsx.min.js"; s.onload = res; s.onerror = () => rej(new Error("표를 읽는 도구를 불러올 수 없습니다.")); document.head.append(s); });
  const X = window.XLSX, zip = openZip(bytes);
  if (!zip.has("xl/workbook.xml")) throw new Error("통합 문서를 찾을 수 없습니다.");
  const wb = X.read(bytes, { type: "array", cellNF: true, cellDates: false }), book = parse(await zip.text("xl/workbook.xml")), rl = await rels(zip, "xl/workbook.xml");
  const sheets = [];
  for (const s of [...book.getElementsByTagName("*")].filter((n) => L(n) === "sheet")) { const r = rl.get(relId(s)); if (r && /worksheet$/.test(r.type) && zip.has(r.to)) sheets.push({ name: s.getAttribute("name"), part: r.to, ws: wb.Sheets[s.getAttribute("name")], hidden: !!s.getAttribute("state") && s.getAttribute("state") !== "visible" }); }
  if (!sheets.length) throw new Error("고칠 수 있는 시트가 없습니다.");
  let budget = 40000, cut = false, formulas = false, html = "";
  sheets.forEach((s, id) => {
    if (s.hidden || !s.ws) return;
    const g = X.utils.decode_range(s.ws["!ref"] ?? "A1"), rows = [], R = g.e.r + 1, C = Math.min(g.e.c + 1, 120);
    const max = Math.min(R + 3, Math.max(5, Math.floor(budget / (C + 1)))); if (max < R || C < g.e.c + 1) cut = true;
    budget -= max * (C + 1);
    const span = new Map(), skip = new Set();
    for (const m of s.ws["!merges"] ?? []) { if ((m.e.r - m.s.r + 1) * (m.e.c - m.s.c + 1) > 1e5) continue; span.set(`${m.s.r},${m.s.c}`, [Math.min(m.e.r, max - 1) - m.s.r + 1, Math.min(m.e.c, C) - m.s.c + 1]); for (let r = m.s.r; r <= m.e.r && r < max; r++) for (let c = m.s.c; c <= m.e.c; c++) if (r !== m.s.r || c !== m.s.c) skip.add(`${r},${c}`); }
    for (let r = 0; r < max; r++) { const row = []; for (let c = 0; c <= C; c++) { const x = s.ws[X.utils.encode_cell({ r, c })], k = `${r},${c}`; if (x?.f) formulas = true; row.push(skip.has(k) ? { skip: true } : { t: x ? x.w ?? (x.v ?? "") : "", cls: [x?.t === "n" && "n", x?.f && "f"].filter(Boolean).join(" "), span: span.get(k) }); } rows.push(row); }
    html += `<h2>${esc(s.name)}</h2>${grid(rows, id)}`;
  });
  const cellOf = (k) => { const [t, rc] = k.split("!"), [r, c] = rc.split(",").map(Number); return sheets[t].ws?.[X.utils.encode_cell({ r, c })]; };
  const shown = (k) => { const x = cellOf(k); return x ? String(x.w ?? x.v ?? "") : ""; };
  const d1904 = [...book.getElementsByTagName("*")].some((n) => L(n) === "workbookPr" && /^(1|true)$/.test(n.getAttribute("date1904") ?? "")), day0 = d1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  /** 날짜 칸의 값 → 고칠 때 보일 글(2026-03-01, 2026-03-01 09:30, 09:30) */
  const dateText = (v) => {
    const sec = Math.round(v * 86400), d = new Date(day0 + (sec + (!d1904 && v >= 1 && v < 60 ? 86400 : 0)) * 1000), hms = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` + (sec % 60 ? ":" + pad(d.getUTCSeconds()) : "");
    return v < 1 ? hms : `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` + (sec % 86400 ? " " + hms : "");
  };
  const dateValue = (t) => {
    const m = /^(?:(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*[일.]?)?(?:\s*(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(t.trim());
    if (!m || (!m[1] && !m[4])) return null;
    let v = 0;
    if (m[1]) { const u = Date.UTC(+m[1], m[2] - 1, +m[3]), d = new Date(u); if (d.getUTCMonth() !== m[2] - 1 || d.getUTCDate() !== +m[3]) return null; v = (u - day0) / 864e5; if (!d1904 && v < 61) v--; if (v < 0) return null; }
    return v + (m[4] ? (+m[4] * 3600 + +m[5] * 60 + +(m[6] ?? 0)) / 86400 : 0);
  };
  const raw = (k) => { const x = cellOf(k); if (!x) return ""; if (x.f) return "=" + x.f; if (x.t === "n") return isDate(x.z) && x.v >= 0 ? dateText(x.v) : /%/.test(x.z ?? "") ? +(x.v * 100).toPrecision(15) + "%" : String(x.v); return x.t === "s" ? String(x.v ?? "") : shown(k); };
  const edits = new Map();
  let api;
  return {
    kind: "grid", css: CSS, hint: HINT + (cut ? " 큰 표는 앞부분만 보이며, 보이지 않는 칸도 그대로 저장됩니다." : ""),
    html: `<div class="sheet wide">${html}</div>`,
    start(d) { api = wireGrid(d, edits, raw, shown); this.undo = api.undo; this.redo = api.redo; this.can = api.can; },
    async save() {
      api.flush();
      const out = new Map();
      if (!edits.size) return { bytes: bytes.slice() };
      for (const [id, s] of sheets.entries()) {
        const mine = [...edits].filter(([k]) => k.startsWith(id + "!")).map(([k, v]) => { const [r, c] = k.split("!")[1].split(",").map(Number); return { r, c, v, ref: X.utils.encode_cell({ r, c }), old: s.ws?.[X.utils.encode_cell({ r, c })] }; });
        if (!mine.length) continue;
        const src = await zip.text(s.part), x = parse(src), ns = x.documentElement.namespaceURI, pre = x.documentElement.prefix ? x.documentElement.prefix + ":" : "";
        const mk = (n, t) => { const e = x.createElementNS(ns, pre + n); if (t !== undefined) e.textContent = t; return e; };
        const data = [...x.documentElement.children].find((n) => L(n) === "sheetData");
        const cells = new Map(), rowsAt = new Map();
        // r 속성이 빠진 파일도 있어 차례로 센다
        let rn = 0; for (const r of kids(data, "row")) { rn = +(r.getAttribute("r") ?? rn + 1); rowsAt.set(rn - 1, r); let cn = -1; for (const c of kids(r, "c")) { cn = c.getAttribute("r") ? splitRef(c.getAttribute("r"))[1] : cn + 1; cells.set(`${rn - 1},${cn}`, c); } }
        // 여러 칸이 함께 쓰는 수식의 본칸을 고치면 나머지 칸의 수식이 사라진다: 그때만 나머지 칸에 풀어서 적어 둔다
        const shared = new Map();
        for (const [k, c] of cells) {
          const f = kids(c, "f")[0], t = f?.getAttribute("t"); if (!t || t === "normal") continue;
          const [r, q] = k.split(",").map(Number);
          if (t === "shared") { if (f.textContent && mine.some((m) => m.r === r && m.c === q)) shared.set(f.getAttribute("si"), { t: f.textContent, r, q }); continue; }
          const ref = f.getAttribute("ref") ?? "", [[r0, c0], [r1, c1] = []] = ref ? ref.split(":").map(splitRef) : [[r, q]];
          const m = r1 !== undefined && mine.find((m) => m.r >= r0 && m.r <= r1 && m.c >= c0 && m.c <= c1);
          if (m) throw new Error(`${s.name}의 ${m.ref} 칸은 여러 칸에 걸친 배열 수식(${ref})이라 고칠 수 없습니다. 이 칸을 되돌린 뒤 저장해 주세요.`);
        }
        if (shared.size) for (const [k, c] of cells) { const f = kids(c, "f")[0], b = f?.getAttribute("t") === "shared" && shared.get(f.getAttribute("si")); if (!b) continue; const [r, q] = k.split(",").map(Number); f.replaceWith(mk("f", shiftFormula(b.t, r - b.r, q - b.q))); }
        // 표(필터 표)의 제목 칸은 표 정의의 열 이름과 같아야 Excel이 오류 없이 연다
        const heads = new Map();
        for (const r of (await rels(zip, s.part)).values()) if (/\/table$/.test(r.type) && zip.has(r.to)) { const tx = await zip.text(r.to), t = parse(tx), a = t.documentElement; if (a.getAttribute("headerRowCount") === "0") continue; const [[r0, c0], [, c1]] = a.getAttribute("ref").split(":").map(splitRef); const cols = kids([...a.children].find((n) => L(n) === "tableColumns"), "tableColumn"); for (let c = c0; c <= c1; c++) heads.set(`${r0},${c}`, { name: r.to, t, tx, col: cols[c - c0], cols }); }
        for (const m of mine) {
          let row = rowsAt.get(m.r);
          if (!row) { row = mk("row"); row.setAttribute("r", m.r + 1); const nx = [...rowsAt.entries()].filter(([r]) => r > m.r).sort((a, b) => a[0] - b[0])[0]; nx ? nx[1].before(row) : data.append(row); rowsAt.set(m.r, row); }
          let c = cells.get(`${m.r},${m.c}`);
          if (!c) { c = mk("c"); c.setAttribute("r", m.ref); const nx = [...cells.entries()].filter(([k]) => +k.split(",")[0] === m.r && +k.split(",")[1] > m.c).sort((a, b) => a[0].split(",")[1] - b[0].split(",")[1])[0]; nx ? nx[1].before(c) : row.append(c); cells.set(`${m.r},${m.c}`, c); row.removeAttribute("spans"); }
          for (const n of [...c.children]) if (["f", "v", "is"].includes(L(n))) n.remove();
          for (const a of ["t", "cm", "vm"]) c.removeAttribute(a);
          const h = heads.get(`${m.r},${m.c}`), v = m.v, text = (t) => { c.setAttribute("t", "inlineStr"); const is = mk("is"), e = mk("t", t); e.setAttribute("xml:space", "preserve"); is.append(e); c.prepend(is); };
          if (h) { if (!v.trim() || h.cols.some((q) => q !== h.col && q.getAttribute("name").toLowerCase() === v.toLowerCase())) throw new Error(`${m.ref}: 표의 제목 칸은 비우거나 다른 제목과 같게 할 수 없습니다.`);
            const was = h.col.getAttribute("name"), key = `[${esc(was).replace(/&quot;/g, '"')}]`;
            for (const n of zip.names) if (/^xl\/(worksheets|tables|charts|pivotCache)\/[^/]+\.xml$|^xl\/workbook\.xml$/.test(n) && (await zip.text(n)).replace(/'(?=[[\]#@'])/g, "").includes(key)) throw new Error(`${m.ref}: 수식이 표 제목 ‘${was}’을(를) 쓰고 있어 바꿀 수 없습니다. 이 칸을 되돌린 뒤 저장해 주세요.`);
            h.col.setAttribute("name", v.replace(/\n/g, "_x000a_")); out.set(h.name, write(h.t, h.tx)); text(v); continue; }
          if (v === "") continue;
          const num = v.trim().replace(/^([+-]?\d{1,3})(,\d{3})+(?=\.|$)/, (q) => q.replace(/,/g, ""));
          const date = isDate(m.old?.z) ? dateValue(v) : null, pct = /%/.test(m.old?.z ?? "");
          if (/^=[^=]/.test(v)) { c.append(mk("f", v.slice(1))); }
          else if (v[0] === "'") text(v.slice(1));
          else if (m.old?.t === "s" && /^0\d/.test(num)) text(v);                       // 0으로 시작하는 번호는 글자로 둔다
          else if (/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(num) && !(m.old?.z === "@") && !/^0\d/.test(num) && num.replace(/\D/g, "").length <= 15) { const n = Number(num); c.append(mk("v", String(pct && Math.abs(n) >= 1 ? +(n / 100).toPrecision(15) : n))); }   // Excel처럼 백분율 칸의 13은 13%
          else if (/^[+-]?(\d+\.?\d*|\.\d+)%$/.test(num) && pct) c.append(mk("v", String(+(parseFloat(num) / 100).toPrecision(15))));
          else if (date !== null) c.append(mk("v", String(date)));
          else if (/^(TRUE|FALSE)$/i.test(v)) { c.setAttribute("t", "b"); c.append(mk("v", /^t/i.test(v) ? "1" : "0")); }
          else text(v);
        }
        [...x.documentElement.children].find((n) => L(n) === "dimension")?.remove();   // 쓰인 범위는 Excel이 다시 잰다
        out.set(s.part, write(x, src));
      }
      // 계산 차례 기록은 지우고(Excel이 새로 만든다), 열 때 모든 수식을 다시 계산하게 한다
      const chain = [...rl.values()].find((r) => /calcChain$/.test(r.type))?.to;
      if (chain && zip.has(chain)) {
        out.set(chain, null);
        const rn = "xl/_rels/workbook.xml.rels", rt = await zip.text(rn), rx = parse(rt); for (const r of [...rx.documentElement.children]) if (/calcChain$/.test(r.getAttribute("Type"))) r.remove(); out.set(rn, write(rx, rt));
        const ct = await zip.text("[Content_Types].xml"), cx = parse(ct); for (const r of [...cx.documentElement.children]) if (r.getAttribute("PartName") === "/" + chain) r.remove(); out.set("[Content_Types].xml", write(cx, ct));
      }
      const usesF = formulas || [...edits.values()].some((v) => /^=/.test(v));
      if (usesF) {
        const bt = await zip.text("xl/workbook.xml"), b = parse(bt), root = b.documentElement; let cp = kids(root, "calcPr")[0];
        if (!cp) { cp = b.createElementNS(root.namespaceURI, (root.prefix ? root.prefix + ":" : "") + "calcPr"); const after = ["definedNames", "externalReferences", "functionGroups", "sheets"].map((n) => kids(root, n)[0]).find(Boolean); after.after(cp); }
        cp.setAttribute("fullCalcOnLoad", "1"); out.set("xl/workbook.xml", write(b, bt));
      }
      return { bytes: await zip.build(out), note: usesF ? "수식 결과는 Excel에서 열 때 다시 계산됩니다." : "" };
    },
  };
}
