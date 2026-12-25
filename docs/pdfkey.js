// 암호가 걸린 PDF를 풀어 pdf-lib 문서로 연다(표준 보안: RC4, AES-128, AES-256).
// pdf-lib는 암호를 모르므로, 객체를 하나 읽을 때마다 먼저 풀어서 넘긴다.

const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const PAD = Uint8Array.from("28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a".match(/../g), (h) => parseInt(h, 16));

const MD5K = Uint32Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32)), MD5S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
export function md5(b) {
  const n = (((b.length + 8) >> 6) + 1) * 64, m = new Uint8Array(n), dv = new DataView(m.buffer), h = new Uint32Array([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476]);
  m.set(b); m[b.length] = 128; dv.setUint32(n - 8, b.length << 3, true); dv.setUint32(n - 4, Math.floor(b.length / 2 ** 29), true);
  for (let o = 0; o < n; o += 64) {
    let [a, x, c, d] = h;
    for (let i = 0; i < 64; i++) {
      const r = i >> 4, f = r === 0 ? (x & c) | (~x & d) : r === 1 ? (d & x) | (~d & c) : r === 2 ? x ^ c ^ d : c ^ (x | ~d), g = [i, 5 * i + 1, 3 * i + 5, 7 * i][r] & 15;
      const t = (a + f + MD5K[i] + dv.getUint32(o + g * 4, true)) | 0, s = MD5S[r * 4 + (i & 3)];
      a = d; d = c; c = x; x = (x + ((t << s) | (t >>> (32 - s)))) | 0;
    }
    h[0] += a; h[1] += x; h[2] += c; h[3] += d;
  }
  return new Uint8Array(h.buffer);   // 작은 끝 먼저(브라우저가 도는 기기는 모두 그렇다)
}
export function rc4(key, data) {
  const s = Uint8Array.from({ length: 256 }, (_, i) => i), out = new Uint8Array(data.length);
  for (let i = 0, j = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; [s[i], s[j]] = [s[j], s[i]]; }
  for (let n = 0, i = 0, j = 0; n < data.length; n++) { i = (i + 1) & 255; const a = s[i]; j = (j + a) & 255; const b = s[j]; s[i] = b; s[j] = a; out[n] = data[n] ^ s[(a + b) & 255]; }
  return out;
}

const AES = "AES-CBC", aesKey = (k, use) => crypto.subtle.importKey("raw", k, AES, false, [use]);
const encode = async (key, iv, data) => new Uint8Array(await crypto.subtle.encrypt({ name: AES, iv }, await aesKey(key, "encrypt"), data));
/** 채움(padding)이 없는 자료를 푼다: 채움 토막을 만들어 붙이면 브라우저의 AES로 풀 수 있다. */
async function bare(key, iv, data) {
  const pad = await encode(key, data.subarray(data.length - 16), new Uint8Array(0));
  return new Uint8Array(await crypto.subtle.decrypt({ name: AES, iv }, await aesKey(key, "decrypt"), cat(data, pad)));
}
async function aes(key, data, ready) {
  const iv = data.subarray(0, 16), body = data.subarray(16, data.length - (data.length % 16));
  if (body.length < 16) return new Uint8Array(0);
  try { return new Uint8Array(await crypto.subtle.decrypt({ name: AES, iv }, ready ?? (await aesKey(key, "decrypt")), body)); } catch { return bare(key, iv, body); }
}
const sha = async (n, d) => new Uint8Array(await crypto.subtle.digest(`SHA-${n}`, d));
/** AES-256의 열쇠 섞기. 5판은 SHA-256 한 번, 6판은 여러 번 돌린다. */
async function hash(R, pw, salt, extra) {
  let k = await sha(256, cat(pw, salt, extra)); if (R < 6) return k;
  for (let i = 0, last = 0; i < 64 || last > i - 32; i++) {
    const one = cat(pw, k, extra), all = new Uint8Array(one.length * 64); for (let j = 0; j < 64; j++) all.set(one, j * one.length);
    const e = (await encode(k.slice(0, 16), k.slice(16, 32), all)).subarray(0, all.length);
    k = await sha([256, 384, 512][e.subarray(0, 16).reduce((a, b) => a + b, 0) % 3], e); last = e[e.length - 1];
  }
  return k.slice(0, 32);
}

/** 암호로 문서 열쇠를 구한다: { key, owner: 주인 암호로 열었는가 }. 암호가 맞지 않으면 null. */
async function docKey({ R, O, U, OE, UE, P, id, bits, meta }, password) {
  if (R >= 5) {
    const pw = new TextEncoder().encode(password).subarray(0, 127), none = new Uint8Array(0), u = U.subarray(0, 48), zero = new Uint8Array(16);
    if (pw.length && same(await hash(R, pw, O.subarray(32, 40), u), O.subarray(0, 32))) return { key: await bare(await hash(R, pw, O.subarray(40, 48), u), zero, OE.subarray(0, 32)), owner: true };
    if (same(await hash(R, pw, U.subarray(32, 40), none), U.subarray(0, 32))) return { key: await bare(await hash(R, pw, U.subarray(40, 48), none), zero, UE.subarray(0, 32)), owner: false };
    return null;
  }
  const n = R === 2 ? 5 : bits / 8, pad = (b) => cat(b, PAD).subarray(0, 32), more = (k, times) => { for (let i = 0; i < times; i++) k = md5(k.subarray(0, n)); return k.subarray(0, n); };
  const twist = (k, i) => k.map((v) => v ^ i);
  const user = (b) => {
    const k = more(md5(cat(pad(b), O.subarray(0, 32), new Uint8Array(new Int32Array([P]).buffer), id, meta || R < 4 ? new Uint8Array(0) : new Uint8Array(4).fill(255))), R > 2 ? 50 : 0);
    if (R === 2) return same(rc4(k, PAD), U.subarray(0, 32)) ? k : null;
    let c = md5(cat(PAD, id)); for (let i = 0; i < 20; i++) c = rc4(twist(k, i), c);
    return same(c, U.subarray(0, 16)) ? k : null;
  };
  const raw = Uint8Array.from(password, (c) => c.charCodeAt(0) & 255), mine = user(raw);
  const ok = more(md5(pad(raw)), R > 2 ? 50 : 0); let o = O.subarray(0, 32);
  for (let i = R > 2 ? 19 : 0; i >= 0; i--) o = rc4(twist(ok, i), o);
  const key = raw.length ? user(o) : null;
  return key ? { key, owner: true } : mine && { key: mine, owner: false };
}

/** 암호가 걸린 PDF를 푼 문서. 풀 수 없으면 오류를 내고, 주인 암호 없이 연 문서가 편집을 막아 두었으면 Shut 오류를 낸다. */
export class Shut extends Error {}
export async function openLocked(L, bytes, password = "") {
  const { PDFName: N, PDFDict, PDFArray, PDFRawStream, PDFHexString, PDFString } = L, END = [...new TextEncoder().encode("endobj")], TAIL = [...new TextEncoder().encode("endstream")];
  const text = (x) => x instanceof PDFString || x instanceof PDFHexString, type = (d) => String(d.lookup(N.of("Type")));
  let known = null, aesed = false;
  const parse = async (open) => {
    const q = L.PDFParser.forBytesWithOptions(bytes, 500, false, false);
    // 길이를 따로 적어 둔(/Length 5 0 R) 스트림: 끝말을 찾아 재면 암호문 끝의 0x0D를 줄바꿈으로 보고 잘라 낸다. 적힌 길이를 쓴다.
    const find = q.findEndOfStreamFallback, dict = q.parseDict; let last = null;
    q.parseDict = function () { return (last = dict.call(this)); };
    q.findEndOfStreamFallback = function (from) {
      const a = this.bytes.offset(), len = known?.lookup(last?.get(N.of("Length")))?.asNumber?.();
      if (len >= 0 && a + len <= bytes.length) { this.bytes.moveTo(a + len); this.skipWhitespaceAndComments(); if (this.matchKeyword(TAIL)) return a + len; this.bytes.moveTo(a); }
      const b = find.call(this, from), short = (16 - ((b - a) % 16)) % 16;
      return aesed && short <= 2 && /^[\r\n]*$/.test(String.fromCharCode(...bytes.subarray(b, b + short))) ? b + short : b;
    };
    q.parseIndirectObject = async function () {
      const ref = this.parseIndirectObjectHeader(); this.skipWhitespaceAndComments();
      const o = this.parseObject(); this.skipWhitespaceAndComments(); this.matchKeyword(END);
      const t = o instanceof PDFRawStream ? type(o.dict) : "";
      if (t === "/XRef") L.PDFXRefStreamParser.forStream(o).parseIntoContext();
      else if (t === "/ObjStm") { if (open) await L.PDFObjectStreamParser.forStream(await open(o, ref), this.shouldWaitForTick).parseIntoContext(); }
      else this.context.assign(ref, open ? await open(o, ref) : o);
      return ref;
    };
    return q.parseDocument();
  };
  const cx = await parse(null); known = cx; const lock = cx.trailerInfo.Encrypt, e = cx.lookup(lock); if (!(e instanceof PDFDict)) throw new Error("암호 정보");
  const num = (k, d) => e.lookup(N.of(k))?.asNumber?.() ?? d, raw = (k) => e.lookup(N.of(k))?.asBytes?.() ?? new Uint8Array(0);
  const V = num("V", 0), R = num("R", 2); if (String(e.lookup(N.of("Filter"))) !== "/Standard" || ![1, 2, 4, 5].includes(V)) throw new Error("모르는 암호 방식");
  const ids = cx.lookup(cx.trailerInfo.ID), meta = String(e.lookup(N.of("EncryptMetadata"))) !== "false";
  const lockInfo = { R, O: raw("O"), U: raw("U"), OE: raw("OE"), UE: raw("UE"), P: num("P", 0) | 0, id: ids instanceof PDFArray ? ids.lookup(0)?.asBytes?.() ?? new Uint8Array(0) : new Uint8Array(0), bits: V === 1 ? 40 : V === 4 ? 128 : num("Length", 40), meta };
  const got = (await docKey(lockInfo, password)) ?? (await docKey(lockInfo, password.normalize("NFKC")));
  if (!got) throw new Error("암호가 다름");
  if (!got.owner && !(lockInfo.P & 8)) throw new Shut();
  const { key } = got;
  const way = (name) => {   // 글자열과 스트림에 쓴 방식
    if (V < 4) return "V2"; if (!name || name === "/Identity") return "None";
    return String(e.lookup(N.of("CF"))?.lookup?.(N.of(name.slice(1)))?.lookup(N.of("CFM")) ?? "/None").slice(1);
  };
  const nameOf = (k) => { const v = e.lookup(N.of(k)); return v ? String(v) : ""; }, forText = way(nameOf("StrF")), forData = way(nameOf("StmF")), big = V === 5 ? await aesKey(key, "decrypt") : null; aesed = forData.startsWith("AES");
  const undo = async (how, data, ref) => {
    if (how === "None" || !data.length) return data;
    if (how === "AESV3") return aes(key, data, big);
    const n = ref.objectNumber, g = ref.generationNumber, k = md5(cat(key, [n & 255, (n >> 8) & 255, (n >> 16) & 255, g & 255, (g >> 8) & 255], how === "AESV2" ? [0x73, 0x41, 0x6c, 0x54] : [])).subarray(0, Math.min(16, key.length + 5));
    if (how === "V2") return rc4(k, data); if (how === "AESV2") return aes(k, data); throw new Error("모르는 암호 방식");
  };
  const hex = (b) => PDFHexString.of(Array.from(b, (v) => v.toString(16).padStart(2, "0")).join(""));
  const walk = async (o, ref) => {
    if (text(o)) return hex(await undo(forText, o.asBytes(), ref));
    if (o instanceof PDFArray) { for (let i = 0; i < o.size(); i++) { const v = o.get(i); if (text(v) || v instanceof PDFArray || v instanceof PDFDict) o.set(i, await walk(v, ref)); } }
    else if (o instanceof PDFDict) { const signed = o.get(N.of("ByteRange")); for (const [k, v] of o.entries()) if ((text(v) || v instanceof PDFArray || v instanceof PDFDict) && !(signed && String(k) === "/Contents")) o.set(k, await walk(v, ref)); }   // 서명 값은 암호를 걸지 않는다
    else if (o instanceof PDFRawStream) {
      await walk(o.dict, ref);
      let how = !meta && type(o.dict) === "/Metadata" ? "None" : forData;
      const fl = o.dict.lookup(N.of("Filter")), first = fl instanceof PDFArray ? fl.lookup(0) : fl;
      if (String(first) === "/Crypt") {   // 이 스트림만 따로 정한 방식
        const dp = o.dict.lookup(N.of("DecodeParms")), own = dp instanceof PDFArray ? dp.lookup(0) : dp;
        how = way(String((own instanceof PDFDict && own.lookup(N.of("Name"))) || "/Identity"));
        if (fl instanceof PDFArray && fl.size() > 1) { fl.remove(0); if (dp instanceof PDFArray) dp.remove(0); else o.dict.delete(N.of("DecodeParms")); } else for (const k of ["Filter", "DecodeParms"]) o.dict.delete(N.of(k));
      }
      o.contents = await undo(how, o.contents, ref);
    }
    return o;
  };
  let bad = null;
  const ctx = await parse(async (o, ref) => { if (lock instanceof L.PDFRef && String(ref) === String(lock)) return o; try { return await walk(o, ref); } catch (x) { bad ??= x; return o; } });
  if (bad) throw bad;
  if (lock instanceof L.PDFRef) ctx.delete(lock);
  delete ctx.trailerInfo.Encrypt;
  return new L.PDFDocument(ctx, true, true);
}
