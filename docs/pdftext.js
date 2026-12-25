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
  const { PDFArray } = L;
  const c = page.node.Contents(), streams = c instanceof PDFArray ? c.asArray().map((r) => doc.context.lookup(r)) : c ? [c] : [];
  const parts = streams.filter(Boolean).map((x) => streamText(L, x));
  return parts.includes(null) ? null : parts.join("\n");
}
/** 묶음 하나의 내용(저장된 것과 이번에 덧그린 것 모두). 풀 수 없으면 null */
function streamText(L, x) {
  try { return latin(x instanceof L.PDFRawStream ? L.decodePDFRawStream(x).decode() : x.getUnencodedContents ? x.getUnencodedContents() : x.getContents()); } catch { return null; }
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
function thin(L, res, name, under = 0.99) { const { PDFName: N, PDFNumber } = L, v = entry(L, res, "ExtGState", name)?.lookup?.(N.of("ca")); return v instanceof PDFNumber ? v.asNumber() < under : undefined; }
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
/**
 * 쪽마다 실제로 쓰는 자료(그림·무늬·표시 묶음 등)만 남긴다. 여러 쪽이 자료 묶음 하나를 함께 쓰거나 쓰지도 않는 것을 적어 두면,
 * 지우거나 고친 쪽의 그림이 다른 쪽에 매달려 파일에 남는다. 내용을 풀 수 없는 쪽은 그대로 둔다.
 * @param tick 오래 걸릴 때 화면이 멈추지 않도록 가끔 부른다
 */
export async function slim(L, doc, tick) {
  const { PDFName: N, PDFDict, PDFArray, PDFStream } = L, cx = doc.context, KINDS = ["XObject", "Pattern", "Properties", "ExtGState", "Shading"];
  const plain = (n) => n.replace(/^\//, "").replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
  const words = new Map();   // 묶음 → 그 안에 나오는 이름들(풀 수 없으면 null)
  const wordsIn = (t) => (t === null ? null : new Set([...t.matchAll(/\/([^\s()<>[\]{}/%]+)/g)].map((m) => plain(m[1]))));
  const wordsOf = (x) => { if (!words.has(x)) words.set(x, wordsIn(streamText(L, x))); return words.get(x); };
  const done = new Map();
  /** 이름들이 자료 묶음 res에서 부르는 것 모두. 제 자료 없이 빌려 쓰는 묶음은 그 속의 이름까지 더한다. */
  const reach = (res, names) => {
    const all = new Set(names), todo = [...names];
    while (todo.length) {
      const n = todo.pop();
      for (const kind of ["XObject", "Pattern", "Font"]) {
        const x = entry(L, res, kind, n), d = x instanceof PDFStream ? x.dict : x instanceof PDFDict ? x : null;
        if (!d || d.lookup(N.of("Resources"))) {
          if (!(x instanceof PDFStream)) continue;
          const lent = own(x); if (!lent) return null;   // 제 자료에 없어 쪽의 자료를 빌리는 이름
          for (const m of lent) if (!all.has(m)) { all.add(m); todo.push(m); }
          continue;
        }
        const inner = x instanceof PDFStream ? [x] : (d.lookup(N.of("CharProcs"))?.entries?.() ?? []).map(([, r]) => cx.lookup(r)).filter((q) => q instanceof PDFStream);
        for (const q of inner) { if (q instanceof PDFStream && q.dict.get(N.of("Subtype")) === N.of("Image")) continue; const w = wordsOf(q); if (!w) return null; for (const m of w) if (!all.has(m)) { all.add(m); todo.push(m); } }
      }
    }
    return all;
  };
  const cut = (res, all) => {   // 쓰는 것만 담은 사본. 뺄 것이 없으면 원래 것
    if (!all) return res;
    let out = null;
    for (const kind of KINDS) {
      const d = res.lookup(N.of(kind)); if (!(d instanceof PDFDict)) continue;
      const drop = d.entries().filter(([k]) => !all.has(plain(String(k)))); if (!drop.length) continue;
      const c = d.clone(); drop.forEach(([k]) => c.delete(k)); (out ??= res.clone()).set(N.of(kind), c);
    }
    return out ?? res;
  };
  /** 제 자료를 가진 묶음(Form·무늬)을 줄인다. 돌려주는 값: 그 자료에 없는 이름들(알 수 없으면 null) */
  const own = (x) => {
    if (done.has(x)) return done.get(x); done.set(x, []);
    const r = x.dict.lookup(N.of("Resources")); if (!(r instanceof PDFDict)) return [];
    if (x.dict.get(N.of("Subtype")) === N.of("Image")) return [];
    const w = wordsOf(x), all = w && reach(r, w), c = cut(r, all); if (c !== r) x.dict.set(N.of("Resources"), c);
    const lent = all && [...all].filter((n) => ![...KINDS, "Font", "ColorSpace"].some((k) => entry(L, r, k, n))); done.set(x, lent); return lent;
  };
  const looks = (d, n = 0) => { if (d instanceof PDFStream) own(d); else if (d instanceof PDFDict && n < 3) for (const [, v] of d.entries()) looks(cx.lookup(v), n + 1); };
  const pages = doc.getPages();
  for (const [i, p] of pages.entries()) {
    if (i % 40 === 39) await tick?.();
    const res = p.node.Resources(), t = contentOf(L, doc, p);
    if (res instanceof PDFDict && t !== null) { const c = cut(res, reach(res, wordsIn(t))); if (c !== res) p.node.set(N.of("Resources"), c); }
    const an = p.node.lookup(N.of("Annots"));
    if (an instanceof PDFArray) for (let k = 0; k < an.size(); k++) { const a = an.lookup(k); if (a instanceof PDFDict) looks(a.lookup(N.of("AP"))); }
  }
}

// ───────── 쪽 옮겨 담기 ─────────
/** 한 쪽 객체를 두 자리에 쓰는 문서: 한쪽만 고쳐도 둘 다 바뀌지 않게 따로 떼어 놓는다. */
export function untwin(L, doc) {
  const { PDFName: N, PDFDict, PDFArray, PDFRef } = L, cx = doc.context, seen = new Set();
  const go = (d, n) => {
    const k = d instanceof PDFDict && d.lookup(N.of("Kids")); if (!(k instanceof PDFArray) || n > 50) return;
    k.asArray().forEach((r, i) => {
      const c = cx.lookup(r); if (!(c instanceof PDFDict) || !(r instanceof PDFRef)) return;
      if (c.get(N.of("Kids"))) return seen.has(String(r)) ? undefined : (seen.add(String(r)), go(c, n + 1));
      if (seen.has(String(r))) k.set(i, cx.register(c.clone(cx))); else seen.add(String(r));
    });
  };
  go(doc.catalog.lookup(N.of("Pages")), 0);
}
/** 쪽 번호표(i, ii, 1, 2 …)를 바뀐 쪽 차례에 맞춘다. olds: 새 쪽마다 원래 몇째 쪽이었는지(새로 들어온 쪽은 -1) */
export function relabel(L, doc, olds) {
  const { PDFName: N, PDFDict, PDFArray } = L, cx = doc.context, key = N.of("PageLabels"), root = doc.catalog.lookup(key), list = [];
  if (!(root instanceof PDFDict)) return;
  const go = (d, n) => { if (!(d instanceof PDFDict) || n > 30) return; const l = d.lookup(N.of("Nums")), k = d.lookup(N.of("Kids")); if (l instanceof PDFArray) for (let i = 0; i + 1 < l.size(); i += 2) { const v = l.lookup(i + 1); if (v instanceof PDFDict) list.push([l.lookup(i).asNumber(), v]); } if (k instanceof PDFArray) for (let i = 0; i < k.size(); i++) go(k.lookup(i), n + 1); };
  go(root, 0); list.sort((a, b) => a[0] - b[0]);
  const nums = []; let prev = null;
  olds.forEach((o, i) => {
    const at = o < 0 ? null : list.findLast((q) => q[0] <= o), no = at ? (at[1].lookup(N.of("St"))?.asNumber?.() ?? 1) + o - at[0] : i + 1, from = at?.[1] ?? null;
    if (!prev || prev.from !== from || prev.no + 1 !== no) { const d = from ? from.clone(cx) : cx.obj({ S: "D" }); d.set(N.of("St"), cx.obj(no)); nums.push(cx.obj(i), d); }
    prev = { from, no };
  });
  doc.catalog.set(key, cx.obj({ Nums: nums }));
}
/** 태그 나무의 객체들 */
function tags(L, doc) {
  const { PDFName: N, PDFDict, PDFArray, PDFRef } = L, cx = doc.context, refs = new Set(), todo = [doc.catalog.get(N.of("StructTreeRoot"))];
  while (todo.length) {
    const r = todo.pop(), d = cx.lookup(r); if (r instanceof PDFRef) { if (refs.has(r)) continue; }
    if (d instanceof PDFArray) { if (r instanceof PDFRef) refs.add(r); todo.push(...d.asArray()); }
    else if (d instanceof PDFDict && !/^\/(OBJR|MCR|Page|Annot)$/.test(String(d.get(N.of("Type"))))) { if (r instanceof PDFRef) refs.add(r); const k = d.get(N.of("K")); if (k) todo.push(k); }
  }
  return refs;
}
/** 원본 src의 쪽들(번호)을 out에 옮겨 담는다. 담지 않은 쪽은 링크나 메모가 가리켜도 들여오지 않고, 담은 쪽끼리의 링크는 이어진다. */
export async function bringPages(L, out, src, nos) {
  const { PDFName: N, PDFDict, PDFArray, PDFNull, PDFPage, PDFObjectCopier } = L, cx = out.context;
  await src.flush();
  const from = src.getPages(), copier = PDFObjectCopier.for(src.context, cx), refs = new Map(), made = [];
  from.forEach((p) => copier.traversedObjects.set(p.ref, PDFNull));
  for (const n of new Set(nos)) { const r = cx.nextRef(); refs.set(n, r); copier.traversedObjects.set(from[n].ref, r); }
  // 단추나 링크가 가리켜도 다른 쪽의 입력 칸과 태그는 들여오지 않는다
  for (const r of tags(L, src)) copier.traversedObjects.set(r, PDFNull);
  const sx = src.context, near = new Set(), form = src.catalog.lookup(N.of("AcroForm"));
  for (const n of nos) { const an = from[n].node.lookup(N.of("Annots")); if (an instanceof PDFArray) for (let u of an.asArray()) for (let k = 0; u && k < 40 && !near.has(u); k++) { near.add(u); u = sx.lookup(u)?.get?.(N.of("Parent")); } }
  const far = (l, n) => { if (l instanceof PDFArray && n < 40) for (const r of l.asArray()) { if (r instanceof L.PDFRef && !near.has(r)) copier.traversedObjects.set(r, PDFNull); const d = sx.lookup(r); if (d instanceof PDFDict) far(d.lookup(N.of("Kids")), n + 1); } };
  if (form instanceof PDFDict) far(form.lookup(N.of("Fields")), 0);
  const used = new Set();
  for (const n of nos) { const node = copier.copy(from[n].node), ref = used.has(n) ? cx.nextRef() : refs.get(n); used.add(n); cx.assign(ref, node); made.push(PDFPage.of(node, ref, out)); }
  // 꺼 둔 층(OCG)이 켜진 채로 보이지 않게 층 설정도 옮긴다
  const oc = N.of("OCProperties"), had = src.catalog.lookup(oc);
  if (had instanceof PDFDict && !out.catalog.get(oc)) out.catalog.set(oc, copier.copy(had));
  else if (had instanceof PDFDict) {
    const to = out.catalog.lookup(oc), more = copier.copy(had), D = N.of("D"), list = (d, k) => { let l = d?.lookup?.(N.of(k)); return l instanceof PDFArray ? l : null; };
    const push = (d, k, l) => { if (!l.length || !d) return; let q = list(d, k); if (!q) d.set(N.of(k), (q = cx.obj([]))); const has = new Set(q.asArray().map(String)); for (const r of l) if (!has.has(String(r))) q.push(r); };
    const shut = (d) => String(d?.lookup?.(N.of("BaseState"))) === "/OFF", a = to.lookup(D), b = cx.lookup(more.get(D)), all = list(more, "OCGs")?.asArray() ?? [];
    const on = new Set((list(b, "ON")?.asArray() ?? []).map(String)), off = new Set((list(b, "OFF")?.asArray() ?? []).map(String)), dark = all.filter((r) => off.has(String(r)) || (shut(b) && !on.has(String(r)))), dim = new Set(dark.map(String));
    push(to, "OCGs", all); push(a, "OFF", dark); if (shut(a)) push(a, "ON", all.filter((r) => !dim.has(String(r))));
    for (const k of ["Order", "Locked", "RBGroups", "AS"]) push(a, k, list(b, k)?.asArray() ?? []);
  }
  // 한 이름 아래 묶인 입력 칸: 담지 않은 쪽의 칸을 뺀다
  const mine = new Set(); let names = null;
  const each = (f) => { for (const p of made) { const an = p.node.lookup(N.of("Annots")); if (an instanceof PDFArray) for (let i = 0; i < an.size(); i++) { const a = an.lookup(i); if (a instanceof PDFDict) f(a, an.get(i)); } } };
  each((a, r) => { mine.add(String(r)); for (let u = a.get(N.of("Parent")), n = 0; u && n < 40; n++) { mine.add(String(u)); u = cx.lookup(u)?.get?.(N.of("Parent")); } });
  each((a) => {
    for (let u = a.lookup(N.of("Parent")), n = 0; u instanceof PDFDict && n < 40; u = u.lookup(N.of("Parent")), n++) { const k = u.lookup(N.of("Kids")); if (k instanceof PDFArray) u.set(N.of("Kids"), cx.obj(k.asArray().filter((r) => mine.has(String(r))))); }
    // 이름으로 적힌 목적지는 이름표가 따라오지 않으므로 쪽을 바로 가리키게 바꾼다
    const at = a.lookup(N.of("A")), hold = a.get(N.of("Dest")) ? [a, "Dest"] : at instanceof PDFDict && String(at.get(N.of("S"))) === "/GoTo" ? [at, "D"] : null;
    if (hold) { let d = hold[0].lookup(N.of(hold[1])); if (d && !(d instanceof PDFArray)) { names ??= destNames(L, src); d = names.get(d.decodeText?.() ?? String(d).slice(1)); if (d instanceof PDFDict) d = d.lookup(N.of("D")); if (d instanceof PDFArray) hold[0].set(N.of(hold[1]), copier.copy(d)); } }
    const lost = (d) => d instanceof PDFArray && d.size() && d.get(0) === PDFNull;
    if (lost(a.lookup(N.of("Dest")))) a.delete(N.of("Dest"));
    const act = a.lookup(N.of("A"));
    if (act instanceof PDFDict) { act.delete(N.of("SD")); const fl = act.lookup(N.of("Fields")); if (fl instanceof PDFArray) { const l = fl.asArray().filter((r) => r !== PDFNull); if (l.length) act.set(N.of("Fields"), cx.obj(l)); else a.delete(N.of("A")); } if (lost(act.lookup(N.of("D")))) a.delete(N.of("A")); }
    a.delete(N.of("StructParent"));
  });
  // 입력 칸이 다른 리더에서도 쓰이게 양식에 이어 준다
  const tops = new Map();
  each((a, r) => { if (String(a.get(N.of("Subtype"))) !== "/Widget") return; let u = r, d = a; for (let n = 0; n < 40; n++) { const up = d.get(N.of("Parent")), q = cx.lookup(up); if (!(q instanceof PDFDict)) break; u = up; d = q; } if (u instanceof L.PDFRef && d.get(N.of("T"))) tops.set(String(u), [u, d]); });
  if (tops.size && form instanceof PDFDict) {
    const key = N.of("AcroForm"); let to = out.catalog.lookup(key); if (!(to instanceof PDFDict)) out.catalog.set(key, (to = cx.obj({})));
    let fields = to.lookup(N.of("Fields")); if (!(fields instanceof PDFArray)) to.set(N.of("Fields"), (fields = cx.obj([])));
    const nameOf = (d) => d?.lookup?.(N.of("T"))?.decodeText?.(), taken = new Set(fields.asArray().map((r) => nameOf(cx.lookup(r)))), has = new Set(fields.asArray().map(String));
    for (const [k, [r, d]] of tops) if (!has.has(k)) { const t = nameOf(d) ?? ""; let q = t; for (let i = 2; taken.has(q); i++) q = `${t}_${i}`; if (q !== t) d.set(N.of("T"), L.PDFHexString.fromText(q)); taken.add(q); fields.push(r); dullValue(L, d); }
    const dr = form.get(N.of("DR")) && cx.lookup(copier.copy(form.lookup(N.of("DR")))), mine = to.lookup(N.of("DR"));
    if (dr && !mine) to.set(N.of("DR"), dr); else if (dr instanceof PDFDict && mine instanceof PDFDict) for (const [k, v] of dr.entries()) { const x = mine.lookup(k), y = cx.lookup(v); if (!x) mine.set(k, v); else if (x instanceof PDFDict && y instanceof PDFDict) for (const [n, w] of y.entries()) if (!x.get(n)) x.set(n, w); }
    for (const k of ["DA", "Q", "NeedAppearances"]) if (form.get(N.of(k)) && !to.get(N.of(k))) to.set(N.of(k), copier.copy(form.lookup(N.of(k))));
  }
  for (const p of made) for (const k of ["B", "StructParents"]) p.node.delete(N.of(k));
  return made;
}

/** 고른 칸이 지운 쪽에 있던 라디오 단추: 묶음에 남은 값도 뺀다. */
function dullValue(L, d) {
  const { PDFName: N, PDFDict, PDFArray } = L, v = d.lookup(N.of("V")), k = d.lookup(N.of("Kids"));
  if (!(v instanceof N) || String(v) === "/Off" || !(k instanceof PDFArray)) return;
  if (!k.asArray().some((r) => { const n = d.context.lookup(r)?.lookup?.(N.of("AP"))?.lookup?.(N.of("N")); return !(n instanceof PDFDict) || n.get(v); })) for (const q of ["V", "DV"]) d.delete(N.of(q));
}

// ───────── 지운 쪽·고친 글의 자취 ─────────
/** 지운 쪽에 딸린 것(메모·입력 칸·태그·책갈피)을 정리한다. 돌려주는 참조들은 sweep에 넘겨 파일에서 없앤다. */
export function dropPages(L, doc, gone, kept) {
  const { PDFName: N, PDFDict, PDFArray, PDFRef } = L, cx = doc.context, dead = new Set(gone.map((p) => String(p.ref))), refs = gone.map((p) => p.ref);
  const notes = (p) => { const an = p.node.lookup(N.of("Annots")); return an instanceof PDFArray ? an.asArray().filter((r) => r instanceof PDFRef) : []; };
  const live = new Set(kept.flatMap(notes).map(String));
  for (const r of gone.flatMap(notes)) { if (live.has(String(r)) || dead.has(String(r))) continue; dead.add(String(r)); refs.push(r); const q = cx.lookup(r)?.get?.(N.of("Popup")); if (q instanceof PDFRef && !live.has(String(q))) { dead.add(String(q)); refs.push(q); } }
  // 입력 칸 나무: 칸이 하나도 남지 않은 이름은 값과 함께 뺀다
  const form = doc.catalog.lookup(N.of("AcroForm"));
  const alive = (r, n = 0) => {
    if (dead.has(String(r))) return false;
    const d = cx.lookup(r), k = d instanceof PDFDict && d.lookup(N.of("Kids")); if (!(k instanceof PDFArray) || n > 40) return true;
    const rest = k.asArray().filter((q) => alive(q, n + 1)); if (rest.length === k.size()) return true;
    if (!rest.length) { if (r instanceof PDFRef) { dead.add(String(r)); refs.push(r); } return false; }
    d.set(N.of("Kids"), cx.obj(rest)); dullValue(L, d); return true;
  };
  if (form instanceof PDFDict) for (const key of ["Fields", "CO"]) { const l = form.lookup(N.of(key)); if (l instanceof PDFArray) form.set(N.of(key), cx.obj(l.asArray().filter((r) => alive(r)))); }
  // 태그는 지운 쪽의 글을 담고 있으므로 통째로 뺀다. 책갈피가 태그를 가리키는 것도 끊는다.
  const cat = doc.catalog;
  for (const r of tags(L, doc)) cx.delete(r);
  cat.delete(N.of("StructTreeRoot")); cat.delete(N.of("MarkInfo"));
  const names = destNames(L, doc);
  const lost = (d) => { const to = target(L, d, names); return !!to && dead.has(String(to)); };
  const prune = (up) => {   // 지운 쪽만 가리키는 책갈피를 뺀다. 돌려주는 값: 펼쳐 보이는 책갈피 수
    const keep = [], seen = new Set(); let shown = 0;
    for (let r = up.get(N.of("First")); r && !seen.has(String(r)); ) {
      seen.add(String(r)); const d = cx.lookup(r); if (!(d instanceof PDFDict)) break;
      const next = d.get(N.of("Next")), open = d.lookup(N.of("Count"))?.asNumber?.() > 0;
      d.delete(N.of("SE"));
      const under = prune(d), off = lost(d);
      if (off) { d.delete(N.of("Dest")); d.delete(N.of("A")); }
      if (!off || d.get(N.of("First"))) { keep.push([r, d]); shown += 1 + (open ? under : 0); if (under) d.set(N.of("Count"), cx.obj(open ? under : -under)); else d.delete(N.of("Count")); }
      r = next;
    }
    keep.forEach(([, d], i) => { for (const [k, q] of [["Prev", keep[i - 1]], ["Next", keep[i + 1]]]) q ? d.set(N.of(k), q[0]) : d.delete(N.of(k)); });
    for (const [k, q] of [["First", keep[0]], ["Last", keep.at(-1)]]) q ? up.set(N.of(k), q[0]) : up.delete(N.of(k));
    return shown;
  };
  const ol = cat.lookup(N.of("Outlines")); if (ol instanceof PDFDict && ol.get(N.of("First"))) { const n = prune(ol); if (n) ol.set(N.of("Count"), cx.obj(n)); else cat.delete(N.of("Outlines")); }
  for (const p of kept) {   // 남은 쪽에서 지운 쪽으로 가던 링크
    const an = p.node.lookup(N.of("Annots")); if (!(an instanceof PDFArray)) continue;
    for (let i = 0; i < an.size(); i++) { const a = an.lookup(i); if (!(a instanceof PDFDict)) continue; a.lookup(N.of("A"))?.delete?.(N.of("SD")); if (lost(a)) { a.delete(N.of("Dest")); a.delete(N.of("A")); } }
  }
  const dying = new Set([...names].filter(([, d]) => { const to = d instanceof PDFDict ? d.lookup(N.of("D")) : d; return to instanceof PDFArray && dead.has(String(to.get(0))); }).map(([k]) => k));
  if (dying.size) dropNames(L, doc, dying);
  return refs;
}
/** 이름 목적지 표에서 이름들을 뺀다. */
function dropNames(L, doc, set) {
  const { PDFName: N, PDFDict, PDFArray } = L, str = (x) => x?.decodeText?.() ?? String(x), nm = doc.catalog.lookup(N.of("Names")), old = doc.catalog.lookup(N.of("Dests")), list = [];
  if (old instanceof PDFDict) for (const [k] of old.entries()) if (set.has(k.decodeText?.() ?? String(k).slice(1))) old.delete(k);
  if (!(nm instanceof PDFDict) || !nm.get(N.of("Dests"))) return;
  const go = (d, n) => { if (!(d instanceof PDFDict) || n > 30) return; const l = d.lookup(N.of("Names")), k = d.lookup(N.of("Kids")); if (l instanceof PDFArray) for (let i = 0; i + 1 < l.size(); i += 2) if (!set.has(str(l.lookup(i)))) list.push(l.get(i), l.get(i + 1)); if (k instanceof PDFArray) for (let i = 0; i < k.size(); i++) go(k.lookup(i), n + 1); };
  go(nm.lookup(N.of("Dests")), 0);
  if (list.length) nm.set(N.of("Dests"), doc.context.obj({ Names: list })); else nm.delete(N.of("Dests"));
}
/** 이름으로 적힌 목적지 표: 이름 → 목적지 */
function destNames(L, doc) {
  const { PDFName: N, PDFDict, PDFArray } = L, out = new Map(), str = (x) => x?.decodeText?.() ?? String(x);
  const old = doc.catalog.lookup(N.of("Dests")); if (old instanceof PDFDict) for (const [k, v] of old.entries()) out.set(k.decodeText?.() ?? String(k).slice(1), doc.context.lookup(v));
  const go = (d, n) => { if (!(d instanceof PDFDict) || n > 30) return; const l = d.lookup(N.of("Names")), k = d.lookup(N.of("Kids")); if (l instanceof PDFArray) for (let i = 0; i + 1 < l.size(); i += 2) out.set(str(l.lookup(i)), l.lookup(i + 1)); if (k instanceof PDFArray) for (let i = 0; i < k.size(); i++) go(k.lookup(i), n + 1); };
  const nm = doc.catalog.lookup(N.of("Names")); if (nm instanceof PDFDict) go(nm.lookup(N.of("Dests")), 0);
  return out;
}
/** 책갈피·링크 하나가 가리키는 쪽의 참조 */
function target(L, d, names) {
  const { PDFName: N, PDFDict, PDFArray } = L, act = d.lookup(N.of("A"));
  let to = d.lookup(N.of("Dest")) ?? (act instanceof PDFDict && String(act.get(N.of("S"))) === "/GoTo" ? act.lookup(N.of("D")) : null);
  if (to && !(to instanceof PDFArray)) to = names.get(to.decodeText?.() ?? String(to).replace(/^\//, ""));
  if (to instanceof PDFDict) to = to.lookup(N.of("D"));
  return to instanceof PDFArray ? to.get(0) : null;
}
const squash = (t) => (t ?? "").normalize("NFKC").replace(/[\s\p{Cc}\p{Cf}\-_]+/gu, "").toLowerCase();   // 빈칸을 제어 문자로 적는 글꼴도 있다
/**
 * 고치기 전 글이 섞여 있는지 보는 자. edits: [{ was, now }]
 * copy(t): 옛 글을 옮겨 적은 글인가(지워도 된다). near(t): 옛 글과 제법 겹치는가(지우지 않고 알린다). bit(t): 조각이라도 겹치는가. part(t): 조각이 겹치거나 옛 글의 일부인가(보이지 않는 이름표에만 쓴다).
 */
export function traces(edits) {
  const K = 6, bits = new Set(), short = [], list = [];
  for (const e of edits) {
    const was = squash(e.was), now = squash(e.now); if (!was || was === now) continue;
    let a = 0, b = 0; while (a < was.length && was[a] === now[a]) a++; while (b < was.length - a && b < now.length - a && was.at(-1 - b) === now.at(-1 - b)) b++;
    list.push({ was, now, a, b: was.length - b });   // [a, b): 새 글에 없는 부분
    if (was.length < K) { if (was.length > 2 && !now.includes(was)) short.push(was); continue; }
    for (let i = 0; i + K <= was.length; i++) { const q = was.slice(i, i + K); if (!now.includes(q)) bits.add(q); }
  }
  const bit = (c) => { if (short.some((q) => c.includes(q))) return true; for (let i = 0; i + K <= c.length; i++) if (bits.has(c.slice(i, i + K))) return true; return false; };
  /** 가장 길게 겹치는 토막들 가운데 달라진 부분에 걸친 것 */
  const weigh = (c) => {
    let best = 0;   // 0 상관없음, 1 겹침, 2 옮겨 적음
    if (c.length < 2) return 0;
    for (const { was, a, b } of list) {
      if (c === was) return 2; if (b <= a) continue;
      for (let i = 0; i < was.length; i++) {
        let n = 0, at = -1; while (i + n < was.length && (at = c.indexOf(was.slice(i, i + n + 1))) >= 0) n++;
        const end = i + n, over = Math.min(end, b) - Math.max(i, a); if (over < 1) continue;
        const cut = was.slice(Math.max(i, a), Math.min(end, b)), whole = i <= a && end >= b;
        if (n >= Math.min(K, was.length) && (n >= 0.6 * c.length || n >= 0.6 * was.length || (whole && b - a >= 6))) return 2;
        if (n >= 8 || (whole && b - a >= 4) || /\d{4}/.test(cut)) best = 1;
        if (end >= was.length) break;
      }
    }
    return best;
  };
  // 새 글에 없는 낱말(숫자가 든 말, 여섯 글자 이상, 한글 세 글자 이상)
  const split = (t) => (t ?? "").normalize("NFKC").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean), telling = new Set(edits.flatMap((e) => { const now = new Set(split(e.now)); return split(e.was).filter((w) => !now.has(w) && (/\p{N}/u.test(w) ? w.length > 2 : w.length >= (/[가-힣]/.test(w) ? 3 : 6))); }));
  const memo = new Map(), of = (t) => { const c = squash(t); if (!memo.has(c)) memo.set(c, weigh(c.slice(0, 20000)) || (split(t).some((w) => telling.has(w)) ? 1 : 0)); return memo.get(c); };
  return { copy: (t) => of(t) === 2, near: (t) => of(t) === 1, bit: (t) => bit(squash(t)), part: (t) => { const c = squash(t); return bit(c) || (c.length > 1 && list.some((e) => e.was.includes(c) && !e.now.includes(c))); } };
}
/**
 * 고친 줄의 옛 글을 옮겨 적은 메모(형광펜에 딸린 글 따위)에서 그 글을 지운다. 칠한 자리와 그림은 남긴다.
 * under(네모): 그 자리의 글이 고쳐져 사라졌는가. 사라진 글에 걸려 있던 바깥 링크는 뺀다.
 * @returns { n: 글을 지운 메모 수, near: 일부만 겹쳐 그대로 둔 메모 수, links: 뺀 링크 수, refs: 통째로 뺀 것 }
 */
export function scrubNotes(L, doc, page, had, under) {
  const { PDFName: N, PDFDict, PDFArray, PDFRef } = L, cx = doc.context, an = page.node.lookup(N.of("Annots")), refs = [], sum = { n: 0, near: 0, links: 0, refs };
  if (!(an instanceof PDFArray)) return sum;
  const read = (x) => (x?.decodeText ? x.decodeText() : x?.dict ? new TextDecoder().decode(bytesOf(streamText(L, x) ?? "")) : "").replace(/<[^>]*>/g, "");
  const keep = [];
  for (const r of an.asArray()) {
    const a = cx.lookup(r), sub = a instanceof PDFDict ? String(a.get(N.of("Subtype"))) : "";
    if (!sub || sub === "/Widget") { keep.push(r); continue; }
    if (sub === "/Link") {
      const act = a.lookup(N.of("A")), kind = act instanceof PDFDict ? String(act.get(N.of("S"))) : "", box = a.lookup(N.of("Rect"));
      if (kind && !/^\/(GoTo|Named)$/.test(kind) && box instanceof PDFArray && under?.(box.asArray().map((v) => cx.lookup(v)?.asNumber?.() ?? 0))) { sum.links++; if (r instanceof PDFRef) refs.push(r); } else keep.push(r);
      continue;
    }
    let hit = false, close = false;
    for (const d of [a, a.lookup(N.of("Popup"))]) if (d instanceof PDFDict) for (const k of ["Contents", "RC", "Subj", "OverlayText"]) { const t = read(d.lookup(N.of(k))); if (had.copy(t)) { d.delete(N.of(k)); hit = true; } else if (had.near(t)) close = true; }
    if (hit) sum.n++; else if (close) sum.near++;
    if (hit && sub === "/FreeText") { if (r instanceof PDFRef) refs.push(r); } else keep.push(r);
  }
  if (keep.length !== an.size()) page.node.set(N.of("Annots"), cx.obj(keep));
  return sum;
}
/** 문서 정보·책갈피·목적지 이름에 옮겨 적힌 옛 글. 책갈피 이름이 고친 줄과 같으면 새 글로 바꾼다. 돌려주는 값: { near: 일부만 겹쳐 그대로 둔 책갈피·문서 정보 수, info: 지운 문서 정보 수 } */
export function scrubDoc(L, doc, edits, had) {
  const { PDFName: N, PDFDict, PDFStream, PDFHexString } = L, cx = doc.context, info = cx.lookup(cx.trailerInfo.Info), cat = doc.catalog, sum = { near: 0, info: 0 };
  if (info instanceof PDFDict) for (const [k, v] of info.entries()) { const t = cx.lookup(v)?.decodeText?.() ?? ""; if (had.copy(t)) { info.delete(k); sum.info++; } else if (had.near(t)) sum.near++; }
  const xmp = cat.lookup(N.of("Metadata"));
  if (xmp instanceof PDFStream) { const t = streamText(L, xmp); if (t === null || new TextDecoder().decode(bytesOf(t)).replace(/<[^>]*>/g, "\n").split("\n").some((q) => had.copy(q))) cat.delete(N.of("Metadata")); }
  const names = destNames(L, doc), bad = new Set([...names.keys()].filter((k) => { let t = k; try { t = decodeURIComponent(k); } catch {} return had.part(t); }));
  if (bad.size) {   // 제목을 그대로 이름으로 쓴 목적지: 가리키던 곳에 자리를 바로 적고 이름은 뺀다
    const fix = (d, key) => { const v = d.lookup(N.of(key)), k = v && (v.decodeText?.() ?? (v instanceof N ? String(v).slice(1) : null)); if (!bad.has(k)) return; let to = names.get(k); if (to instanceof PDFDict) to = to.lookup(N.of("D")); if (to) d.set(N.of(key), to); };
    for (const [, x] of cx.enumerateIndirectObjects()) if (x instanceof PDFDict) { if (x.get(N.of("Dest"))) fix(x, "Dest"); for (const a of [x, x.lookup(N.of("A"))]) if (a instanceof PDFDict && String(a.get(N.of("S"))) === "/GoTo") fix(a, "D"); }
    dropNames(L, doc, bad);
  }
  const seen = new Set(), todo = [cat.lookup(N.of("Outlines"))];
  while (todo.length) {
    const d = todo.pop(); if (!(d instanceof PDFDict) || seen.has(d)) continue; seen.add(d);
    todo.push(d.lookup(N.of("First")), d.lookup(N.of("Next")));
    const t = d.lookup(N.of("Title"))?.decodeText?.(); if (!t) continue;
    const e = edits.find((q) => squash(q.was) && squash(q.was) === squash(t) && q.now.trim());
    if (e) d.set(N.of("Title"), PDFHexString.fromText(e.now.replace(/\s+/g, " ").trim())); else if (had.copy(t) || had.near(t)) sum.near++;
  }
  return sum;
}

/** 양식의 옛 사본(XFA)을 뺀다: 지운 쪽의 입력값까지 통째로 들어 있다. 보통 양식 칸은 그대로 남는다. */
export function dropXfa(L, doc) { const f = doc.catalog.lookup(L.PDFName.of("AcroForm")); if (f instanceof L.PDFDict) f.delete(L.PDFName.of("XFA")); }
/** 문서에 붙은 파일 수 */
export function attached(L, doc) {
  const N = L.PDFName, set = new Set();
  for (const [, x] of doc.context.enumerateIndirectObjects()) if (x instanceof L.PDFDict) for (const d of [x, x.lookup(N.of("FS"))]) { const ef = d instanceof L.PDFDict && d.lookup(N.of("EF")); if (ef instanceof L.PDFDict) set.add(String(ef.get(N.of("F")) ?? ef.get(N.of("UF")))); }
  return set.size;
}
/** 전자서명이 들어 있는가 */
export function signed(L, doc) {
  const N = L.PDFName;
  for (const [, x] of doc.context.enumerateIndirectObjects()) if (x instanceof L.PDFDict && x.get(N.of("ByteRange")) && x.get(N.of("Contents"))) return true;
  return false;
}

/**
 * 쪽에서 상자(PDF 좌표 [x0,y0,x1,y1])들 안에 든 글자를 뺀다. 뒤따르는 글자의 자리는 그대로 둔다.
 * @returns { n: 뺀 글자 수(뺄 수 없으면 0), hidden: 뺀 글자가 보이지 않는 글자였는가(스캔한 그림 위의 글자 층이라, 보이는 글은 그림 속에 남는다) }
 */
export function stripText(L, doc, page, boxes, had) {
  const { PDFName: N, PDFDict } = L;
  const s = contentOf(L, doc, page), res = page.node.Resources();
  if (!s) return { n: 0, hidden: false };
  const fonts = page.node.Resources()?.lookup(N.of("Font")), cache = new Map();
  const font = (n) => { if (!cache.has(n)) { let r = null; try { const d = fonts instanceof PDFDict && fonts.lookup(N.of(n)); if (d) { r = fontReader(L, doc, d); if (r && isGhost(L, d)) r.ghost = true; } } catch {} cache.set(n, r); } return cache.get(n); };
  const g0 = { ctm: [1, 0, 0, 1, 0, 0], font: null, size: 0, tc: 0, tw: 0, th: 1, tl: 0, rise: 0, tr: 0, see: false, clear: false };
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
          hit++; if (read.ghost) ghost = true; else if (g.tr === 3 || g.tr === 7 || g.clear) hidden = true; if (keep) { out.push(hex(keep)); keep = ""; }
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
  const tags = [];   // 글자를 감싸지 않은 묶음과 표식: 옛 글이 적혀 있으면 끝에서 지운다
  for (const { op, args, from, to } of ops(s)) {
    const v = args.map((a) => a.v); let r = null;
    if ((op === "BDC" || op === "DP") && args[1]) tags.push(args[1]);
    if (op === "q") stack.push({ ...g }); else if (op === "Q") g = stack.pop() ?? { ...g0 };
    else if (op === "cm") g.ctm = mul(v, g.ctm);
    else if (op === "BT") tm = lm = [1, 0, 0, 1, 0, 0];
    else if (op === "Tf") { g.font = font(v[0]); g.size = v[1]; }
    else if (op === "Tc") g.tc = v[0]; else if (op === "Tw") g.tw = v[0]; else if (op === "Tz") g.th = v[0] / 100; else if (op === "TL") g.tl = v[0]; else if (op === "Ts") g.rise = v[0]; else if (op === "Tr") g.tr = v[0];
    else if (op === "gs") { g.see = thin(L, res, v[0]) ?? g.see; g.clear = thin(L, res, v[0], 0.02) ?? g.clear; }
    else if (op === "Do") eachImage(L, res, v[0], g.ctm, g.see, (q) => { if (hits(q.m, boxes)) { under.push(q); if (n && !ghost && !q.see) hidden = true; } });   // 글자 위에 그림을 덮은 스캔 문서
    else if (op === "Tm") tm = lm = v.slice(0, 6); else if (op === "Td") line(v[0], v[1]); else if (op === "TD") { g.tl = -v[1]; line(v[0], v[1]); } else if (op === "T*") line(0, -g.tl);
    else if (op === "Tj") r = show(args); else if (op === "TJ") r = show(args[0]?.v ?? []);
    else if (op === "'") { line(0, -g.tl); r = show(args); if (r) r = "T* " + r; }
    else if (op === '"') { g.tw = v[0]; g.tc = v[1]; line(0, -g.tl); r = show(args.slice(2)); if (r) r = `${f(v[0])} Tw ${f(v[1])} Tc T* ${r}`; }
    else if (op === "BDC") marks.push(args[1]?.t === "dict" && /ActualText|\/Alt/.test(args[1].v) ? args[1] : args[1]?.t === "name" ? { v: "-", dict: entry(L, res, "Properties", args[1].v) } : null); else if (op === "BMC") marks.push(null); else if (op === "EMC") marks.pop();
    if (r) cuts.push([from, to, r]);
  }
  if (!n) return { n: 0, hidden: false };
  const SAID = ["ActualText", "Alt", "E"], say = (b) => L.PDFHexString.of(hex(b).slice(1, -1)).decodeText();
  for (const k of had ? tags : []) {
    if (k.t === "name") { const d = entry(L, res, "Properties", k.v); if (d instanceof PDFDict) for (const q of SAID) if (had.bit(d.lookup(N.of(q))?.decodeText?.() ?? "")) d.delete(N.of(q)); }
    else if (k.t === "dict" && !k.cut) { let old = false; for (const { args: a } of ops(k.v.slice(2, -2) + " X")) a.forEach((x, i) => { if (x.t === "name" && SAID.includes(x.v) && a[i + 1]?.t === "str" && had.bit(say(a[i + 1].v))) old = true; }); if (old) cuts.push([k.a, k.a + k.v.length, "<<>>"]); }
  }
  let out = "", at = 0;
  for (const [a, b, t] of cuts.sort((x, y) => x[0] - y[0])) { out += s.slice(at, a) + t; at = b; }
  page.node.set(N.of("Contents"), doc.context.register(doc.context.flateStream(bytesOf(out + s.slice(at)))));
  // 이 앱이 심은 글자를 뺐다: 보이는 글은 그 아래 그림에 있다. 덧그림이면 그 자리를 지우고, 쪽 그림이면 새로 만들게 한다.
  if (ghost) {
    let ink = false;
    for (const q of under) if (q.x.dict.get(N.of("SMask"))) {
      const w = q.top ? wipe(L, doc, q, boxes) : null;
      if (!w) { hidden = true; continue; }
      ink ||= w.ink; swap(L, page, "XObject", q.name, w.ref);
    }
    if (!ink && under.some((q) => !q.see)) hidden = true;
  }
  forget(L, doc, page, had);
  return { n, hidden };
}
/** 쪽에 딸린 사본(작은 그림, 태그에 따로 적힌 글)에 옛 글이 남지 않게 한다. */
function forget(L, doc, page, had) {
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
  for (const [, x] of doc.context.enumerateIndirectObjects()) if (x instanceof PDFDict && x.get(N.of("S")) && x.get(N.of("P")) && ["ActualText", "Alt", "E", "T"].some((k) => x.get(N.of(k))) && mine(x)) for (const k of ["ActualText", "Alt", "E", "T"]) if (!had || k === "ActualText" || k === "E" || had.bit(x.lookup(N.of(k))?.decodeText?.() ?? "")) x.delete(N.of(k));   // 손대지 않은 그림의 설명(Alt)은 남긴다
}
/** 쪽의 원래 내용(글·그림)을 모두 버리고 빈 쪽으로 만든다. 새 그림을 넣기 전에 부른다. 링크·메모·입력 칸은 남는다(옛 글을 옮겨 적은 메모는 scrubNotes가 다룬다). */
export function emptyPage(L, doc, page, had) {
  const { PDFName: N } = L, cx = doc.context;
  page.node.set(N.of("Contents"), cx.register(cx.stream("")));
  page.node.set(N.of("Resources"), cx.obj({}));
  for (const k of ["Group", "B", "AA"]) page.node.delete(N.of(k));
  forget(L, doc, page, had);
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
