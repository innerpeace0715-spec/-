// 문서 파일의 겉포장 다루기: zip(docx·xlsx·pptx·hwpx·odt)과 복합 문서(hwp)에서 바꾼 조각만 갈아 끼운다.
// 바꾸지 않은 조각은 압축된 바이트 그대로 옮긴다(원본의 서식·그림·설정이 하나도 달라지지 않게).

export const utf8 = (s) => new TextEncoder().encode(s);
export async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
export const deflate = (b) => pipe(b, new CompressionStream("deflate-raw"));
/** 압축 풀기. 압축 자료 뒤에 군더더기가 붙은 파일은 브라우저 해제기가 끝에서 오류를 내며 뒷부분을 버리므로, 그때는 직접 푼다. */
export async function inflate(b) {
  try { return await pipe(b, new DecompressionStream("deflate-raw")); } catch { return inflateRaw(b); }
}
/** DEFLATE(RFC 1951)를 마지막 조각까지 정확히 푼다. 뒤에 남은 바이트는 보지 않는다. 자료가 깨졌거나 모자라면 오류. */
export function inflateRaw(b) {
  let out = new Uint8Array(Math.max(1024, b.length * 4)), n = 0, at = 0, buf = 0, cnt = 0;
  const bad = () => { throw new Error("압축된 내용이 손상되었습니다."); };
  const bits = (k) => { while (cnt < k) { if (at >= b.length) bad(); buf |= b[at++] << cnt; cnt += 8; } const v = buf & ((1 << k) - 1); buf >>>= k; cnt -= k; return v; };
  const room = (k) => { if (n + k > out.length) { const o = new Uint8Array(Math.max(out.length * 2, n + k)); o.set(out); out = o; } };
  const table = (lens) => { const count = new Uint16Array(16), off = new Uint16Array(16), sym = new Uint16Array(lens.length); for (const l of lens) count[l]++; count[0] = 0; for (let i = 1; i < 16; i++) off[i] = off[i - 1] + count[i - 1]; lens.forEach((l, i) => { if (l) sym[off[l]++] = i; }); return { count, sym }; };
  const read = ({ count, sym }) => { let code = 0, first = 0, idx = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = count[l]; if (code - c < first) return sym[idx + (code - first)]; idx += c; first = (first + c) << 1; code <<= 1; } return bad(); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  for (let last = 0; !last;) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      buf = 0; cnt = 0;
      if (at + 4 > b.length) bad();
      const len = b[at] | (b[at + 1] << 8); if ((len ^ (b[at + 2] | (b[at + 3] << 8))) !== 0xffff) bad();
      at += 4; if (at + len > b.length) bad();
      room(len); out.set(b.subarray(at, at + len), n); n += len; at += len; continue;
    }
    if (type === 3) bad();
    let lt, dt;
    if (type === 1) { lt = table([...Array(144).fill(8), ...Array(112).fill(9), ...Array(24).fill(7), ...Array(8).fill(8)]); dt = table(Array(30).fill(5)); }
    else {
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = Array(19).fill(0), lens = [];
      for (let i = 0; i < nc; i++) cl[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3);
      const ct = table(cl);
      while (lens.length < nl + nd) { const s = read(ct); if (s < 16) lens.push(s); else { const v = s === 16 ? lens.at(-1) ?? bad() : 0; for (let k = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); k > 0; k--) lens.push(v); } }
      lt = table(lens.slice(0, nl)); dt = table(lens.slice(nl, nl + nd));
    }
    for (;;) {
      const s = read(lt);
      if (s < 256) { room(1); out[n++] = s; continue; }
      if (s === 256) break;
      if (s > 285) bad();
      const len = LB[s - 257] + bits(LE[s - 257]), d = read(dt); if (d > 29) bad();
      const back = DB[d] + bits(DE[d]); if (back > n) bad();
      room(len); for (let k = 0; k < len; k++, n++) out[n] = out[n - back];
    }
  }
  return out.slice(0, n);
}

const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** zip 읽기: 이름 → { get() } */
export function openZip(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error("문서 파일이 손상되었거나 암호로 보호되어 있습니다.");
  const count = dv.getUint16(end + 10, true), list = [];
  let p = dv.getUint32(end + 16, true);
  if (p === 0xffffffff || count === 0xffff) throw new Error("너무 큰 문서입니다.");
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("문서 파일이 손상되었습니다.");
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), local = dv.getUint32(p + 42, true);
    const e = { head: bytes.slice(p, p + 46 + nl + xl + cl), nl, flags: dv.getUint16(p + 8, true), method: dv.getUint16(p + 10, true), csize: dv.getUint32(p + 20, true) };
    e.rawName = bytes.slice(p + 46, p + 46 + nl); e.name = new TextDecoder().decode(e.rawName).replace(/\\/g, "/");
    if (e.flags & 1) throw new Error("암호로 보호된 문서입니다.");
    const ln = dv.getUint16(local + 26, true), lx = dv.getUint16(local + 28, true), at = local + 30 + ln + lx;
    e.extra = bytes.slice(local + 30 + ln, at); e.data = bytes.subarray(at, at + e.csize);
    e.get = async () => (e.method === 0 ? e.data.slice() : inflate(e.data));
    list.push(e); p += 46 + nl + xl + cl;
  }
  const map = new Map(list.map((e) => [e.name, e]));
  return {
    names: list.map((e) => e.name), has: (n) => map.has(n), bytes: (n) => map.get(n).get(),
    text: async (n) => new TextDecoder().decode(await map.get(n).get()),
    /** changes: 이름 → 새 내용(Uint8Array) 또는 null(빼기) */
    async build(changes) {
      const out = [], dir = [];
      let at = 0, kept = 0;
      for (const e of list) {
        const c = changes.get(e.name);
        if (c === null) continue;
        const head = e.head.slice(), hv = new DataView(head.buffer);
        let data = e.data;
        if (c) {
          data = e.method === 0 ? c : await deflate(c);
          hv.setUint32(16, crc32(c), true); hv.setUint32(20, data.length, true); hv.setUint32(24, c.length, true);
        }
        hv.setUint16(8, e.flags & ~8, true);   // 크기는 앞머리에 바로 적는다
        hv.setUint32(42, at, true);
        const lh = new Uint8Array(30), lv = new DataView(lh.buffer);
        lv.setUint32(0, 0x04034b50, true);
        lh.set(head.subarray(6, 28), 4);        // 버전·플래그·방식·시각·CRC·크기·이름 길이는 목록과 같은 차례다
        lv.setUint16(26, e.nl, true); lv.setUint16(28, e.extra.length, true);
        out.push(lh, e.rawName, e.extra, data); at += 30 + e.nl + e.extra.length + data.length;
        dir.push(head); kept++;
      }
      const size = dir.reduce((a, d) => a + d.length, 0), tail = new Uint8Array(22), tv = new DataView(tail.buffer);
      tv.setUint32(0, 0x06054b50, true); tv.setUint16(8, kept, true); tv.setUint16(10, kept, true); tv.setUint32(12, size, true); tv.setUint32(16, at, true);
      return new Uint8Array(await new Blob([...out, ...dir, tail]).arrayBuffer());
    },
  };
}

// ───────── 복합 문서(OLE, .hwp) ─────────
const FREE = 0xffffffff, EOC = 0xfffffffe, FATSECT = 0xfffffffd, DIFSECT = 0xfffffffc;
export function openCfb(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 512 || dv.getUint32(0, true) !== 0xe011cfd0) throw new Error("한글 문서가 아닙니다.");
  const SS = 1 << dv.getUint16(0x1e, true), MS = 1 << dv.getUint16(0x20, true), cutoff = dv.getUint32(0x38, true);
  const off = (s) => (s + 1) * SS, per = SS / 4;
  const u32 = (at) => (at + 4 <= bytes.length ? dv.getUint32(at, true) : FREE);
  const fatAt = [];
  for (let i = 0; i < 109; i++) { const s = u32(0x4c + i * 4); if (s < DIFSECT) fatAt.push(s); }
  for (let s = u32(0x44), n = 0; s < DIFSECT && n < 10000; n++) { for (let i = 0; i < per - 1; i++) { const f = u32(off(s) + i * 4); if (f < DIFSECT) fatAt.push(f); } s = u32(off(s) + (per - 1) * 4); }
  const next = (s) => u32(off(fatAt[Math.floor(s / per)]) + (s % per) * 4);
  const chain = (s) => { const out = [], seen = new Set(); while (s < DIFSECT && !seen.has(s)) { seen.add(s); out.push(s); if (Math.floor(s / per) >= fatAt.length) break; s = next(s); } return out; };
  const big = (start, size = Infinity) => {
    const c = chain(start), out = new Uint8Array(c.length * SS);
    c.forEach((s, i) => out.set(bytes.subarray(off(s), Math.min(bytes.length, off(s) + SS)), i * SS));
    return out.subarray(0, Math.min(size, out.length));
  };
  const dir = big(u32(0x30)).slice(), dd = new DataView(dir.buffer), n = dir.length / 128;
  const entries = [];
  for (let i = 0; i < n; i++) {
    const o = i * 128, len = dd.getUint16(o + 64, true), type = dir[o + 66];
    entries.push({ i, type, name: type ? new TextDecoder("utf-16le").decode(dir.subarray(o, o + Math.max(0, len - 2))) : "", left: dd.getUint32(o + 68, true), right: dd.getUint32(o + 72, true), child: dd.getUint32(o + 76, true), start: dd.getUint32(o + 116, true), size: dd.getUint32(o + 120, true) });
  }
  const mini = entries[0] ? big(entries[0].start, entries[0].size) : new Uint8Array(), mfat = big(u32(0x3c)), mv = new DataView(mfat.buffer, mfat.byteOffset, mfat.byteLength);
  const paths = new Map();
  const walk = (i, pre, seen) => { const e = entries[i]; if (!e || seen.has(i)) return; seen.add(i); walk(e.left, pre, seen); if (e.type === 2) paths.set(pre + e.name, e); else if (e.type === 1) walk(e.child, pre + e.name + "/", seen); walk(e.right, pre, seen); };
  walk(entries[0].child, "", new Set());
  const read = (e) => {
    if (!e.size) return new Uint8Array();
    if (e.size >= cutoff) return big(e.start, e.size).slice();
    const out = new Uint8Array(e.size);
    for (let s = e.start, k = 0; s < DIFSECT && k * MS < e.size && k < 1e6; k++) { out.set(mini.subarray(s * MS, s * MS + Math.min(MS, e.size - k * MS)), k * MS); s = s * 4 + 4 <= mfat.length ? mv.getUint32(s * 4, true) : EOC; }
    return out;
  };
  return {
    names: [...paths.keys()], has: (p) => paths.has(p), bytes: (p) => read(paths.get(p)),
    /** 목록(폴더 나무)은 그대로 두고 내용만 새로 늘어놓은 파일을 만든다. changes: 경로 → 새 내용 */
    build(changes) {
      const S = 512, nd = dir.slice(), nv = new DataView(nd.buffer), P = 128;
      const minis = [], miniFat = [], bigs = [];   // bigs: { data, set(start) }
      let ms = 0;
      for (const [path, e] of [...paths.entries()]) {
        const data = changes.get(path) ?? read(e), o = e.i * 128;
        nv.setUint32(o + 120, data.length, true); nv.setUint32(o + 124, 0, true);
        if (!data.length) nv.setUint32(o + 116, EOC, true);
        else if (data.length < 4096) {
          const c = Math.ceil(data.length / 64), pad = new Uint8Array(c * 64); pad.set(data); minis.push(pad);
          nv.setUint32(o + 116, ms, true);
          for (let k = 0; k < c; k++) miniFat.push(k === c - 1 ? EOC : ms + k + 1);
          ms += c;
        } else bigs.push({ data, set: (s) => nv.setUint32(o + 116, s, true) });
      }
      const miniData = new Uint8Array(ms * 64); minis.reduce((a, m) => (miniData.set(m, a), a + m.length), 0);
      while (miniFat.length % P) miniFat.push(FREE);
      const mfBytes = new Uint8Array(new Uint32Array(miniFat).buffer);
      nv.setUint32(120, miniData.length, true); nv.setUint32(124, 0, true); if (!miniData.length) nv.setUint32(116, EOC, true);
      let dirStart = 0, mfStart = EOC;
      const parts = [{ data: nd, set: (s) => (dirStart = s) }, ...(mfBytes.length ? [{ data: mfBytes, set: (s) => (mfStart = s) }] : []), ...(miniData.length ? [{ data: miniData, set: (s) => nv.setUint32(116, s, true) }] : []), ...bigs];
      const body = parts.reduce((a, p) => a + Math.ceil(p.data.length / S), 0);
      let nf = 1, nx = 0;
      for (;;) { const x = nf > 109 ? Math.ceil((nf - 109) / (P - 1)) : 0, need = Math.ceil((body + nf + x) / P); if (need <= nf && x === nx) break; nf = Math.max(nf, need); nx = x; }
      const total = nf + nx + body, fat = new Uint32Array(nf * P).fill(FREE), out = new Uint8Array((total + 1) * S), ov = new DataView(out.buffer);
      let at = 0;
      const fats = []; for (let i = 0; i < nf; i++) { fats.push(at); fat[at++] = FATSECT; }
      const difs = []; for (let i = 0; i < nx; i++) { difs.push(at); fat[at++] = DIFSECT; }
      for (const p of parts) { const c = Math.ceil(p.data.length / S); p.at = at; p.set(at); for (let k = 0; k < c; k++) fat[at + k] = k === c - 1 ? EOC : at + k + 1; at += c; }
      for (const p of parts) out.set(p.data, (p.at + 1) * S);
      out.set(bytes.subarray(0, 0x4c), 0);
      ov.setUint16(0x18, 0x3e, true); ov.setUint16(0x1a, 3, true); ov.setUint16(0x1e, 9, true); ov.setUint16(0x20, 6, true);
      ov.setUint32(0x28, 0, true); ov.setUint32(0x2c, nf, true); ov.setUint32(0x30, dirStart, true); ov.setUint32(0x38, 4096, true);
      ov.setUint32(0x3c, mfStart, true); ov.setUint32(0x40, miniFat.length / P, true); ov.setUint32(0x44, nx ? difs[0] : EOC, true); ov.setUint32(0x48, nx, true);
      for (let i = 0; i < 109; i++) ov.setUint32(0x4c + i * 4, fats[i] ?? FREE, true);
      difs.forEach((s, d) => { for (let i = 0; i < P - 1; i++) ov.setUint32((s + 1) * S + i * 4, fats[109 + d * (P - 1) + i] ?? FREE, true); ov.setUint32((s + 1) * S + (P - 1) * 4, difs[d + 1] ?? EOC, true); });
      for (let i = 0; i < nf; i++) for (let k = 0; k < P; k++) ov.setUint32((fats[i] + 1) * S + k * 4, fat[i * P + k], true);
      return out;
    },
  };
}
