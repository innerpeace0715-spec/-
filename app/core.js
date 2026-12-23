// 화면과 무관한 부품: 암호화, 첨삭 비교, 바이트 계산, zip, 문서 글자 추출
const Core = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  /* 암호화: 무작위 기록장 열쇠로 모든 내용을 AES-256-GCM 암호화하고,
     그 열쇠를 비밀번호와 복구 코드로 각각 한 번씩 감싸 둔다. */
  const ITER = 600000;
  const aes = (raw, use) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, use);
  async function derive(secret, salt, iter) {
    const k = await crypto.subtle.importKey('raw', enc.encode(secret.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    return aes(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256), ['encrypt', 'decrypt']);
  }
  // where(문서 경로)를 함께 인증하므로 암호문을 다른 문서로 옮기면 열리지 않는다.
  async function seal(key, bytes, where) {
    const iv = rnd(12);
    const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(where) }, key, bytes);
    return { iv: b64(iv), c: b64(new Uint8Array(c)) };
  }
  const open = async (key, box, where) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv), additionalData: enc.encode(where) }, key, unb64(box.c)));
  const sealJSON = (key, obj, where) => seal(key, enc.encode(JSON.stringify(obj)), where);
  const openJSON = async (key, box, where) => JSON.parse(dec.decode(await open(key, box, where)));

  async function wrap(raw, secret, kind) {
    const salt = rnd(16);
    return { salt: b64(salt), iter: ITER, ...await seal(await derive(secret, salt, ITER), raw, 'vault/' + kind) };
  }
  const unwrap = async (w, secret, kind) => open(await derive(secret, unb64(w.salt), w.iter), w, 'vault/' + kind);
  const ABC = 'ABCDEFGHJKMNPQRSTVWXYZ23456789QR'.slice(0, 30);
  function recoveryCode() {
    let s = '';
    while (s.length < 24) for (const b of rnd(32)) if (b < 240 && s.length < 24) s += ABC[b % 30];
    return s.match(/.{4}/g).join('-');
  }
  const cleanCode = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

  // 나이스 기준: 한글 3바이트, 영문·숫자·공백 1바이트, 줄바꿈 2바이트
  const bytes = s => { s = s.replace(/\r\n?/g, '\n'); return enc.encode(s).length + (s.match(/\n/g) || []).length; };
  const chars = s => [...s.replace(/\r\n?/g, '\n')].length;

  // 어절 단위 비교 → [[' '|'-'|'+', 글자], …]
  function diff(a, b) {
    const cut = s => s.match(/\s+|[^\s.,;:!?()'"“”‘’]+|[^\s]/g) || [];
    let A = cut(a), B = cut(b), pre = 0, end = 0;
    while (pre < A.length && pre < B.length && A[pre] === B[pre]) pre++;
    while (end < A.length - pre && end < B.length - pre && A[A.length - 1 - end] === B[B.length - 1 - end]) end++;
    const head = A.slice(0, pre), tail = end ? A.slice(-end) : [];
    A = A.slice(pre, A.length - end); B = B.slice(pre, B.length - end);
    const n = A.length, m = B.length, raw = head.map(t => [' ', t]);
    if (n * m > 2e7) raw.push(['-', A.join('')], ['+', B.join('')]);
    else {
      const W = m + 1, L = new Uint32Array((n + 1) * W);
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
        L[i * W + j] = A[i] === B[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
      let i = 0, j = 0;
      while (i < n || j < m) {
        if (i < n && j < m && A[i] === B[j]) { raw.push([' ', A[i]]); i++; j++; }
        else if (j >= m || (i < n && L[(i + 1) * W + j] >= L[i * W + j + 1])) raw.push(['-', A[i++]]);
        else raw.push(['+', B[j++]]);
      }
    }
    tail.forEach(t => raw.push([' ', t]));
    // 바뀐 어절 사이에 낀 공백은 함께 묶어 읽기 쉽게 한다.
    const out = []; let d = '', p = '';
    const flush = () => { if (d) out.push(['-', d]); if (p) out.push(['+', p]); d = p = ''; };
    raw.forEach(([k, t], x) => {
      if (k === '-') d += t; else if (k === '+') p += t;
      else if (/^ +$/.test(t) && (d || p) && raw[x + 1] && raw[x + 1][0] !== ' ') { d += t; p += t; }
      else { flush(); const l = out[out.length - 1]; if (l && l[0] === ' ') l[1] += t; else out.push([' ', t]); }
    });
    flush();
    return out;
  }

  const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = u => { let c = ~0; for (const b of u) c = crcT[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
  // 압축하지 않는 zip. files: [[이름, Uint8Array|string]]
  function zip(files) {
    const parts = [], dir = []; let at = 0, dirLen = 0;
    for (let [name, data] of files) {
      if (typeof data === 'string') data = enc.encode(data);
      const nm = enc.encode(name), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), sum = crc(data);
      h.setUint32(0, 0x04034b50, true); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true);
      for (const [v, o] of [[h, 4], [c, 6]]) {
        v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x21, true);
        v.setUint32(o + 10, sum, true); v.setUint32(o + 14, data.length, true); v.setUint32(o + 18, data.length, true); v.setUint16(o + 22, nm.length, true);
      }
      c.setUint32(42, at, true);
      parts.push(h.buffer, nm, data); dir.push(c.buffer, nm);
      at += 30 + nm.length + data.length; dirLen += 46 + nm.length;
    }
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, dirLen, true); e.setUint32(16, at, true);
    return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
  }
  async function unzip(u8, want) {
    const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), out = {};
    let e = u8.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw Error('zip');
    let p = v.getUint32(e + 16, true), total = 0;
    for (let n = v.getUint16(e + 10, true); n--;) {
      const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      if (want.test(name)) {
        const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), body = u8.subarray(s, s + size);
        if (how === 0) out[name] = body;
        else {
          const r = new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), got = [];
          for (let x; !(x = await r.read()).done;) { total += x.value.length; if (total > 6e7) throw Error('zip too large'); got.push(x.value); }
          out[name] = new Uint8Array(await new Blob(got).arrayBuffer());
        }
      }
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return out;
  }
  // docx·hwpx·pptx에서 글자만 뽑는다.
  async function officeText(u8, ext) {
    const want = { docx: /^word\/document\.xml$/, hwpx: /^Contents\/section\d+\.xml$/, pptx: /^ppt\/slides\/slide\d+\.xml$/ }[ext];
    const parts = await unzip(u8, want), num = s => +(s.match(/(\d+)\.xml$/) || [0, 0])[1];
    return Object.keys(parts).sort((a, b) => num(a) - num(b)).map(k => {
      const x = new DOMParser().parseFromString(dec.decode(parts[k]), 'text/xml'), lines = [];
      for (const p of x.getElementsByTagNameNS('*', 'p')) {
        let s = '';
        for (const t of p.getElementsByTagNameNS('*', 't')) { let q = t.parentNode; while (q && q.localName !== 'p') q = q.parentNode; if (q === p) s += t.textContent; }
        lines.push(s);
      }
      return (ext === 'pptx' ? '[슬라이드 ' + num(k) + ']\n' : '') + lines.join('\n');
    }).join('\n\n');
  }
  return { rnd, b64, unb64, aes, seal, open, sealJSON, openJSON, wrap, unwrap, recoveryCode, cleanCode, bytes, chars, diff, zip, officeText };
})();
if (typeof module !== 'undefined') module.exports = Core;
