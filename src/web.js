// 크롬북(웹 앱) 전용 도구: zip 읽기, 최근 파일(파일 핸들) 기억.
// Windows 앱에서는 쓰지 않는다(압축은 앱이 직접 풀고, 최근 항목은 경로로 기억한다).

/**
 * zip 안의 파일 목록. 내용은 열 때 풀린다(get()). 한국어 Windows에서 만든 zip(CP949 이름)도 바르게 읽는다.
 * 지원: 저장(0)·deflate(8). zip64·암호는 건너뛰고 skipped로 센다.
 */
export function readZip(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  // 끝에서 '중앙 디렉터리 끝' 표시(PK\5\6)를 찾는다.
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("zip 파일이 아니거나 손상되었습니다.");
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  if (p === 0xffffffff || count === 0xffff) throw new Error("4GB가 넘는 zip(zip64)은 크롬북 버전에서 열 수 없습니다.");
  const utf8 = new TextDecoder("utf-8", { fatal: true }), euckr = new TextDecoder("euc-kr");
  const files = [];
  let skipped = 0;
  for (let n = 0; n < count && p + 46 <= b.length; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const flags = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const raw = b.subarray(p + 46, p + 46 + nlen);
    p += 46 + nlen + xlen + clen;
    let name;
    if (flags & 0x800) name = new TextDecoder().decode(raw);
    else { try { name = utf8.decode(raw); } catch { name = euckr.decode(raw); } }
    name = name.replace(/\\/g, "/");
    if (name.endsWith("/") || name.startsWith("__MACOSX/") || /(^|\/)\.DS_Store$/.test(name)) continue;
    // ..·절대 경로 제거
    name = name.split("/").filter((s) => s && s !== "." && s !== "..").join("/");
    if (!name) continue;
    if (flags & 1 || (method !== 0 && method !== 8) || csize === 0xffffffff || local + 30 > b.length) { skipped++; continue; }
    const get = async () => {
      const ln = dv.getUint16(local + 26, true), lx = dv.getUint16(local + 28, true);
      const data = b.subarray(local + 30 + ln + lx, local + 30 + ln + lx + csize);
      if (method === 0) return data.slice();
      const out = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
      return new Uint8Array(out);
    };
    files.push({ name, size: usize, get });
  }
  files.sort((a, c) => a.name.toLowerCase().localeCompare(c.name.toLowerCase()));
  return { files, skipped };
}

// ───── 최근 파일: 파일 핸들을 IndexedDB에 둔다(다시 열 때 크롬이 권한을 한 번 묻는다) ─────
const DB = "miribogi", STORE = "recent";
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx(mode, f) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, mode), s = t.objectStore(STORE);
    const out = f(s);
    t.oncomplete = () => res(out instanceof IDBRequest ? out.result : out);
    t.onerror = () => rej(t.error);
  });
}
/** [{ name, handle }] 최근 것부터 */
export async function recentHandles() {
  try { const v = await tx("readonly", (s) => s.get("list")); return Array.isArray(v) ? v : []; } catch { return []; }
}
export async function rememberHandle(handle) {
  if (!handle?.name) return;
  const list = await recentHandles();
  const keep = [];
  for (const it of list) { try { if (!(await it.handle.isSameEntry(handle))) keep.push(it); } catch { keep.push(it); } }
  await tx("readwrite", (s) => s.put([{ name: handle.name, handle }, ...keep].slice(0, 6), "list")).catch(() => {});
}
export async function forgetHandle(i) {
  const list = await recentHandles();
  list.splice(i, 1);
  await tx("readwrite", (s) => s.put(list, "list")).catch(() => {});
}
/** 핸들에서 파일 꺼내기(권한이 없으면 묻는다: 사용자가 누른 뒤에 불러야 한다) */
export async function fileFromHandle(handle) {
  if ((await handle.queryPermission?.({ mode: "read" })) !== "granted" && (await handle.requestPermission?.({ mode: "read" })) !== "granted") throw new Error("파일을 읽을 권한이 없습니다.");
  return handle.getFile();
}

/** 내려받기: 저장 창(있으면) 또는 브라우저 내려받기 */
/** avoid: 원본 파일의 자리. 여기에는 덮어쓰지 않는다. */
export async function saveBlob(blob, name, avoid = null) {
  if (window.showSaveFilePicker) {
    const ext = name.includes(".") ? name.slice(name.lastIndexOf(".")) : "";
    let h;
    try {
      h = await window.showSaveFilePicker({ suggestedName: name, ...(ext ? { types: [{ description: ext.slice(1).toUpperCase(), accept: { [blob.type || "application/octet-stream"]: [ext] } }] } : {}) });
    } catch (e) { if (e?.name === "AbortError") return null; throw e; }
    if (avoid && (await h.isSameEntry(avoid).catch(() => false))) throw new Error("원본에는 덮어쓰지 않습니다. 다른 이름으로 저장해 주세요.");
    const w = await h.createWritable();
    await w.write(blob); await w.close();
    return h.name;
  }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return name;
}

/** 동영상 파일에 HEVC 영상 트랙이 있는가(mp4·mov 머리 부분에서 코덱 이름을 찾는다). */
export async function looksHevc(file) {
  const scan = async (blob) => {
    const b = new Uint8Array(await blob.arrayBuffer());
    for (let i = 0; i + 4 <= b.length; i++) if ((b[i] === 0x68 && b[i + 1] === 0x76 && b[i + 2] === 0x63 && b[i + 3] === 0x31) || (b[i] === 0x68 && b[i + 1] === 0x65 && b[i + 2] === 0x76 && b[i + 3] === 0x31)) return true;
    return false;
  };
  const N = 4 * 1024 * 1024;   // 코덱 정보(moov)는 보통 맨 앞이나 맨 뒤에 있다
  return (await scan(file.slice(0, N))) || (file.size > N && (await scan(file.slice(-N))));
}
