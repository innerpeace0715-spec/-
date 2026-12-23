// PDF 안의 진짜 글자 다루기: 덮은 자리의 원래 글자를 쪽 내용에서 빼고, 새로 쓴 글자를 찾기·복사가 되는 글자로 심는다.
// 보이는 모양은 app.js가 그림으로 얹는다(글꼴이 없어도 똑같이 보인다). 여기서 심는 글자는 모양이 비어 있어 보이지 않는다.

const mul = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];
const latin = (b) => { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return s; };
const bytesOf = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
const f = (n) => +n.toFixed(4) + "";
const WS = /[\0\t\n\f\r ]/, END = /[\0\t\n\f\r ()<>[\]{}/%]/;

/** 쪽 내용(글자열)을 명령 단위로 나눈다: { op, args: [{ t: 종류, v: 값 }], from, to } */
function* ops(s) {
  let i = 0, args = [], from = -1;
  const read = () => {
    for (;;) { while (i < s.length && WS.test(s[i])) i++; if (s[i] === "%") { while (i < s.length && s[i] !== "\n" && s[i] !== "\r") i++; } else break; }
    if (i >= s.length) return null;
    const a = i, c = s[i];
    if (c === "(") {
      let d = 1, out = ""; i++;
      while (i < s.length) {
        const k = s[i++];
        if (k === "\\") {
          const n = s[i++];
          if (/[0-7]/.test(n)) { let o = n; while (o.length < 3 && /[0-7]/.test(s[i])) o += s[i++]; out += String.fromCharCode(parseInt(o, 8) & 255); }
          else if (n === "\r") { if (s[i] === "\n") i++; } else if (n !== "\n") out += { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f" }[n] ?? n;
          continue;
        }
        if (k === "(") d++; else if (k === ")" && !--d) break;
        out += k;
      }
      return { t: "str", v: out, a };
    }
    if (c === "<" && s[i + 1] !== "<") { const e = s.indexOf(">", i); if (e < 0) throw new Error("글자열"); let h = s.slice(i + 1, e).replace(/[^0-9a-f]/gi, ""); if (h.length % 2) h += "0"; i = e + 1; return { t: "str", v: h.replace(/../g, (x) => String.fromCharCode(parseInt(x, 16))), a }; }
    if (s.startsWith("<<", i)) { i += 2; for (;;) { const x = read(); if (!x) throw new Error("사전"); if (x.t === "end" && x.v === ">>") break; } return { t: "dict", v: s.slice(a, i), a }; }
    if (s.startsWith(">>", i)) { i += 2; return { t: "end", v: ">>", a }; }
    if (c === "[") { i++; const v = []; for (;;) { const x = read(); if (!x) throw new Error("배열"); if (x.t === "end" && x.v === "]") break; v.push(x); } return { t: "arr", v, a }; }
    if (c === "]" || c === "}" || c === ")" || c === ">") { i++; return { t: "end", v: c, a }; }
    if (c === "{") { i++; return { t: "op", v: c, a }; }
    if (c === "/") { i++; while (i < s.length && !END.test(s[i])) i++; return { t: "name", v: s.slice(a + 1, i).replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), a }; }
    while (i < s.length && !END.test(s[i])) i++;
    const w = s.slice(a, i);
    return /^[+-]?[\d.]/.test(w) || /^[+-]+[\d.]/.test(w) ? { t: "num", v: parseFloat(w.replace(/^[+-]*-/, "-")) || 0, a } : { t: "op", v: w, a };
  };
  for (;;) {
    const x = read(); if (!x) return;
    if (from < 0) from = x.a;
    if (x.t !== "op" || /^(true|false|null)$/.test(x.v)) { args.push(x); continue; }
    if (x.v === "BI") {   // 쪽 안에 바로 든 그림: EI까지 통째로 지나간다
      const m = /[\0\t\n\f\r ]ID[\0\t\n\f\r ]/g; m.lastIndex = i - 1; const id = m.exec(s); if (!id) throw new Error("그림");
      const z = /[\0\t\n\f\r ]EI(?=[\0\t\n\f\r ]|$)/g; z.lastIndex = m.lastIndex; let e;
      do { e = z.exec(s); if (!e) throw new Error("그림"); } while (/[^\t\n\f\r -~]/.test(s.slice(z.lastIndex, z.lastIndex + 12)));   // 그림 자료 속의 우연한 EI는 뒤가 글이 아니다
      i = z.lastIndex;
    }
    yield { op: x.v, args, from, to: i };
    args = []; from = -1;
  }
}

/** 글꼴에서 글자 부호 하나의 길이와 너비를 읽는 함수. 모르는 부호 체계면 null. */
function fontReader(L, doc, dict) {
  const { PDFName: N, PDFArray, PDFDict, PDFNumber, PDFRawStream } = L, get = (d, k) => d.lookup(N.of(k)), num = (x, d) => (x instanceof PDFNumber ? x.asNumber() : d);
  const sub = String(get(dict, "Subtype")), name = String(get(dict, "BaseFont") ?? "");
  if (sub === "/Type0") {
    const enc = get(dict, "Encoding"), d = get(dict, "DescendantFonts")?.lookup?.(0);
    const en = String(enc);
    if (!d || /V$/.test(en)) return null;   // 세로쓰기는 다루지 않는다
    const dw = num(get(d, "DW"), 1000), map = new Map(), w = get(d, "W");
    const identity = en === "/Identity-H" || enc instanceof PDFRawStream;
    if (identity && w instanceof PDFArray) for (let i = 0; i < w.size();) {
      const a = num(w.lookup(i), 0), b = w.lookup(i + 1);
      if (b instanceof PDFArray) { for (let k = 0; k < b.size(); k++) map.set(a + k, num(b.lookup(k), dw)); i += 2; }
      else { const to = num(b, a), v = num(w.lookup(i + 2), dw); for (let k = a; k <= to && k - a < 70000; k++) map.set(k, v); i += 3; }
    }
    const two = identity || /UCS2|UTF16/.test(en);
    return (s, i) => { if (!two && s.charCodeAt(i) < 0x81) return [1, 0.5, 1]; const c = (s.charCodeAt(i) << 8) | (s.charCodeAt(i + 1) || 0); return [2, (map.get(c) ?? dw) / 1000, 2]; };
  }
  const ws = get(dict, "Widths"), first = num(get(dict, "FirstChar"), 0), fd = get(dict, "FontDescriptor"), miss = fd instanceof PDFDict ? num(get(fd, "MissingWidth"), 0) : 0;
  let unit = 0.001;
  if (sub === "/Type3") unit = Math.abs(num(get(dict, "FontMatrix")?.lookup?.(0), 0.001));
  let cx = null;
  const std = (c) => { if (/Courier/i.test(name)) return 0.6; cx ??= document.createElement("canvas").getContext("2d"); cx.font = `${/Bold/i.test(name) ? "bold " : ""}100px ${/Times/i.test(name) ? '"Times New Roman", "Liberation Serif", serif' : 'Arial, "Liberation Sans", sans-serif'}`; return cx.measureText(String.fromCharCode(c)).width / 100; };
  return (s, i) => { const c = s.charCodeAt(i); return [1, ws instanceof PDFArray ? (c - first >= 0 && c - first < ws.size() ? num(ws.lookup(c - first), miss) : miss) * unit : std(c), 1]; };
}

/** 쪽 내용을 글자열로. 풀 수 없으면 null */
function contentOf(L, doc, page) {
  const { PDFArray, PDFRawStream, decodePDFRawStream } = L;
  const c = page.node.Contents(), streams = c instanceof PDFArray ? c.asArray().map((r) => doc.context.lookup(r)) : c ? [c] : [];
  if (!streams.length) return "";
  try { return streams.some((x) => !(x instanceof PDFRawStream)) ? null : streams.map((x) => latin(decodePDFRawStream(x).decode())).join("\n"); } catch { return null; }
}
/** 자료 묶음에서 이름으로 찾기: entry(res, "XObject", "Im0") */
function entry(L, res, kind, name) { const { PDFName: N, PDFDict } = L; const d = res?.lookup(N.of(kind)); return d instanceof PDFDict ? d.lookup(N.of(name)) : undefined; }
/** 그려 넣는 것(그림 또는 그림이 든 묶음)을 따라가 그림마다 fn({ m: 자리, x: 그림, see: 비치는가, top: 쪽에서 바로 부른 그림인가 }) */
function eachImage(L, res, name, ctm, see, fn, depth = 0) {
  const { PDFName: N, PDFArray, PDFNumber, PDFBool, decodePDFRawStream } = L;
  const x = entry(L, res, "XObject", name), sub = String(x?.dict?.get(N.of("Subtype")));
  if (sub === "/Image") return fn({ m: ctm, x, see: see || !!x.dict.get(N.of("SMask")) || !!x.dict.get(N.of("Mask")) || x.dict.lookup(N.of("ImageMask")) === PDFBool.True, top: !depth, name });
  if (sub !== "/Form" || depth > 6) return;
  const mt = x.dict.lookup(N.of("Matrix")), inner = x.dict.lookup(N.of("Resources")) ?? res;
  let m = mt instanceof PDFArray ? mul(mt.asArray().map((v) => (v instanceof PDFNumber ? v.asNumber() : 0)), ctm) : ctm, a = see;
  const stack = [];
  let s; try { s = latin(decodePDFRawStream(x).decode()); } catch { return; }
  for (const { op, args } of ops(s)) {
    if (op === "q") stack.push([m, a]); else if (op === "Q") [m, a] = stack.pop() ?? [m, a];
    else if (op === "cm") m = mul(args.map((q) => q.v), m);
    else if (op === "gs") a = thin(L, inner, args[0]?.v) ?? a;
    else if (op === "Do") eachImage(L, inner, args[0]?.v, m, a, fn, depth + 1);
  }
}
/** 그림 상태가 비치게 만드는가(정해져 있지 않으면 undefined) */
function thin(L, res, name) { const { PDFName: N, PDFNumber } = L, v = entry(L, res, "ExtGState", name)?.lookup?.(N.of("ca")); return v instanceof PDFNumber ? v.asNumber() < 0.99 : undefined; }
/** plantText가 심은(모양이 빈) 글꼴인가 */
function isGhost(L, dict) {
  const { PDFName: N, PDFDict, PDFRawStream, PDFStream, decodePDFRawStream } = L;
  if (String(dict.lookup(N.of("Subtype"))) !== "/Type3") return false;
  const cp = dict.lookup(N.of("CharProcs")); if (!(cp instanceof PDFDict)) return false;
  return cp.entries().slice(0, 3).every(([, r]) => { const g = dict.context.lookup(r); try { return g instanceof PDFStream && /^\s*[\d.-]+\s+0\s+d0\s*$/.test(latin(g instanceof PDFRawStream ? decodePDFRawStream(g).decode() : g.getContents())); } catch { return false; } });
}
const hits = (m, boxes) => { const xs = [m[4], m[4] + m[0], m[4] + m[2], m[4] + m[0] + m[2]], ys = [m[5], m[5] + m[1], m[5] + m[3], m[5] + m[1] + m[3]]; return boxes.some((b) => { const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; return cx > Math.min(...xs) && cx < Math.max(...xs) && cy > Math.min(...ys) && cy < Math.max(...ys); }); };
/** 전에 이 앱이 얹은 투명한 덧그림에서 상자 안을 지운 사본. 다룰 수 없는 꼴이면 null. ink: 지운 자리에 그려진 것이 있었는가 */
function wipe(L, doc, { m, x }, boxes) {
  const { PDFName: N, PDFNumber, PDFRawStream, decodePDFRawStream } = L, get = (d, k) => d.lookup(N.of(k)), num = (d, k) => { const v = get(d, k); return v instanceof PDFNumber ? v.asNumber() : 0; };
  const mask = get(x.dict, "SMask"), W = num(x.dict, "Width"), H = num(x.dict, "Height"), det = m[0] * m[3] - m[1] * m[2];
  if (!(x instanceof PDFRawStream && mask instanceof PDFRawStream) || !W || !H || !det || num(mask.dict, "Width") !== W || num(mask.dict, "Height") !== H) return null;
  const plain = (d, cs) => num(d, "BitsPerComponent") === 8 && String(get(d, "ColorSpace")) === cs && !get(d, "DecodeParms");
  if (!plain(x.dict, "/DeviceRGB") || !plain(mask.dict, "/DeviceGray")) return null;
  const rgb = Uint8Array.from(decodePDFRawStream(x).decode()), al = Uint8Array.from(decodePDFRawStream(mask).decode());
  if (rgb.length < W * H * 3 || al.length < W * H) return null;
  let ink = false;
  for (const b of boxes) {
    const U = [], V = [];
    for (const [px, py] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]]) { const dx = px - m[4], dy = py - m[5]; U.push((dx * m[3] - dy * m[2]) / det); V.push((dy * m[0] - dx * m[1]) / det); }
    const lim = (v, n) => Math.min(n, Math.max(0, v)), x0 = lim(Math.floor(Math.min(...U) * W), W), x1 = lim(Math.ceil(Math.max(...U) * W), W), y0 = lim(Math.floor((1 - Math.max(...V)) * H), H), y1 = lim(Math.ceil((1 - Math.min(...V)) * H), H);
    for (let y = y0; y < y1; y++) { for (let i = y * W + x0; !ink && i < y * W + x1; i++) ink = al[i] > 40; rgb.fill(0, (y * W + x0) * 3, (y * W + x1) * 3); al.fill(0, y * W + x0, y * W + x1); }
  }
  const cx = doc.context, base = { Type: "XObject", Subtype: "Image", Width: W, Height: H, BitsPerComponent: 8 };
  return { ink, ref: cx.register(cx.flateStream(rgb, { ...base, ColorSpace: "DeviceRGB", SMask: cx.register(cx.flateStream(al, { ...base, ColorSpace: "DeviceGray" })) })) };
}
/** 쪽의 자료 묶음에서 kind의 name을 이 쪽에서만 ref로 바꾼다 */
function swap(L, page, kind, name, ref) {
  const { PDFName: N } = L, res = page.node.Resources().clone(), d = res.lookup(N.of(kind)).clone();
  d.set(N.of(name), ref); res.set(N.of(kind), d); page.node.set(N.of("Resources"), res);
}
/** 쪽이 부르는 그림·표시 묶음의 이름. prune에 넘긴다. */
export function takenBy(L, doc, page) {
  const { PDFName: N } = L, res = page.node.Resources(), s = contentOf(L, doc, page) ?? "", names = new Set();
  for (const m of s.matchAll(/\/([^\s()<>[\]{}/%]+)\s*(?:Do|BDC)\b/g)) names.add(m[1]);
  return { dicts: ["XObject", "Properties"].map((k) => res?.lookup(N.of(k))).filter((d) => d?.delete), names };
}
/** 여러 쪽이 함께 쓰는 자료 묶음에서, 비우거나 지운 쪽만 쓰던 그림을 뺀다(남겨 두면 파일에 원본 그림이 남는다). */
export function prune(L, doc, taken) {
  const { PDFName: N } = L, pages = doc.getPages();
  for (const { dicts, names } of taken) for (const dict of dicts) {
    const users = pages.filter((p) => ["XObject", "Properties"].some((k) => p.node.Resources()?.lookup(N.of(k)) === dict)).map((p) => contentOf(L, doc, p));
    if (users.includes(null)) continue;
    // 묶음(Form)이 제 자료 없이 쪽의 것을 빌려 쓰면 그 속의 이름도 쓰는 것으로 본다
    for (const [, r] of dict.entries()) { const x = doc.context.lookup(r); if (String(x?.dict?.get(N.of("Subtype"))) === "/Form" && !x.dict.get(N.of("Resources"))) try { users.push(latin(L.decodePDFRawStream(x).decode())); } catch {} }
    const all = users.join("\n"), used = new Set([...all.matchAll(/\/([^\s()<>[\]{}/%]+)/g)].map((m) => m[1]));
    for (const n of names) if (!used.has(n)) for (const [k] of dict.entries()) if (String(k) === "/" + n) dict.delete(k);
  }
}

/**
 * 쪽에서 상자(PDF 좌표 [x0,y0,x1,y1])들 안에 든 글자를 뺀다. 뒤따르는 글자의 자리는 그대로 둔다.
 * @returns { n: 뺀 글자 수(뺄 수 없으면 0), hidden: 뺀 글자가 보이지 않는 글자였는가(스캔한 그림 위의 글자 층이라, 보이는 글은 그림 속에 남는다) }
 */
export function stripText(L, doc, page, boxes) {
  const { PDFName: N, PDFDict } = L;
  const s = contentOf(L, doc, page), res = page.node.Resources();
  if (!s) return { n: 0, hidden: false };
  const fonts = page.node.Resources()?.lookup(N.of("Font")), cache = new Map();
  const font = (n) => { if (!cache.has(n)) { let r = null; try { const d = fonts instanceof PDFDict && fonts.lookup(N.of(n)); if (d) { r = fontReader(L, doc, d); if (r && isGhost(L, d)) r.ghost = true; } } catch {} cache.set(n, r); } return cache.get(n); };
  const g0 = { ctm: [1, 0, 0, 1, 0, 0], font: null, size: 0, tc: 0, tw: 0, th: 1, tl: 0, rise: 0, tr: 0, see: false };
  let g = { ...g0 }, tm = [1, 0, 0, 1, 0, 0], lm = tm, n = 0;
  const stack = [], marks = [], cuts = [];   // cuts: [시작, 끝, 새 글]
  let hidden = false;
  let ghost = false;
  const under = [];   // 상자 자리에 놓인 그림들
  const show = (list) => {   // list: 글자열과 간격 조정 숫자
    const out = []; let hit = 0;
    for (const x of list) {
      if (x.t === "num") { out.push(f(x.v)); tm = mul([1, 0, 0, 1, (-x.v / 1000) * g.size * g.th, 0], tm); continue; }
      if (x.t !== "str") continue;
      const read = g.font; if (!read) return null;
      let keep = "";
      for (let i = 0; i < x.v.length;) {
        const [len, w, wide] = read(x.v, i), raw = x.v.slice(i, i + len); i += len;
        const adv = w * g.size + g.tc + (wide === 1 && raw === " " ? g.tw : 0);
        const m = mul(tm, g.ctm), ux = (w * g.size * g.th) / 2, uy = g.rise + g.size * 0.32;
        const px = m[0] * ux + m[2] * uy + m[4], py = m[1] * ux + m[3] * uy + m[5];
        if (boxes.some((b) => px >= b[0] && px <= b[2] && py >= b[1] && py <= b[3])) {
          hit++; if (read.ghost) ghost = true; else if (g.tr === 3 || g.tr === 7) hidden = true; if (keep) { out.push(hex(keep)); keep = ""; }
          if (g.size) out.push(f((-adv / g.size) * 1000));
        } else keep += raw;
        tm = mul([1, 0, 0, 1, adv * g.th, 0], tm);
      }
      if (keep) out.push(hex(keep));
    }
    if (hit) for (const k of marks) if (k?.v && !k.cut) { k.cut = true; if (k.dict) for (const q of ["ActualText", "Alt", "E"]) k.dict.delete(N.of(q)); else cuts.push([k.a, k.a + k.v.length, "<<>>"]); }   // 묶음에 따로 적힌 원래 글(ActualText)도 지운다
    n += hit;
    return hit ? `[${out.join(" ")}] TJ` : null;
  };
  const hex = (v) => "<" + [...v].map((k) => k.charCodeAt(0).toString(16).padStart(2, "0")).join("") + ">";
  const line = (x, y) => { lm = mul([1, 0, 0, 1, x, y], lm); tm = lm; };
  for (const { op, args, from, to } of ops(s)) {
    const v = args.map((a) => a.v); let r = null;
    if (op === "q") stack.push({ ...g }); else if (op === "Q") g = stack.pop() ?? { ...g0 };
    else if (op === "cm") g.ctm = mul(v, g.ctm);
    else if (op === "BT") tm = lm = [1, 0, 0, 1, 0, 0];
    else if (op === "Tf") { g.font = font(v[0]); g.size = v[1]; }
    else if (op === "Tc") g.tc = v[0]; else if (op === "Tw") g.tw = v[0]; else if (op === "Tz") g.th = v[0] / 100; else if (op === "TL") g.tl = v[0]; else if (op === "Ts") g.rise = v[0]; else if (op === "Tr") g.tr = v[0];
    else if (op === "gs") g.see = thin(L, res, v[0]) ?? g.see;
    else if (op === "Do") eachImage(L, res, v[0], g.ctm, g.see, (q) => { if (hits(q.m, boxes)) { under.push(q); if (n && !ghost && !q.see) hidden = true; } });   // 글자 위에 그림을 덮은 스캔 문서
    else if (op === "Tm") tm = lm = v.slice(0, 6); else if (op === "Td") line(v[0], v[1]); else if (op === "TD") { g.tl = -v[1]; line(v[0], v[1]); } else if (op === "T*") line(0, -g.tl);
    else if (op === "Tj") r = show(args); else if (op === "TJ") r = show(args[0]?.v ?? []);
    else if (op === "'") { line(0, -g.tl); r = show(args); if (r) r = "T* " + r; }
    else if (op === '"') { g.tw = v[0]; g.tc = v[1]; line(0, -g.tl); r = show(args.slice(2)); if (r) r = `${f(v[0])} Tw ${f(v[1])} Tc T* ${r}`; }
    else if (op === "BDC") marks.push(args[1]?.t === "dict" && /ActualText|\/Alt/.test(args[1].v) ? args[1] : args[1]?.t === "name" ? { v: "-", dict: entry(L, res, "Properties", args[1].v) } : null); else if (op === "BMC") marks.push(null); else if (op === "EMC") marks.pop();
    if (r) cuts.push([from, to, r]);
  }
  if (!n) return { n: 0, hidden: false };
  let out = "", at = 0;
  for (const [a, b, t] of cuts.sort((x, y) => x[0] - y[0])) { out += s.slice(at, a) + t; at = b; }
  page.node.set(N.of("Contents"), doc.context.register(doc.context.flateStream(bytesOf(out + s.slice(at)))));
  // 이 앱이 심은 글자를 뺐다: 보이는 글은 그 아래 그림에 있다. 덧그림이면 그 자리를 지우고, 쪽 그림이면 새로 만들게 한다.
  const taken = [];
  if (ghost) {
    let ink = false;
    for (const q of under) if (q.x.dict.get(N.of("SMask"))) {
      const w = q.top ? wipe(L, doc, q, boxes) : null;
      if (!w) { hidden = true; continue; }
      ink ||= w.ink; taken.push({ dicts: [page.node.Resources().lookup(N.of("XObject"))], names: new Set([q.name]) }); swap(L, page, "XObject", q.name, w.ref);
    }
    if (!ink && under.some((q) => !q.see)) hidden = true;
  }
  forget(L, doc, page);
  return { n, hidden, taken };
}
/** 쪽에 딸린 사본(작은 그림, 태그에 따로 적힌 글)에 옛 글이 남지 않게 한다. */
function forget(L, doc, page) {
  const { PDFName: N, PDFDict } = L;
  for (const k of ["Thumb", "PieceInfo", "Metadata"]) page.node.delete(N.of(k));
  const me = String(page.ref), pg = N.of("Pg"), { PDFArray } = L;
  /** 태그가 이 쪽의 것인가: 자기나 윗 태그, 또는 딸린 것에 적힌 쪽으로 가린다. 알 수 없으면 이 쪽의 것으로 본다. */
  const mine = (x) => {
    let sure = false;
    const down = (d, n) => { if (!(d instanceof PDFDict) || n > 30) return false; const v = d.get(pg); if (v) { sure = true; if (String(v) === me) return true; } const k = d.lookup(N.of("K")); return (k instanceof PDFArray ? k.asArray().map((r) => doc.context.lookup(r)) : [k]).some((c) => down(c, n + 1)); };
    if (down(x, 0)) return true;
    if (sure) return false;
    for (let u = x.lookup(N.of("P")), n = 0; u instanceof PDFDict && n < 60; u = u.lookup(N.of("P")), n++) { const v = u.get(pg); if (v) return String(v) === me; }
    return true;
  };
  for (const [, x] of doc.context.enumerateIndirectObjects()) if (x instanceof PDFDict && x.get(N.of("S")) && x.get(N.of("P")) && ["ActualText", "Alt", "E"].some((k) => x.get(N.of(k))) && mine(x)) for (const k of ["ActualText", "Alt", "E"]) x.delete(N.of(k));
}
/** 쪽의 원래 내용(글·그림)을 모두 버리고 빈 쪽으로 만든다. 새 그림을 넣기 전에 부른다. 링크·메모·입력 칸은 남기되, 고친 자리에 걸친 메모는 옛 글을 담고 있을 수 있어 뺀다. */
export function emptyPage(L, doc, page, boxes = []) {
  const { PDFName: N, PDFDict, PDFArray, PDFNumber } = L, cx = doc.context;
  page.node.set(N.of("Contents"), cx.register(cx.stream("")));
  page.node.set(N.of("Resources"), cx.obj({}));
  const an = page.node.lookup(N.of("Annots"));
  if (an instanceof PDFArray) page.node.set(N.of("Annots"), cx.obj(an.asArray().filter((r) => {
    const a = cx.lookup(r); if (!(a instanceof PDFDict)) return false;
    if (["/Link", "/Widget"].includes(String(a.get(N.of("Subtype"))))) return true;
    const q = a.lookup(N.of("Rect")), v = q instanceof PDFArray ? q.asArray().map((n) => { n = cx.lookup(n); return n instanceof PDFNumber ? n.asNumber() : 0; }) : null;
    return !v || !boxes.some((b) => Math.min(v[0], v[2]) < b[2] && Math.max(v[0], v[2]) > b[0] && Math.min(v[1], v[3]) < b[3] && Math.max(v[1], v[3]) > b[1]);
  })));
  for (const k of ["Group", "B", "AA"]) page.node.delete(N.of(k));
  forget(L, doc, page);
}
/**
 * 몇 쪽만 옮겨 담은 문서에서, 담지 않은 쪽을 가리키는 것을 모두 끊는다.
 * 링크의 목적지뿐 아니라 메모·입력 칸이 제 쪽을 가리키는 /P로도 고치기 전 쪽이 사본으로 딸려 들어온다.
 */
export function cutLinks(L, doc, pages) {
  const { PDFName: N, PDFDict, PDFArray, PDFRef, PDFStream, PDFNull } = L, cx = doc.context, have = new Set(pages.map((p) => String(p.ref)));
  const away = (r) => { if (!(r instanceof PDFRef) || have.has(String(r))) return false; const d = cx.lookup(r); return d instanceof PDFDict && String(d.get(N.of("Type"))) === "/Page"; };
  // 담은 쪽끼리의 링크도 사본을 가리킨다: 내용이 같은 객체인 쪽이 하나뿐이면 그 쪽으로 잇는다
  const key = (d) => { const c = d.get(N.of("Contents")); return c ? String(c) : ""; }, twins = new Map();
  for (const p of pages) { const k = key(p.node); if (k) twins.set(k, twins.has(k) ? null : p.ref); }
  const twin = (r) => twins.get(key(cx.lookup(r))) ?? null;
  const seen = new Set();
  for (const p of pages) {
    const todo = [p.node];
    while (todo.length) {
      let x = todo.pop(); if (x instanceof PDFRef) x = cx.lookup(x);
      if (x instanceof PDFStream) x = x.dict;
      if (!x || seen.has(x)) continue;
      seen.add(x);
      if (x instanceof PDFArray) { for (let i = 0; i < x.size(); i++) { const v = x.get(i); if (away(v)) x.set(i, twin(v) ?? PDFNull); else todo.push(v); } continue; }
      if (!(x instanceof PDFDict)) continue;
      for (const [k, v] of x.entries()) {
        if (x === p.node && String(k) === "/Parent") continue;   // 쪽 나무
        const d = v instanceof PDFRef ? cx.lookup(v) : v;
        if (away(v)) { const t = String(k) === "/P" ? p.ref : twin(v); if (t) x.set(k, t); else x.delete(k); }
        else if (d instanceof PDFArray && d.size() && away(d.get(0)) && !twin(d.get(0)) && /^\/(Dest|D)$/.test(String(k))) x.delete(k);
        else todo.push(v);
      }
    }
    p.node.delete(N.of("B"));
  }
}

/**
 * 보이지 않는 진짜 글자를 심는다(찾기·복사용). lines: [{ text, o: 밑줄 왼쪽 끝, x: 밑줄 오른쪽 끝, up: 글자 한 칸 위 } — 모두 PDF 좌표, widths: 글자마다 너비 비율]
 */
export function plantText(L, doc, page, lines) {
  const { PDFName: N } = L, cx = doc.context, codes = new Map();
  let body = "";
  const fontOf = (k) => `Tx${k}`;
  for (const { text, o, x, up, widths } of lines) {
    const ch = [...text], sum = widths.reduce((a, b) => a + b, 0);
    if (!ch.length || !sum) continue;
    const u = [(x[0] - o[0]) / sum, (x[1] - o[1]) / sum], v = [up[0] - o[0], up[1] - o[1]];   // 너비 1이 가로로 얼마인가
    body += `BT ${[u[0], u[1], v[0], v[1], o[0], o[1]].map(f).join(" ")} Tm\n`;
    let cur = -1, run = "";
    ch.forEach((c, i) => {
      const w = Math.round(widths[i] * 1000), key = c + "\0" + w;
      if (!codes.has(key)) codes.set(key, codes.size);
      const k = codes.get(key), font = Math.floor(k / 250);
      if (font !== cur) { if (run) body += `<${run}> Tj\n`; run = ""; body += `/${fontOf(font)} 1 Tf\n`; cur = font; }
      run += ((k % 250) + 1).toString(16).padStart(2, "0");
    });
    body += `<${run}> Tj ET\n`;
  }
  if (!body) return;
  const all = [...codes.keys()].map((k) => { const [c, w] = k.split("\0"); return { c, w: +w }; }), dict = {};
  for (let k = 0; k * 250 < all.length; k++) {
    const set = all.slice(k * 250, k * 250 + 250), id = (i) => "g" + (i + 1);
    const u16 = (c) => Array.from({ length: c.length }, (_, i) => c.charCodeAt(i).toString(16).padStart(4, "0")).join("");
    let map = "/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /T def /CMapType 2 def 1 begincodespacerange <00> <ff> endcodespacerange\n";
    for (let i = 0; i < set.length; i += 100) { const q = set.slice(i, i + 100); map += `${q.length} beginbfchar\n${q.map((e, j) => `<${(i + j + 1).toString(16).padStart(2, "0")}> <${u16(e.c)}>`).join("\n")}\nendbfchar\n`; }
    map += "endcmap end end";
    dict[fontOf(k)] = cx.register(cx.obj({
      Type: "Font", Subtype: "Type3", FontBBox: [0, 0, 1000, 1000], FontMatrix: [0.001, 0, 0, 0.001, 0, 0], FirstChar: 1, LastChar: set.length, Widths: set.map((e) => e.w), Resources: {},
      CharProcs: Object.fromEntries(set.map((e, i) => [id(i), cx.register(cx.stream(`${e.w} 0 d0`))])),
      Encoding: { Type: "Encoding", Differences: [1, ...set.map((_, i) => N.of(id(i)))] }, ToUnicode: cx.register(cx.flateStream(map)),
    }));
  }
  // 글꼴 이름표는 이 쪽만의 것으로 떼어 넣는다(다른 쪽과 함께 쓰는 자료를 건드리지 않게)
  const res = (page.node.Resources() ?? cx.obj({})).clone(), old = res.lookup(N.of("Font")), fonts = old ? old.clone() : cx.obj({}), names = {};
  for (const [n, ref] of Object.entries(dict)) { let m = n; while (fonts.get(N.of(m))) m += "x"; names[n] = m; fonts.set(N.of(m), ref); }
  res.set(N.of("Font"), fonts); page.node.set(N.of("Resources"), res);
  const text = body.replace(/^\/(Tx\d+) /gm, (_, n) => `/${names[n]} `);
  const { PDFArray } = L, c = page.node.Contents(), list = cx.obj([]);
  list.push(cx.register(cx.stream("q\n")));
  if (c instanceof PDFArray) c.asArray().forEach((r) => list.push(r)); else if (c) list.push(page.node.get(N.of("Contents")));
  list.push(cx.register(cx.stream(`\nQ\nq\n${text}Q\n`)));
  page.node.set(N.of("Contents"), list);
}

/** 어디에서도 쓰이지 않는 것(지운 쪽·뺀 글자의 옛 내용)을 파일에서 없앤다. gone: 지운 쪽들의 참조 */
export function sweep(L, doc, gone = []) {
  const { PDFRef, PDFDict, PDFArray, PDFStream } = L, cx = doc.context, dead = new Set(gone.map(String)), live = new Set();
  const todo = [cx.trailerInfo.Root, cx.trailerInfo.Info, cx.trailerInfo.Encrypt].filter(Boolean);
  while (todo.length) {
    const x = todo.pop();
    if (x instanceof PDFRef) { const k = String(x); if (dead.has(k) || live.has(k)) continue; live.add(k); const o = cx.lookup(x); if (o) todo.push(o); }
    else if (x instanceof PDFDict) { for (const [, v] of x.entries()) todo.push(v); }
    else if (x instanceof PDFArray) todo.push(...x.asArray());
    else if (x instanceof PDFStream) todo.push(x.dict);
  }
  for (const [ref] of cx.enumerateIndirectObjects()) if (!live.has(String(ref))) cx.delete(ref);
}
