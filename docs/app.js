// 미리보기: PDF·이미지·문서·동영상을 열고, 보고, 표시하는 뷰어.
import * as pdfjs from "./vendor/pdf.min.js";
import { readZip, looksHevc, recentHandles, rememberHandle, forgetHandle, fileFromHandle, saveBlob, DROID, appFile, pickedInApp } from "./web.js";
import { installTouch } from "./touch.js";
import { installDrag, toLines } from "./drag.js";
import { installMemo } from "./memo.js";
import { toHtml, sanitize, FRAME_CSS, OFFICE_EXT, HTML_EXT, TEXT_EXT, kindName, looksText, readBook, lib as loadLib } from "./docs.js";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdf.worker.min.js", import.meta.url).href;
const VENDOR = new URL("./vendor/", import.meta.url).href;

const T = window.__TAURI__ ?? null;          // 브라우저에서 열면 null (시험용 대체 경로 사용)
const PEEK = new URLSearchParams(location.search).has("peek");   // 빠른 미리보기 창
const WEB = !T;   // 크롬북 등 브라우저에 설치한 웹 앱과 갤럭시 탭 앱(파일은 파일 객체·핸들로 다룬다)
const SAVED_IN = DROID ? " 내 파일의 ‘다운로드 › 미리보기’ 폴더에 있습니다." : "";
const DEVICE = DROID ? "갤럭시 탭" : "크롬북";
const BASE = 96 / 72;                        // 100%에서 PDF 1pt가 차지하는 CSS 픽셀
const MAX_PIXELS = 16e6;                     // 쪽 하나에 쓰는 캔버스 픽셀 상한
const FONT = '"Segoe UI", "Malgun Gothic", "맑은 고딕", sans-serif';
const LINE = 1.3;
const HL_ALPHA = 0.4;
const COLOR_NAME = { "#1b1b1b": "검정", "#e5484d": "빨강", "#f76b15": "주황", "#ffd60a": "노랑", "#30a46c": "초록", "#0090ff": "파랑", "#8e4ec6": "보라" };
const COLORS = ["#1b1b1b", "#e5484d", "#f76b15", "#ffd60a", "#30a46c", "#0090ff", "#8e4ec6"];
const IMAGE_EXT = ["png", "jpg", "jpeg", "jfif", "pjpeg", "webp", "gif", "bmp", "dib", "avif", "apng", "svg", "ico", "cur"];
const VIDEO_EXT = ["mp4", "m4v", "webm", "mov", "mkv", "ogv", "3gp", "ts", "m2ts", "mpg", "mpeg", "avi", "wmv"];
const AUDIO_EXT = ["mp3", "wav", "m4a", "m4b", "aac", "ogg", "oga", "opus", "flac", "weba", "wma"];
const MEDIA_EXT = [...VIDEO_EXT, ...AUDIO_EXT];
// 열면 자동으로 풀어 안의 파일 목록을 보여 주는 압축 형식(앱이 직접 또는 Windows tar.exe로 푼다)
const ARC_EXT = ["zip", "7z", "rar", "tar", "gz", "tgz", "bz2", "tbz2", "xz", "txz", "cab", "jar", "apk", "vsix", "nupkg", "xpi", "whl"];
const ALL_EXT = ["pdf", ...IMAGE_EXT, ...new Set([...OFFICE_EXT, ...HTML_EXT]), ...MEDIA_EXT, ...ARC_EXT.filter((e) => !HTML_EXT.includes(e))];

const $ = (id) => document.getElementById(id);
const viewer = $("viewer"), pagesEl = $("pages"), side = $("side"), frame = $("frame"), video = $("video");

const S = {
  kind: null, doc: null, bytes: null, name: "", path: null,
  pages: [], zoom: 1, tool: "hand", current: 0,
  undo: [], redo: [], dirty: false,
  cfg: { pen: { color: "#1b1b1b", width: 3 }, hl: { color: "#ffd60a", width: 14 }, text: { color: "#1b1b1b", width: 6 }, eraser: { mode: localStorage.getItem("eraser") === "pixel" ? "pixel" : "stroke", width: 10 } },
  hits: [], hitIdx: -1, findToken: 0, docToken: 0,
  docs: [], ext: "", sel: null, docEdit: null, saved: null,
};
const TOOL_LABEL = { hand: "선택", pen: "펜", hl: "형광펜", eraser: "지우개", text: "텍스트", sign: "서명", edit: "내용 고치기", region: "서클 투 서치" };
/* 모든 단축키. id: [묶음, 이름, 기본값]. 값은 "C-KeyS"처럼 조합 키(C=Ctrl, A=Alt, S=Shift) + 키 코드.
   묶음마다 쓰이는 상황(ctx)이 정해져 있고, 같은 때에 함께 쓰이는 묶음끼리만 겹치지 않으면 된다. */
const KEY_GROUPS = [
  ["file", "파일", "app", "어디서나 · Ctrl 또는 Alt와 함께(F 키는 단독)"],
  ["view", "보기", "app", "어디서나 · Ctrl 또는 Alt와 함께(F 키는 단독)"],
  ["edit", "편집", "app", "어디서나 · Ctrl 또는 Alt와 함께(F 키는 단독)"],
  ["tool", "도구", "doc", "문서·사진을 볼 때"],
  ["page", "쪽 이동", "doc", "문서·사진을 볼 때"],
  ["find", "찾기 칸", "find", "찾기 칸이 열려 있을 때"],
  ["region", "서클 투 서치", "region", "검색 결과 창이 열려 있을 때"],
  ["media", "동영상·소리", "media", "동영상·소리를 재생할 때"],
  ["info", "정보 카드", "info", "파일 정보 카드가 보일 때"],
  ["start", "시작 화면", "start", "파일을 열기 전 시작 화면에서"],
  ["keys", "단축키 설정", "keys", "이 설정 창에서"],
  ["global", "Windows 전체", "global", "다른 앱을 쓰는 중에도(이 앱이 실행 중일 때)"],
  ["fixed", "고정", "fixed", "바꿀 수 없는 키"],
];
const GROUP_CTX = Object.fromEntries(KEY_GROUPS.map(([g, , c]) => [g, c]));
const SHORTCUTS = {
  open: ["file", "열기", "C-KeyO"], save: ["file", "저장", "C-KeyS"], download: ["file", "내려받기(다른 곳에 사본 저장)", "CS-KeyS"], print: ["file", "인쇄", "C-KeyP"],
  main: ["file", "메인으로 전환", "C-KeyM"], close: ["file", "창 닫기", "C-KeyW"], keys: ["file", "단축키 설정 열기", "C-Comma"],
  filePrev: ["file", "폴더의 이전 파일", "C-ArrowLeft"], fileNext: ["file", "폴더의 다음 파일", "C-ArrowRight"],
  zoomIn: ["view", "확대", "C-Equal"], zoomOut: ["view", "축소", "C-Minus"], fit: ["view", "너비 맞춤", "C-Digit0"], actual: ["view", "실제 크기", "C-Digit1"],
  full: ["view", "전체 화면", "F11"], side: ["view", "사이드바", "C-KeyB"], goto: ["view", "쪽 번호로 가기", "C-KeyG"],
  undo: ["edit", "실행 취소", "C-KeyZ"], redo: ["edit", "다시 실행", "C-KeyY"], find: ["edit", "찾기", "C-KeyF"],
  memo: ["edit", "메모장 열기·닫기", "C-KeyE"], memoAdd: ["edit", "고른 글을 메모장에 담기", "CS-KeyE"],
  findNext: ["edit", "다음 찾기", "F3"], findPrev: ["edit", "이전 찾기", "S-F3"], ocr: ["edit", "텍스트 인식", "C-KeyR"],
  hand: ["tool", "선택", "KeyV"], pen: ["tool", "펜", "KeyP"], hl: ["tool", "형광펜", "KeyH"], eraser: ["tool", "지우개", "KeyE"],
  text: ["tool", "텍스트", "KeyT"], edit: ["tool", "내용 고치기", "KeyD"], sign: ["tool", "서명", "KeyG"], region: ["tool", "서클 투 서치", "KeyQ"],
  size1: ["tool", "굵기: 가늘게", "Digit1"], size2: ["tool", "굵기: 보통", "Digit2"], size3: ["tool", "굵기: 굵게", "Digit3"],
  colorPrev: ["tool", "이전 색", "BracketLeft"], colorNext: ["tool", "다음 색", "BracketRight"], eraseMode: ["tool", "지우개: 획·픽셀 전환", "KeyX"], selDel: ["tool", "고른 표시 지우기", "Delete"], selCopy: ["tool", "고른 표시 복제", "KeyC"],
  pagePrev: ["page", "이전 쪽", "PageUp"], pageNext: ["page", "다음 쪽", "PageDown"], pageFirst: ["page", "첫 쪽", "Home"], pageLast: ["page", "마지막 쪽", "End"], pageRotR: ["page", "쪽을 오른쪽으로 돌리기", "KeyR"], pageRotL: ["page", "쪽을 왼쪽으로 돌리기", "S-KeyR"],
  findEnter: ["find", "다음 결과", "Enter"], findBack: ["find", "이전 결과", "S-Enter"], findClose: ["find", "찾기 닫기", "Escape"],
  rWeb: ["region", "웹 검색", "C-Enter"], rLens: ["region", "이미지 검색", "C-KeyI"], rTr: ["region", "번역", "C-KeyT"], rCopy: ["region", "글자 복사", "CS-KeyC"], rClose: ["region", "닫기", "Escape"],
  play: ["media", "재생 / 일시 정지", "Space"], back5: ["media", "5초 뒤로", "ArrowLeft"], fwd5: ["media", "5초 앞으로", "ArrowRight"],
  back10: ["media", "10초 뒤로", "KeyJ"], fwd10: ["media", "10초 앞으로", "KeyL"], frameBack: ["media", "한 프레임 뒤로(일시 정지 중)", "Comma"], frameFwd: ["media", "한 프레임 앞으로(일시 정지 중)", "Period"],
  toStart: ["media", "처음으로", "Home"], toEnd: ["media", "끝으로", "End"],
  slower: ["media", "느리게", "S-Comma"], faster: ["media", "빠르게", "S-Period"], rate1: ["media", "기본 속도(1×)", "Equal"],
  volUp: ["media", "소리 크게", "ArrowUp"], volDown: ["media", "소리 작게", "ArrowDown"], mute: ["media", "음소거", "KeyM"],
  loop: ["media", "반복 재생", "KeyR"], pip: ["media", "PIP(작은 창)", "KeyI"], vfull: ["media", "전체 화면", "KeyF"],
  iOpen: ["info", "기본 앱으로 열기", "Enter"], iReveal: ["info", "폴더에서 보기", "KeyF"],
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => ["recent" + n, ["start", `최근 항목 ${n}번 열기`, "Digit" + n]])),
  kPrev: ["keys", "이전 항목", "A-ArrowUp"], kNext: ["keys", "다음 항목", "A-ArrowDown"], kPrevGroup: ["keys", "이전 묶음", "A-ArrowLeft"], kNextGroup: ["keys", "다음 묶음", "A-ArrowRight"],
  kReset: ["keys", "고른 항목 기본값", "A-Backspace"], kResetAll: ["keys", "모두 기본값", "AS-Backspace"],
};
/** 보조 키(설정과 상관없이 늘 함께 동작) */
const EXTRA_COMBO = { "CS-KeyZ": "redo", "C-NumpadAdd": "zoomIn", "CS-Equal": "zoomIn", "C-NumpadSubtract": "zoomOut" };
const RESERVED_COMBO = ["C-KeyC", "C-KeyV", "C-KeyX", "C-KeyA", "F5", "S-F5", "C-F5", "A-F4", "A-Tab", "A-Space"];
const BROWSER_COMBO = ["C-KeyR", "CS-KeyR", "C-KeyF", "C-KeyG", "CS-KeyG", "C-KeyP", "CS-KeyP", "C-KeyJ", "C-KeyU", "C-KeyH", "CS-KeyI", "F3", "S-F3", "F7", "F12"];
const ctxOf = (id) => GROUP_CTX[SHORTCUTS[id][0]];
/** 두 상황이 같은 때에 함께 쓰여 키가 겹치면 안 되는가 */
function ctxClash(a, b) {
  if (a === "global" || b === "global" || a === "fixed" || b === "fixed") return false;
  if (a === b || a === "app" || b === "app" || a === "keys" || b === "keys") return true;
  // 찾기 칸과 결과 창은 같은 키를 써도 된다: 둘 다 열려 있으면 결과 창이 먼저다.
  return (a === "doc" && (b === "find" || b === "region")) || (b === "doc" && (a === "find" || a === "region"));
}
S.akeys = {};
function loadKeys() {
  for (const k of Object.keys(SHORTCUTS)) S.akeys[k] = SHORTCUTS[k][2];
  let a = {};
  try { a = JSON.parse(localStorage.getItem("akeys") ?? "{}") ?? {}; } catch {}
  try {   // 2.5 이전: 도구 키는 "v"처럼 글자 하나로 따로 저장했다
    const old = JSON.parse(localStorage.getItem("keys") ?? "null");
    if (old) for (const [t, k] of Object.entries(old)) if (SHORTCUTS[t] && typeof k === "string" && /^[a-z0-9]$/.test(k) && !a[t]) a[t] = /\d/.test(k) ? "Digit" + k : "Key" + k.toUpperCase();
  } catch {}
  for (const k of Object.keys(S.akeys)) if (typeof a[k] === "string" && /^(([CAS]+-)?[A-Za-z0-9]+)?$/.test(a[k])) S.akeys[k] = a[k];
  return fixClashes();
}
const KEYS_GONE = loadKeys();
const saveKeys = () => { localStorage.setItem("akeys", JSON.stringify(S.akeys)); localStorage.removeItem("keys"); };
/** 지금 쓰이는 상황들(앞쪽이 우선) */
function activeCtx() {
  if ($("dlg").open) return [];
  if (S.kind === "media") return ["media"];
  if (document.body.classList.contains("info")) return ["info"];
  const c = [];
  if (!$("region").hidden) c.push("region");
  if (!$("find").hidden) c.push("find");
  if (S.pages.length || S.kind === "html") c.push("doc");
  if (!S.kind) c.push("start");
  return c;
}
function idFor(combo, ctxs) {
  if (!combo) return undefined;
  for (const c of ctxs) { const id = Object.keys(S.akeys).find((k) => S.akeys[k] === combo && ctxOf(k) === c); if (id) return id; }
}
/** 예전 설정과 새 기본 키가 부딪히면: 사용자가 바꾼 쪽을 남기고 다른 쪽은 비운다(설정에서 다시 지정). */
function fixClashes() {
  const ids = Object.keys(S.akeys), gone = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = ids[i], b = ids[j];
    if (!S.akeys[a] || S.akeys[a] !== S.akeys[b] || !ctxClash(ctxOf(a), ctxOf(b))) continue;
    const aMine = S.akeys[a] !== SHORTCUTS[a][2], bMine = S.akeys[b] !== SHORTCUTS[b][2];
    const drop = !aMine && bMine ? a : b;
    S.akeys[drop] = ""; gone.push(SHORTCUTS[drop][1]);
  }
  return gone;
}
window.addEventListener("storage", () => { loadKeys(); applyKeys(); });   // 다른 창(빠른 미리보기)에도 바로 반영
/** 도구별 굵기 단계(굿노트처럼 세 가지 중에서 고른다) */
const SIZES = { pen: [1.5, 3, 6], hl: [9, 14, 22], text: [3, 6, 12], eraser: [4, 10, 18] };
try {
  const saved = JSON.parse(localStorage.getItem("cfg") ?? "{}");
  for (const t of ["pen", "hl", "text", "eraser"]) if (saved[t]) {
    if (/^#[0-9a-f]{6}$/i.test(saved[t].color ?? "")) S.cfg[t].color = saved[t].color;
    if (SIZES[t].includes(saved[t].width)) S.cfg[t].width = saved[t].width;
  }
} catch {}
const saveCfg = () => localStorage.setItem("cfg", JSON.stringify(S.cfg));
window.__app = S; // 시험 스크립트용
document.body.classList.add("noside");   // 쪽 축소판(사이드바)은 숨긴 채로 시작한다(단추·단축키로 열기)
if (PEEK) document.body.classList.add("peek");

// ───────────────────────── 공통 도우미 ─────────────────────────
let toastTimer;
function toast(msg, ms = 3200) {
  const el = $("toast");
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer);
  if (ms) toastTimer = setTimeout(() => (el.hidden = true), ms);
}
const scale = () => S.zoom * BASE;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const extOf = (name) => (name.match(/\.([^.\\/]+)$/)?.[1] ?? "").toLowerCase();
const baseName = (p) => p.replace(/[\\/]+$/, "").replace(/^.*[\\/]/, "") || p;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/** 대화상자를 띄우고 누른 단추의 값을 돌려준다. Esc는 null. */
function dialog({ title, body = [], buttons }) {
  const dlg = $("dlg");
  return new Promise((resolve) => {
    const done = (v) => { dlg.close(); dlg.replaceChildren(); resolve(v); };
    const foot = el("div", { className: "foot" }, ...buttons.map((b) => el("button", {
      className: "tb" + (b.accent ? " accent" : ""), textContent: b.label, onclick: () => done(typeof b.value === "function" ? b.value() : b.value),
    })));
    dlg.replaceChildren(el("h3", { textContent: title }), el("div", { className: "body" }, ...body), foot);
    dlg.oncancel = (e) => { e.preventDefault(); done(null); };
    dlg.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter" && !e.isComposing && e.target.tagName !== "BUTTON") { e.preventDefault(); foot.querySelector(".accent")?.click(); }
    };
    dlg.showModal();
    (dlg.querySelector("input") ?? foot.querySelector(".accent"))?.focus();
  });
}

async function confirmDiscard() {
  if (!S.dirty || PEEK) return true;
  const msg = "저장하지 않은 변경 사항이 있습니다. 저장하지 않고 계속하시겠습니까?";
  if (T) return await T.dialog.ask(msg, { title: "미리보기", kind: "warning" });
  return confirm(msg);
}

function setDirty(v) {
  S.dirty = v; if (v) S.edits = (S.edits ?? 0) + 1;
  if (T && !PEEK) T.core.invoke("set_dirty", { on: !!v }).catch(() => {});
  const title = S.name ? `${v ? "● " : ""}${S.name} - 미리보기` : "미리보기";
  document.title = title;
  T?.window.getCurrentWindow().setTitle(title).catch(() => {});
}

function openExternal(url) {
  if (T?.opener) T.opener.openUrl(url).catch((e) => toast(`브라우저를 열 수 없습니다. (${e})`));
  else window.open(url, "_blank", "noopener");
}

// ───────────────────────── 열기 ─────────────────────────
async function pickAndOpen() {
  if (!T) {
    // 크롬북: 파일 핸들을 받아 최근 항목에 기억한다(없으면 예전 방식).
    if (!window.showOpenFilePicker) return $("filePick").click();
    let h;
    try { [h] = await window.showOpenFilePicker({ multiple: false }); } catch { return; }
    return openHandle(h);
  }
  const path = await T.dialog.open({ multiple: false, filters: [{ name: "모든 파일", extensions: ["*"] }, { name: "문서·이미지·미디어", extensions: ALL_EXT }] });
  if (path) await openPath(path);
}

const MB = 1048576;
const readPath = async (path, max) => new Uint8Array(await T.core.invoke("read_file", { path, max }));
/** 여는 요청의 순번. 여는 도중 다른 파일을 열면 앞선 요청은 화면에 반영하지 않는다. */
let openSeq = 0;
class Stale extends Error {}
const fresh = (seq) => { if (seq !== openSeq) throw new Stale(); };

/** 파일 앞부분으로 알아보는 형식 */
function sniff(h) {
  const at = (i, ...v) => v.every((x, k) => h[i + k] === x);
  if (new TextDecoder("latin1").decode(h.subarray(0, 1024)).includes("%PDF-")) return "pdf";
  if (at(0, 0x89, 0x50, 0x4e, 0x47) || at(0, 0xff, 0xd8, 0xff) || at(0, 0x47, 0x49, 0x46, 0x38) || (at(0, 0x42, 0x4d) && [12, 40, 52, 56, 108, 124].includes(h[14] | (h[15] << 8))) || (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50))) return "image";
  if (at(0, 0x50, 0x4b, 0x03, 0x04)) return "zip";
  if (at(0, 0xd0, 0xcf, 0x11, 0xe0)) return "ole";
  return looksText(h) ? "text" : null;
}

let openedFile = null;   // 지금 연 파일과 그때의 수정 시각(같은 파일을 다시 열라고 할 때 바뀌었는지 보려고)
async function openPath(path) {
  if (!(await confirmDiscard())) { arcNext = null; return; }
  const seq = ++openSeq;
  const name = baseName(path), ext = extOf(name);
  // 압축 파일 안에서 연 파일이면 목록으로 돌아가는 단추를 띄운다.
  arcFrom = arcNext; arcNext = null;
  $("backArc").hidden = !arcFrom;
  if (arcFrom) $("backArc").querySelector("span").textContent = srcName(arcFrom);
  let info = null;
  try {
    info = await T.core.invoke("file_info", { path }).catch(() => null);
    fresh(seq);
    openedFile = { path, modified: info?.modified ?? null };
    if (info?.dir) return showInfo(name, path, info);
    const cap = (TEXT_EXT.includes(ext) ? 16 : PEEK ? 400 : 1500) * MB;
    if (ARC_EXT.includes(ext) && T) {
      await openArchive(path, name, seq);
    } else if (MEDIA_EXT.includes(ext)) {
      openMedia(path, name, path, AUDIO_EXT.includes(ext), info);
    } else if (!ALL_EXT.includes(ext)) {
      // 확장자로 모르는 파일: 앞부분을 보고 글이면 글로, PDF·그림이면 그대로, 압축·복합 문서면 안을 열어 본다.
      const head = info?.size === 0 ? new Uint8Array() : new Uint8Array(await T.core.invoke("read_head", { path, len: 65536 }));
      fresh(seq);
      const kind = head.length ? sniff(head) : "text";
      if (!kind) return showInfo(name, path, info);
      const bytes = head.length < 65536 ? head : await readPath(path, (kind === "text" ? 16 : PEEK ? 400 : 1500) * MB);
      fresh(seq);
      if (kind === "pdf" || kind === "image") await openBytes(bytes, name, path, seq);
      else if (kind === "text") await openHtml(bytes, "txt", name, path, seq);
      else {
        // zip이면 안에 든 항목 목록을, 복합 문서면 한컴·오피스 형식으로 차례로 시도한다.
        let ok = false;
        for (const t of kind === "zip" ? ["docx", "xlsx", "pptx", "hwpx", "zip"] : ["hwp", "doc", "xls", "ppt", "cell"]) {
          try { await openHtml(bytes, t, name, path, seq); ok = true; break; } catch (e) { if (e instanceof Stale) throw e; }
        }
        if (!ok) return showInfo(name, path, info);
      }
    } else {
      let done = false, why = "";
      if (OFFICE_EXT.includes(ext)) {
        const quick = HTML_EXT.includes(ext);
        const conv = T.core.invoke("convert_office", { path }).then((pdf) => ({ pdf }), (e) => ({ err: String(e?.message ?? e) }));
        // 전에 바꿔 둔 결과가 있으면 곧바로 온다. 아니면 기다리지 않고 간이 보기부터 띄운다.
        let r = await Promise.race([conv, new Promise((res) => setTimeout(() => res(null), quick ? 150 : 2 ** 30))]);
        fresh(seq);
        if (!r) {
          try {
            await openHtml(await readPath(path, cap), ext, name, path, seq, "원본 레이아웃을 불러오는 중…", 0);
            done = true;
          } catch (e) { if (e instanceof Stale) throw e; toast("원본 레이아웃을 불러오는 중…", 0); }
          r = await conv;
          fresh(seq);
        }
        if (r.pdf) {
          await openBytes(await readPath(r.pdf), name, path, seq);
          $("toast").hidden = true;
          done = true;
        } else {
          why = r.err;
          if (done && !PEEK) toast(/설치/.test(why) ? "Office가 없어 간단히 표시합니다. 레이아웃이 원본과 다를 수 있습니다." : `원본 레이아웃으로 바꾸지 못해 간단히 표시합니다. (${why})`, 5000);
          else $("toast").hidden = true;
        }
      }
      if (!done) {
        const bytes = await readPath(path, cap);
        fresh(seq);
        if (HTML_EXT.includes(ext)) await openHtml(bytes, ext, name, path, seq);
        else await openBytes(bytes, name, path, seq, ext);
      }
    }
    if (/miribogi-screen\.bmp$/i.test(path)) { fresh(seq); await startScreenSearch(seq); return; }
    if ($("toast").textContent === "여는 중…") $("toast").hidden = true;
    if (!PEEK) remember(path);
  } catch (e) {
    if (e instanceof Stale || seq !== openSeq) return;
    $("toast").hidden = true;
    const msg = String(e?.message ?? e);
    if (PEEK || !S.kind) showInfo(name, path, info, msg);
    else toast(`파일을 열 수 없습니다. (${msg})`);
  }
}

// ───────── 압축 파일 ─────────
let arcNext = null, arcFrom = null;
let webHandle = null;   // 크롬북: 지금 연 파일의 자리(덮어쓰지 않으려고)
let webFile = null;   // 크롬북: 지금 연 파일 객체(내려받기용)
/** 크롬북: 파일 핸들로 열고 최근 항목에 기억한다. */
const isMedia = (name) => MEDIA_EXT.includes(extOf(name));
async function openHandle(h) {
  try { return await openFileObject(await fileFromHandle(h, isMedia), h); }
  catch (e) { toast(`파일을 열 수 없습니다. (${e?.message ?? e})`); }
}   // 다음에 열 파일이 든 압축 파일 / 지금 파일이 든 압축 파일
/** 압축 파일: 임시 폴더에 자동으로 풀고 안의 파일 목록을 보여 준다. 파일이 하나뿐이면 곧바로 그 파일을 연다. */
async function openArchive(path, name, seq) {
  toast("압축을 푸는 중…", 0);
  const l = await T.core.invoke("archive_open", { path });
  fresh(seq);
  $("toast").hidden = true;
  const files = Array.isArray(l?.files) ? l.files : [];
  if (!files.length) throw new Error(l?.skipped ? "암호가 걸렸거나 손상되어 풀 수 있는 파일이 없습니다." : "빈 압축 파일입니다.");
  const act = {
    open: (f) => { arcNext = path; openPath(f.path); },
    dl: (f) => downloadFile(f.path),
    unpack: () => unpackArchive(path),
    unpackLabel: "폴더에 압축 풀기", unpackTip: "이 압축 파일이 있는 폴더에 같은 이름의 폴더를 만들어 풉니다",
  };
  if (files.length === 1) return void setTimeout(() => act.open(files[0]), 0);
  showArchive(name, path, files, l.skipped, act);
}
/** 크롬북: zip을 읽어 목록을 보여 준다(안의 파일은 누를 때 풀어 연다). */
async function openArchiveWeb(file, bytes, seq) {
  const { files, skipped } = readZip(bytes);
  fresh(seq);
  if (!files.length) throw new Error(skipped ? "암호가 걸렸거나 지원하지 않는 방식이라 풀 수 있는 파일이 없습니다." : "빈 압축 파일입니다.");
  const take = async (f) => new File([await f.get()], f.name.split("/").pop(), { lastModified: file.lastModified });
  const act = {
    open: async (f) => { try { const inner = await take(f); arcNext = file; openFileObject(inner); } catch (e) { toast(`풀 수 없습니다. (${e?.message ?? e})`); } },
    dl: async (f) => { try { const n = await saveBlob(new Blob([await f.get()]), f.name.split("/").pop()); if (n) toast(`‘${n}’에 내려받았습니다.${SAVED_IN}`, SAVED_IN ? 5000 : 3200); } catch (e) { toast(`내려받을 수 없습니다. (${e?.message ?? e})`, 5000); } },
    unpack: window.showDirectoryPicker ? () => unpackWeb(file, files) : null,
    unpackLabel: "폴더에 모두 풀기", unpackTip: "고른 폴더 안에 같은 이름의 폴더를 만들어 모두 풉니다",
  };
  if (files.length === 1) return void setTimeout(() => act.open(files[0]), 0);
  showArchive(file.name, null, files, skipped, act);
}
/** 크롬북: 고른 폴더에 압축 파일 이름의 폴더를 만들어 모두 푼다. */
async function unpackWeb(file, files) {
  let root;
  try { root = await window.showDirectoryPicker({ mode: "readwrite" }); } catch { return; }
  toast("압축을 푸는 중…", 0);
  try {
    const stem = file.name.replace(/\.[^.]+$/, "") || "압축 풀기";
    let base = stem, n = 2;
    for (;;) { try { await root.getDirectoryHandle(base); base = `${stem} (${n++})`; } catch { break; } }
    const top = await root.getDirectoryHandle(base, { create: true });
    for (const [i, f] of files.entries()) {
      const parts = f.name.split("/");
      let d = top;
      for (const part of parts.slice(0, -1)) d = await d.getDirectoryHandle(part, { create: true });
      const w = await (await d.getFileHandle(parts.at(-1), { create: true })).createWritable();
      await w.write(await f.get()); await w.close();
      if (i % 20 === 0) toast(`압축을 푸는 중… ${i + 1}/${files.length}`, 0);
    }
    toast(`‘${base}’ 폴더에 풀었습니다. (${files.length}개)`, 4000);
  } catch (e) { toast(`압축을 풀 수 없습니다. (${e?.message ?? e})`, 5000); }
}
/** 압축 파일 목록 화면. act: open(f)·dl(f)·unpack()(없으면 단추 숨김) */
function showArchive(name, path, files, skipped, act) {
  const e = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const total = files.reduce((a, f) => a + (f.size || 0), 0);
  const rows = files.slice(0, 5000).map((f, i) => {
    const k = kindName(extOf(f.name)) || "파일", cut = f.name.lastIndexOf("/");
    const dir = cut > 0 ? `<span class="dir">${e(f.name.slice(0, cut + 1))}</span>` : "";
    return `<tr data-i="${i}" tabindex="0"><td>${dir}${e(f.name.slice(cut + 1))}</td><td class="kind">${e(k)}</td><td class="num">${fmtSize(f.size)}</td><td class="dl"><button data-dl="${i}" title="이 파일 내려받기">${DL_ICON}</button></td></tr>`;
  }).join("");
  resetDoc("html", name, path);
  S.arcList = files;
  frame.srcdoc = `<!doctype html><html lang="ko"><meta charset="utf-8"><style>${FRAME_CSS}
    .arc{display:flex;align-items:center;gap:12px;margin:0 0 14px} .arc b{font-size:17px} .arc .sub{color:#6e6e73;font-size:13px;flex:1}
    .arc button{font:inherit;font-size:13px;height:32px;padding:0 16px;border-radius:16px;border:0;background:#0a84ff;color:#fff;cursor:pointer}
    tr[data-i]{cursor:pointer} tr[data-i]:hover td,tr[data-i]:focus td{background:#e8f1ff!important} tr[data-i]:focus{outline:none}
    .dir{color:#8e8e93} td.kind{color:#6e6e73;white-space:nowrap;font-size:12px}
    .sheet.arcs{max-width:1000px;padding:28px 32px} table.list{table-layout:auto} td.dl{width:40px;padding:2px 6px} td.dl button{width:28px;height:28px;border:0;border-radius:8px;background:transparent;color:#0a84ff;cursor:pointer;display:grid;place-items:center}
    td.dl button:hover{background:#dbe9ff} td.dl svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}</style><body><div class="sheet arcs">
    <div class="arc"><b>${e(name)}</b><span class="sub">파일 ${files.length}개 · ${fmtSize(total)}${skipped ? ` · 풀지 못한 항목 ${skipped}개(암호·손상)` : ""} · 눌러서 열기</span>
    ${act.unpack ? `<button data-act="unpack" title="${e(act.unpackTip)}">${e(act.unpackLabel)}</button>` : ""}</div>
    <table class="grid list"><thead><tr><th>이름</th><th>종류</th><th>크기</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></body></html>`;
  frame.onload = () => {
    const d = frame.contentDocument;
    frameWheel();
    frame.contentWindow.addEventListener("keydown", (ev) => {
      const tr = ev.target.closest?.("tr[data-i]");
      if (tr && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); return pick(tr); }
      if (tr && (ev.key === "ArrowDown" || ev.key === "ArrowUp")) { ev.preventDefault(); (ev.key === "ArrowDown" ? tr.nextElementSibling : tr.previousElementSibling)?.focus(); return; }
      onKey(ev);
    });
    d.addEventListener("contextmenu", (ev) => ev.preventDefault());
    d.addEventListener("click", (ev) => {
      if (ev.target.closest?.("[data-act=unpack]")) return act.unpack?.();
      const dl = ev.target.closest?.("[data-dl]");
      if (dl) { const f = files[+dl.dataset.dl]; return f && act.dl(f); }
      const tr = ev.target.closest?.("tr[data-i]");
      if (tr) pick(tr);
    });
  };
  const pick = (tr) => { const f = files[+tr.dataset.i]; if (f) act.open(f); };
  S.arcAct = act;
}
/** 압축 파일 옆에 폴더를 만들어 풀고 그 폴더를 탐색기로 연다. */
async function unpackArchive(path) {
  toast("압축을 푸는 중…", 0);
  try {
    const dir = await T.core.invoke("archive_unpack", { path });
    toast(`압축을 풀었습니다: ${dir}`, 4000);
    T.opener?.openPath(dir).catch(() => {});
  } catch (e) { toast(`압축을 풀 수 없습니다. (${e?.message ?? e})`, 5000); }
}
/** 압축 파일 등 '열 것': 경로(Windows) 또는 파일 객체(크롬북) */
const srcName = (src) => (typeof src === "string" ? baseName(src) : src?.name ?? "");
const openSrc = (src) => (typeof src === "string" ? openPath(src) : openFileObject(src));
$("backArc").onclick = () => { if (arcFrom) openSrc(arcFrom); };
// 마우스 뒤로 단추로도 목록으로
addEventListener("mouseup", (e) => { if (e.button === 3 && arcFrom && !$("backArc").hidden) { e.preventDefault(); openSrc(arcFrom); } });

// ───────── 내려받기 ─────────
const DL_ICON = '<svg viewBox="0 0 20 20"><path d="M10 3v10M5.5 8.8L10 13.3l4.5-4.5"/><path d="M3.5 13.5v1.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1.5"/></svg>';
/** 파일 사본을 고른 곳(기본: 바탕 화면\미리보기)에 저장한다. */
async function downloadFile(from, name = from ? baseName(from) : "") {
  $("downMenu").hidden = true;
  if (!from || !T) return;
  try {
    const own = await T.core.invoke("save_dir").catch(() => "");
    const ext = extOf(name);
    const to = await T.dialog.save({ defaultPath: (own ? own.replace(/[\\/]?$/, "\\") : "") + name, filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : [] });
    if (!to) return;
    toast("내려받는 중…", 0);
    await T.core.invoke("copy_file", { from, to });
    toast(`‘${baseName(to)}’에 내려받았습니다.`, 3200);
  } catch (e) { toast(`내려받을 수 없습니다. (${e?.message ?? e})`, 5000); }
}
/** 내려받기 항목: 지금 보는 것에 맞는 것만. */
function downItems() {
  const m = $("downMenu");
  const items = [];
  const stem = (S.name ?? "파일").replace(/\.[^.]+$/, "");
  if (WEB && webFile && S.kind) items.push([arcFrom ? "이 파일 내려받기" : "원본 파일 내려받기", arcFrom ? `압축 파일(${srcName(arcFrom)}) 안에서 꺼내 저장` : "같은 파일의 사본을 다른 곳에 저장", async () => {
    m.hidden = true;
    try { const n = await saveBlob(webFile, webFile.name); if (n) toast(`‘${n}’에 내려받았습니다.${SAVED_IN}`, SAVED_IN ? 5000 : 3200); } catch (e) { toast(`내려받을 수 없습니다. (${e?.message ?? e})`, 5000); }
  }]);
  if (S.path && !/miribogi-screen\.bmp$/i.test(S.path)) items.push([arcFrom ? "이 파일 내려받기" : "원본 파일 내려받기", arcFrom ? `압축 파일(${baseName(arcFrom)}) 안에서 꺼내 저장` : "같은 파일의 사본을 다른 곳에 저장", () => downloadFile(S.path, S.name)]);
  if (S.kind === "media" && S.convFile) items.push(["재생용 MP4로 내려받기", "어디서나 재생되는 H.264 형식으로 바꾼 파일", () => downloadFile(S.convFile, `${stem} (H.264).mp4`)]);
  if (S.pages.length && !PEEK) items.push([S.dirty ? "필기 포함 PDF로 내려받기" : "PDF로 내려받기", "펜·형광펜·서명을 넣은 PDF로 저장", () => { m.hidden = true; save(); }]);
  if (S.arcList?.length && S.arcAct?.unpack) items.push(["모두 내려받기(폴더에 압축 풀기)", WEB ? "고른 폴더에 같은 이름의 폴더를 만들어 풀기" : "압축 파일 옆에 같은 이름의 폴더를 만들어 풀기", () => { m.hidden = true; S.arcAct.unpack(); }]);
  if (S.kind === "media" && !$("media").classList.contains("audio") && video.videoWidth && !PEEK) items.push(["지금 장면을 그림으로 저장", `${fmtTime(video.currentTime)} 장면 · PNG`, saveFrame]);
  return items;
}
/** 메뉴를 띄운다. at: 단추(가운데 아래) 또는 {x, y}(그 자리). 항목 null은 구분선. */
function openMenu(items, at, none = "내려받을 수 있는 것이 없습니다.") {
  const m = $("downMenu");
  m.replaceChildren(...(items.some(Boolean) ? items.map((it) => {
    if (!it) return el("hr");
    const [t, sub, f] = it;
    const b = el("button", { role: "menuitem" }); b.append(t); if (sub) b.append(el("small", {}, sub)); b.onclick = () => { m.hidden = true; f(); }; return b;
  }) : [el("div", { className: "empty" }, none)]));
  m.hidden = false;
  let x, y;
  if (at instanceof Element) { const r = at.getBoundingClientRect(); y = r.bottom + 8; x = r.left + r.width / 2 - m.offsetWidth / 2; }
  else { x = at.x; y = at.y; if (y + m.offsetHeight > innerHeight - 8) y = Math.max(8, y - m.offsetHeight); }
  m.style.top = Math.max(8, Math.min(innerHeight - m.offsetHeight - 8, y)) + "px";
  m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, x)) + "px";
  m.querySelector("button")?.focus();
}
function showDown() {
  closePopups("down");
  openMenu(downItems(), $("btnDown"));
}
/** 동영상·소리 메뉴(재생 화면에서 오른쪽 클릭): 재생 조작 + 내려받기. */
function showMediaMenu(x, y) {
  closePopups("down");
  const audio = $("media").classList.contains("audio");
  const k = (a) => (S.akeys[a] ? comboName(S.akeys[a]) : "");
  const items = [
    [video.paused ? "재생" : "일시 정지", k("play"), MEDIA_RUN.play],
    [video.loop ? "반복 재생 끄기" : "반복 재생", k("loop"), MEDIA_RUN.loop],
    [`재생 속도: ${P.rate === 1 ? "기본(1×)" : rateName(P.rate)}`, "누르면 속도 고르기", () => showRates()],
    [video.muted ? "소리 켜기" : "소리 끄기", k("mute"), MEDIA_RUN.mute],
  ];
  if (!audio) {
    items.push(null);
    if (!PEEK) items.push([isFull ? "전체 화면 끝내기" : "전체 화면", k("vfull"), MEDIA_RUN.vfull]);
    items.push([document.pictureInPictureElement ? "작은 창(PIP) 끝내기" : "작은 창(PIP)으로 보기", k("pip"), MEDIA_RUN.pip]);
  }
  if (PEEK) items.push(null, ["메인 창에서 이어 보기", "Enter", () => editInMain()]);
  const dl = downItems();
  if (dl.length) items.push(null, ...dl);
  openMenu(items, { x, y });
}
/** 지금 보이는 장면을 PNG로 저장한다. 화면에서 바로 뜨고, 안 되면(다른 출처의 영상) 앱에 든 FFmpeg로 뽑는다. */
async function saveFrame() {
  const t = video.currentTime, path = S.path;
  const name = `${(S.name ?? "동영상").replace(/\.[^.]+$/, "")} ${fmtTime(t).replace(/:/g, "-")}.png`;
  let blob = null;
  try {
    const c = document.createElement("canvas");
    c.width = video.videoWidth; c.height = video.videoHeight;
    c.getContext("2d").drawImage(video, 0, 0);
    blob = await new Promise((r) => c.toBlob(r, "image/png"));
  } catch { blob = null; }   // 다른 출처의 영상이라 그림을 꺼낼 수 없다
  try {
    if (!T) {
      if (!blob) return toast("이 장면은 저장할 수 없습니다.", 3000);
      const n = await saveBlob(blob, name);
      if (n) toast(`‘${n}’에 저장했습니다.`, 3200);
      return;
    }
    const own = await T.core.invoke("save_dir").catch(() => "");
    const to = await T.dialog.save({ defaultPath: (own ? own.replace(/[\\/]?$/, "\\") : "") + name, filters: [{ name: "PNG", extensions: ["png"] }] });
    if (!to) return;
    if (blob) await T.core.invoke("write_file", new Uint8Array(await blob.arrayBuffer()), { headers: { "x-path": encodeURIComponent(to) } });
    else if (path) { toast("장면을 뽑는 중…", 0); await T.core.invoke("media_frame", { path, t, to }); }
    else throw new Error("원본 파일 없음");
    toast(`‘${baseName(to)}’에 저장했습니다.`, 3200);
  } catch (e) { toast(`장면을 저장할 수 없습니다. (${e?.message ?? e})`, 5000); }
}
addEventListener("pointerdown", (e) => { if (!$("downMenu").hidden && !e.target.closest("#downMenu, #btnDown")) $("downMenu").hidden = true; }, true);
// 문서 칸(iframe) 안을 누르면 이 창은 초점을 잃는다: 그때도 닫는다.
addEventListener("blur", () => { $("downMenu").hidden = true; });
$("downMenu").addEventListener("keydown", (e) => {
  const bs = [...$("downMenu").querySelectorAll("button")], i = bs.indexOf(document.activeElement);
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); $("downMenu").hidden = true; $("btnDown").focus(); }
  else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); bs[(i + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length]?.focus(); }
});

async function openFileObject(file, handle = null) {
  if (!file || !(await confirmDiscard())) { arcNext = null; return; }
  const seq = ++openSeq;
  const ext = extOf(file.name);
  const info = { size: file.size, modified: file.lastModified };
  arcFrom = arcNext; arcNext = null;
  $("backArc").hidden = !arcFrom;
  if (arcFrom) $("backArc").querySelector("span").textContent = srcName(arcFrom);
  webFile = file; webHandle = handle;
  if (handle) rememberHandle(handle).then(showRecent);
  try {
    if (ARC_EXT.includes(ext)) {
      if (!["zip", "jar", "apk", "vsix", "nupkg", "xpi", "whl"].includes(ext)) return showInfo(file.name, null, info, `${DEVICE} 버전은 zip 압축만 풀 수 있습니다. 7z·rar 등은 ${DROID ? "내 파일" : "크롬북 파일"} 앱에서 풀어 주세요.`);
      return await openArchiveWeb(file, new Uint8Array(await file.arrayBuffer()), seq);
    }
    if (MEDIA_EXT.includes(ext)) return openMedia(file.url ?? URL.createObjectURL(file), file.name, null, AUDIO_EXT.includes(ext), info, true);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (HTML_EXT.includes(ext)) await openHtml(bytes, ext, file.name, null, seq);
    else if (ext === "pdf" || IMAGE_EXT.includes(ext)) await openBytes(bytes, file.name, null, seq, ext);
    else {
      const kind = bytes.length ? sniff(bytes.subarray(0, 65536)) : "text";
      if (kind === "pdf" || kind === "image") await openBytes(bytes, file.name, null, seq);
      else if (kind === "text") await openHtml(bytes, "txt", file.name, null, seq);
      else if (kind === "zip") await openArchiveWeb(file, bytes, seq);
      else showInfo(file.name, null, info);
    }
  } catch (e) {
    if (e instanceof Stale || seq !== openSeq) return;
    if (!S.kind) showInfo(file.name, null, info, String(e?.message ?? e));
    else toast(`파일을 열 수 없습니다. (${e?.message ?? e})`);
  }
}

/** 열려 있던 문서를 치우고 새 문서의 공통 상태를 잡는다. */
function resetDoc(kind, name, path) {
  closeEditor(false); closeRegion();
  if (drag) { clearTimeout(drag.hold); cancelAnimationFrame(drag.raf); drag = null; }   // 그리던 획은 버린다(새 문서에 끼어들지 않게)
  keepPos(true); S.sel = null; S.docEdit = null; frame.inert = false; document.body.classList.remove("docedit");   // 도구를 바꾸기 전에: 고치던 문서를 되여는 일이 없게
  if (S.tool !== "hand") setTool("hand");   // 새 파일은 선택 도구로 시작
  if ($("dlg").open) $("dlg").dispatchEvent(new Event("cancel"));
  for (const d of S.docs) d.destroy();
  pageIO?.disconnect(); thumbIO?.disconnect();
  pagesEl.replaceChildren(); side.replaceChildren();
  frame.removeAttribute("srcdoc");
  if (resume) endResume(resume);
  video.onerror = null; video.pause(); video.removeAttribute("src"); video.load(); stopConv();
  S.findToken++; S.docToken++;
  if (ocrRun) { ocrRun = null; if (/^텍스트 인식/.test($("toast").textContent)) $("toast").hidden = true; }
  if (screenSide !== null) { document.body.classList.toggle("noside", screenSide); screenSide = null; }
  Object.assign(S, { kind, doc: null, bytes: null, name, path, pages: [], undo: [], redo: [], hits: [], hitIdx: -1, current: 0, zoom: 1, docs: [], ext: "", saved: null, savedFile: null, ocrAuto: false, converted: false, convFile: null, arcList: null, arcAct: null });
  document.body.dataset.kind = kind ?? "";
  document.body.classList.toggle("empty", !kind);
  $("info").hidden = true; document.body.classList.remove("info");
  $("docName").textContent = name; $("pageInfo").textContent = "";
  $("findCount").textContent = "";
  $("btnZoom").textContent = "100%";
  setDirty(false); updateButtons(); showOpts();
}

/** 화면을 찍은 그림이 열렸을 때: 창을 키우고 바로 서클 투 서치를 시작한다. */
let screenSide = null;   // 화면 검색 전의 축소판 숨김 상태(다음 문서를 열 때 되돌린다)
async function startScreenSearch(seq) {
  S.name = "화면 검색"; S.path = null; $("docName").textContent = S.name; setDirty(false);
  screenSide = document.body.classList.contains("noside");
  document.body.classList.add("noside");
  try { await T.window.getCurrentWindow().maximize(); } catch {}
  await new Promise((r) => setTimeout(r, 120));
  const p = S.pages[0];
  if (seq !== openSeq || !p) return;
  setZoom(Math.min(fitZoom(), (viewer.clientHeight - 84 - 28) / (p.h * BASE)));
  await setTool("region");
  toast("검색할 부분을 동그라미로 표시하세요.", 5000);
}

const RUNNABLE = /^(exe|com|scr|msi|msix|appx|bat|cmd|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|hta|lnk|url|reg|cpl|jar|pif|application)$/;
function fmtSize(n) {
  if (n == null) return "";
  const u = ["바이트", "KB", "MB", "GB", "TB"];
  let i = 0, v = n;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return i ? `${v.toFixed(v < 10 ? 1 : 0)} ${u[i]}` : `${n.toLocaleString("ko-KR")}바이트`;
}
const fmtDate = (ms) => (ms ? new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeStyle: "short" }).format(new Date(ms)) : "");

/** 내용을 보여 줄 수 없는 파일·폴더: 정보 카드 */
function showInfo(name, path, info, msg = "") {
  resetDoc(null, name, null);
  $("toast").hidden = true;
  document.body.classList.add("info");
  const ext = extOf(name), dir = !!info?.dir;
  $("infoIcon").className = "ficon " + (dir ? "folder" : fileTone(ext));
  $("infoBadge").textContent = dir ? "" : (ext || "").toUpperCase().slice(0, 5);
  $("infoName").textContent = name;
  $("infoKind").textContent = [kindName(ext, dir), dir ? `항목 ${((info.files ?? 0) + (info.dirs ?? 0)).toLocaleString("ko-KR")}개` : fmtSize(info?.size)].filter(Boolean).join(" · ");
  const rows = [];
  if (dir) rows.push(["폴더", `${(info.dirs ?? 0).toLocaleString("ko-KR")}개`], ["파일", `${(info.files ?? 0).toLocaleString("ko-KR")}개`]);
  else if (info?.size != null && info.size >= 1024) rows.push(["크기", `${fmtSize(info.size)} (${info.size.toLocaleString("ko-KR")}바이트)`]);
  if (info?.modified) rows.push(["수정한 날짜", fmtDate(info.modified)]);
  if (info?.created) rows.push(["만든 날짜", fmtDate(info.created)]);
  if (path) rows.push(["위치", path.replace(/[\\/][^\\/]*$/, "") || path]);
  $("infoRows").replaceChildren(...rows.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v, title: v })]));
  $("infoMsg").textContent = msg;
  $("infoMsg").hidden = !msg;
  const canOpen = T?.opener && path && !dir && !RUNNABLE.test(ext);
  $("infoOpen").hidden = !canOpen;
  $("infoOpen").onclick = () => T.opener.openPath(path).catch((e) => toast(`열 수 없습니다. (${e})`));
  $("infoReveal").hidden = !(T?.opener && path);
  $("infoReveal").onclick = () => T.opener.revealItemInDir(path).catch((e) => toast(`열 수 없습니다. (${e})`));
  if (path && !dir) S.path = path;   // 미리보기에서 Enter로 메인 창에 넘길 수 있게
  $("info").hidden = false;
}

/** 확장자별 아이콘 색 */
function fileTone(ext) {
  const k = kindName(ext);
  if (/한글|Word/.test(k)) return "blue";
  if (/스프레드|한셀|CSV/.test(k)) return "green";
  if (/프레젠|한쇼/.test(k)) return "orange";
  if (/PDF/.test(k)) return "red";
  if (/이미지/.test(k)) return "teal";
  if (/동영상|오디오/.test(k)) return "purple";
  if (/압축|전자책|디스크/.test(k)) return "yellow";
  if (/코드|JSON|웹|Markdown/.test(k)) return "indigo";
  return "gray";
}

function askPassword(wrong) {
  const input = el("input", { type: "password", autocomplete: "off" });
  return dialog({
    title: "암호로 보호된 PDF",
    body: [el("span", { textContent: wrong ? "암호가 올바르지 않습니다. 다시 입력하세요." : "문서를 열려면 암호를 입력하세요." }), input],
    buttons: [{ label: "열기", accent: true, value: () => input.value }, { label: "취소", value: null }],
  });
}

/** 브라우저가 그대로 못 여는 그림(SVG 등)은 img 요소로 풀어 그린다. */
async function decodeImage(bytes, ext) {
  try { return await createImageBitmap(new Blob([bytes])); } catch {}
  const head = new TextDecoder().decode(bytes.subarray(0, 512));
  const type = ext === "svg" || /<svg[\s>]/i.test(head) ? "image/svg+xml" : ext === "ico" || ext === "cur" ? "image/x-icon" : ext === "avif" ? "image/avif" : "";
  const url = URL.createObjectURL(new Blob([bytes], type ? { type } : {}));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let w = img.naturalWidth || 800, h = img.naturalHeight || 600;
    if (type === "image/svg+xml" && Math.max(w, h) < 1200) { const k = 1200 / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }   // 선 그림은 크게 그려 둔다
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    c.getContext("2d").drawImage(img, 0, 0, w, h);
    return await createImageBitmap(c);
  } catch { throw new Error("지원하지 않는 이미지 형식입니다."); }
  finally { URL.revokeObjectURL(url); }
}

/** 파일 내용을 쪽 목록으로 읽는다(PDF는 쪽마다, 그림은 한 쪽). */
async function loadPages(bytes, ext) {
  const isPdf = new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-");
  let doc = null, pages = [], word = "";   // word: 입력한 암호(저장할 때 다시 쓴다)
  if (isPdf) {
    const task = pdfjs.getDocument({
      data: bytes.slice(), cMapUrl: VENDOR + "cmaps/", cMapPacked: true,
      standardFontDataUrl: VENDOR + "standard_fonts/", isEvalSupported: false,
    });
    let cancelled = false;
    task.onPassword = (update, reason) => {
      $("toast").hidden = true;
      // 미리보기 창은 초점이 없어 암호를 받을 수 없다. 뷰어에서 열도록 안내한다.
      if (PEEK) { cancelled = true; task.destroy(); return; }
      askPassword(reason === pdfjs.PasswordResponses.INCORRECT_PASSWORD).then((pw) => {
        if (pw == null) { cancelled = true; task.destroy(); } else { word = pw; update(pw); }
      });
    };
    try { doc = await task.promise; }
    catch { throw new Error(cancelled ? (PEEK ? "암호로 보호된 PDF입니다. 편집(Enter)을 눌러 암호를 입력하세요." : "암호를 입력하지 않아 열 수 없습니다.") : "PDF를 열 수 없습니다."); }
    doc.word = word;
    // 첫 쪽만 읽고 바로 보여 준다. 나머지 쪽은 첫 쪽 크기로 자리를 잡아 두고 필요할 때 읽는다(ensurePage).
    const first = await doc.getPage(1), vp = first.getViewport({ scale: 1 });
    for (let i = 0; i < doc.numPages; i++) pages.push({ d: doc, no: i, pdfPage: i ? null : first, vp: i ? null : vp, w: vp.width, h: vp.height });
  } else {
    const bitmap = await decodeImage(bytes, ext);
    pages.push({ bitmap, w: bitmap.width / BASE, h: bitmap.height / BASE });
  }
  return { doc, pages, isPdf };
}
/** 쪽의 화면 상태(표시·찾은 곳·글자 층 등)를 붙인다. */
const newPage = (p, i) => ({ rot: 0, text: null, ocr: false, ...p, i, annots: [], hits: [], live: null, rect: null, editing: null, tl: null, k: 0, task: null, visible: false });

async function openBytes(bytes, name, path = null, seq = ++openSeq, ext = extOf(name)) {
  const { doc, pages, isPdf } = await loadPages(bytes, ext);
  if (seq !== openSeq) { doc?.destroy(); throw new Stale(); }

  resetDoc(isPdf ? "pdf" : "image", name, path);
  Object.assign(S, { doc, bytes, docs: doc ? [doc] : [] });
  S.pages = pages.map(newPage);
  S.ext = ext;
  buildDom();
  S.zoom = S.autoZoom = firstZoom();
  applyLayout();
  viewer.scrollTo(0, 0);
  restorePos();
  updateCurrent(); placeIndicator();
  if (doc) loadOutline(doc);
  if (!$("find").hidden) runFind();
  // 사진은 열자마자 조용히 글자를 인식해 둔다(바로 글자를 고르고 찾을 수 있게).
  if (!isPdf && !PEEK && T) { S.ocrAuto = true; setTimeout(() => S.doc === null && S.pages[0]?.bitmap && ocrAll(true), 300); }
  // 쪽 크기가 서로 다른 문서를 위해 나머지 쪽 정보를 뒤에서 차례로 읽어 둔다.
  if (doc) readAhead(doc);
}
async function readAhead(doc) { for (const p of [...S.pages]) { if (!S.docs.includes(doc)) return; try { await ensurePage(p); } catch { return; } } }

/** 사용자가 돌린 만큼(p.rot)을 더한 PDF 쪽 보기 */
const viewOf = (p, k) => p.pdfPage.getViewport({ scale: k, rotation: (p.pdfPage.rotate + p.rot) % 360 });
/** 쪽 정보를 아직 안 읽었으면 읽는다. 실제 크기가 자리 잡아 둔 크기와 다르면 고친다. */
function ensurePage(p) {
  if (p.pdfPage || p.bitmap) return p;
  return (p.loading ??= p.d.getPage(p.no + 1).then((pg) => {
    p.pdfPage = pg;
    const vp = (p.vp = viewOf(p, 1));
    if (S.pages.includes(p) && (Math.abs(vp.width - p.w) > 0.5 || Math.abs(vp.height - p.h) > 0.5)) {
      const cur = S.pages[S.current], was = cur?.el.offsetTop;
      p.w = vp.width; p.h = vp.height; p.k = 0; p.gen = (p.gen ?? 0) + 1;
      p.el.style.width = p.w * scale() + "px"; p.el.style.height = p.h * scale() + "px";
      if (cur && p.i < cur.i) viewer.scrollTop += cur.el.offsetTop - was;
      p.thumb.firstChild.style.height = Math.round((132 * p.h) / p.w) + "px";
      if (p.visible) queueMicrotask(() => { renderPage(p); drawOverlay(p); });
    }
    return p;
  }));
}

async function openHtml(bytes, ext, name, path, seq = ++openSeq, noteOverride = null, noteMs = 5000) {
  const { html, note: baseNote, raw, wide: isWide } = await toHtml(bytes, ext);
  fresh(seq);
  const note = noteOverride ?? (WEB ? baseNote?.replace(/^(Word|Excel|PowerPoint)[가이] 없어 /, "") : baseNote);   // 크롬북·태블릿에는 Office가 있을 수 없으니 그 말은 뺀다
  resetDoc("html", name, path);
  S.ext = extOf(name) in NOT_EDITABLE || EDITABLE.includes(extOf(name)) ? extOf(name) : ext;
  const wide = isWide ? " wide" : "";
  const body = raw ? sanitize(html) : `<div class="sheet${wide}">${sanitize(html)}</div>`;
  frame.srcdoc = `<!doctype html><html lang="ko"><meta charset="utf-8"><style>${FRAME_CSS}</style><body>${body}</body></html>`;
  frame.onload = () => {
    frameWheel();
    restorePos();
    frame.contentWindow.addEventListener("scroll", () => keepPos());
    frame.contentWindow.addEventListener("keydown", onKey);
    frame.contentDocument.addEventListener("click", (e) => e.target.closest?.("a") && e.preventDefault());
    frame.contentDocument.addEventListener("contextmenu", (e) => { e.preventDefault(); frameMenu(e); });
    frame.contentDocument.addEventListener("paste", (e) => !PEEK && memo.pasteFromDoc(e));
  };
  if (note && !PEEK) toast(note, noteMs); else $("toast").hidden = true;
}

/** HTML로 보여 주는 문서(한글·텍스트·간이 보기 오피스 등)를 쪽 그림으로 바꿔 펜·형광펜·서명을 쓸 수 있게 한다. */
async function htmlToPages() {
  const d = frame.contentDocument, de = d?.documentElement;
  if (!d?.body?.childElementCount) throw new Error("문서가 아직 준비되지 않았습니다.");
  // 확대해 둔 상태로 재면 쪽 크기가 확대율만큼 달라진다: 100%로 재고, 실패하면 되돌린다.
  const z0 = S.zoom || 1;
  if (z0 !== 1) de.style.zoom = 1;
  try { return await htmlToPagesAt(d, de); }
  catch (e) { if (S.kind === "html" && z0 !== 1) de.style.zoom = z0; throw e; }
}
async function htmlToPagesAt(d, de) {
  const sx = d.defaultView.scrollX, sy = d.defaultView.scrollY;
  const rectOf = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + sx, y: r.top + sy, w: r.width, h: r.height }; };
  // 글자 위치는 문서에서 바로 읽어 둔다(그림으로 바꾼 뒤에도 글자를 고르고 찾을 수 있게, 인식 없이).
  const words = [];
  const walk = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
  const range = d.createRange();
  for (let n = walk.nextNode(); n && words.length < 60000; n = walk.nextNode()) {
    for (const m of n.data.matchAll(/\S+/g)) {
      range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
      const q = range.getBoundingClientRect();
      if (q.width && q.height) words.push({ t: m[0], x: q.left + sx, y: q.top + sy, w: q.width, h: q.height });
    }
  }
  let regs = [];
  const CUT_SEL = "p, h1, h2, h3, h4, h5, h6, li, tr, figure, img, blockquote, hr, section, .slide, .chapter, pre, table, dt, dd";
  // 긴 상자를 쪽 높이 ph로 나누되, 문단·표 줄 사이(어떤 글자도 걸치지 않는 곳)에서 자른다.
  const split = (r, ph, cuts, top0) => {
    const out = [];
    for (let y = r.y; y < r.y + r.h - 1 && out.length < 200; ) {
      let end = Math.min(y + ph, r.y + r.h);
      if (end < r.y + r.h) {
        // 줄 한가운데를 자르지 않도록, 어떤 글자도 걸치지 않는 경계 중 가장 아래를 고른다.
        const free = (c) => !words.some((q) => q.y < c - 1 && q.y + q.h > c + 1);
        const c = [...cuts, ...words.map((q) => q.y + q.h)].filter((v) => v > y + ph * 0.55 && v <= y + ph).sort((a, b) => b - a).find(free);
        if (c) end = Math.ceil(c) + 2;
      }
      out.push({ x: r.x, y, w: r.w, h: end - y, ph, top: out.length ? top0 : 0 });   // ph: 종이처럼 쪽 높이를 맞춘다(남는 곳은 흰색)
      y = end;
    }
    return out;
  };
  const hp = [...d.querySelectorAll(".hwp > [data-page-number]")];
  if (hp.length) {
    // 한글 쪽 상자: 종이 한 장 높이를 넘는(글이 넘친) 구역은 종이 높이로 나눈다.
    for (const n of hp) {
      const r = rectOf(n), ph = parseFloat(getComputedStyle(n).minHeight) || r.h;   // 종이 높이(px로 계산된 값)
      if (r.h <= ph * 1.02) { regs.push(r); continue; }
      const pad = parseFloat(getComputedStyle(n).paddingTop) || 0;
      const cuts = [...n.querySelectorAll(CUT_SEL)].map((m) => rectOf(m)).map((q) => q.y + q.h).sort((a, b) => a - b);
      regs.push(...split(r, Math.max(ph * 0.5, ph - pad), cuts, pad).map((q) => ({ ...q, ph })));   // 나눈 쪽도 종이 한 장 높이로
    }
  } else {
    // 간이 보기는 한 장으로 길게 이어져 있다: A4 비율로 나눈다.
    const sheet = d.querySelector("body > .sheet") ?? d.body, r = rectOf(sheet);
    const ph = Math.round(Math.min(r.w, 1100) * 1.4142);
    const cuts = [...sheet.querySelectorAll(CUT_SEL)].map((n) => rectOf(n)).map((q) => q.y + q.h).sort((a, b) => a - b);
    regs.push(...split(r, ph, cuts, 52));
  }
  regs = regs.filter((r) => r.h >= 8 && r.w >= 8).slice(0, 120);
  const W = de.clientWidth, H = de.scrollHeight;
  const xml = new XMLSerializer().serializeToString(de).replace("</head>",
    "<style>html,body{background:#fff!important}body>.sheet{box-shadow:none!important;border-radius:0!important}.hwp>[data-page-number]{box-shadow:none!important}</style></head>");
  const pages = [];
  for (const [n, r] of regs.entries()) {
    toast(`편집할 수 있게 페이지로 바꾸는 중… ${n + 1} / ${regs.length}`, 0);
    const k = Math.min(2, Math.sqrt(MAX_PIXELS / Math.max(1, r.w * r.h)));
    const cw = Math.max(1, Math.round(r.w * k)), ch = Math.max(1, Math.round(r.h * k)), top = r.top ?? 0, full = Math.max(r.h + top, r.ph ?? 0);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}" viewBox="${r.x} ${r.y} ${r.w} ${r.h}"><foreignObject x="0" y="0" width="${W}" height="${H}">${xml}</foreignObject></svg>`;
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await img.decode();
    const cv = el("canvas", { width: cw, height: Math.round(full * k) }), ctx = cv.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, Math.round(top * k), cw, ch);   // 둘째 쪽부터는 위 여백을 둔다
    const bitmap = await createImageBitmap(cv);
    const text = words.filter((q) => q.x + q.w / 2 >= r.x && q.x + q.w / 2 <= r.x + r.w && q.y + q.h / 2 >= r.y && q.y + q.h / 2 < r.y + r.h)
      .map((q) => ({ t: q.t, s: q.t.toLowerCase(), x: (q.x - r.x) / BASE, y: (q.y - r.y + top) / BASE, w: q.w / BASE, h: q.h / BASE }));
    pages.push({ bitmap, w: r.w / BASE, h: full / BASE, text });
  }
  const { name, path, ext } = S;
  resetDoc("image", name, path);
  S.ext = ext;
  S.converted = true;
  S.pages = pages.map((p, i) => newPage({ ...p, ocr: true }, i));
  S.ocrAuto = true;   // 글자는 이미 있으므로 따로 인식하지 않는다
  buildDom();
  S.zoom = S.autoZoom = firstZoom();
  applyLayout(); viewer.scrollTo(0, 0); updateCurrent(); placeIndicator();
  toast("페이지로 바꿨습니다. 펜과 형광펜을 쓸 수 있고, 저장하면 PDF로 저장됩니다.", 4500);
}

/**
 * 동영상·소리 재생. 파일 경로면 앱의 스트리밍 주소(media://)로 조금씩 읽어 큰 파일도 바로 재생하고,
 * 안 되면 예전 방식(asset://), 그다음 파일을 통째로 읽은 사본(512MB까지) 순서로 시도한다.
 * 그래도 안 되면 이 PC의 WebView2가 풀 수 없는 코덱(HEVC·WMV 등)이므로 정보 카드에서 기본 앱으로 열게 한다.
 */
function openMedia(src, name, path, audio = false, info = null, isUrl = false) {
  resetDoc("media", name, path);
  $("toast").hidden = true;
  $("media").classList.toggle("audio", audio);
  $("audioName").textContent = name.replace(/\.[^.]+$/, "");
  $("audioKind").textContent = [kindName(extOf(name)), fmtSize(info?.size)].filter(Boolean).join(" · ");
  $("pRates").hidden = true; video.loop = false; $("pLoop").classList.remove("on"); $("media").classList.remove("idle");
  syncPlayer(); wake();
  const seq = openSeq;
  armResume(path, seq);
  const tries = isUrl || !T ? [async () => src] : [
    async () => T.core.convertFileSrc(path, "media"),
    async () => T.core.convertFileSrc(path),
    async () => {
      if ((info?.size ?? 0) > 256 * MB) throw new Error("big");   // 너무 큰 파일을 통째로 읽으면 화면이 멈출 수 있다
      const bytes = await readPath(path, 256 * MB);
      return URL.createObjectURL(new Blob([bytes], { type: { mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "video/mp4", webm: "video/webm" }[extOf(name)] ?? "" }));
    },
  ];
  let n = 0, cur = "", changed = false;
  const errs = [];
  const next = async () => {
    if (n === 0 && !changed && path && !isUrl && T && !audio) {
      // HEVC인데 이 PC 화면이 못 푸는 것을 이미 안다면 헛시도(몇 초) 없이 곧장 변환으로.
      const codecs = await T.core.invoke("media_probe", { path }).then((c) => (Array.isArray(c) ? c : [])).catch(() => []);
      if (seq !== openSeq) return;
      if (codecs.some((c) => c === "hvc1" || c === "hev1") && !hevcPlays()) { errs.push("HEVC 미지원(바로 변환)"); n = tries.length; }
    }
    if (seq !== openSeq || S.kind !== "media") return;
    if (n >= tries.length) {
      if (changed || isUrl || !T) return mediaFail(name, path, info, errs, null, seq);
      // 화면(WebView2)이 못 트는 코덱이면 앱에 든 해독기로 H.264·AAC로 바꾸면서, 만들어지는 대로 앞부분부터 튼다.
      changed = true;
      return playConverted(path, audio, seq, errs, (e) => mediaFail(name, path, info, errs, e, seq), (u) => (cur = u));
    }
    try { cur = await tries[n++](); } catch (e) { errs.push(`#${n}:${e?.message ?? e}`); return next(); }
    if (seq !== openSeq) return;
    video.src = cur;
    video.play().catch(() => {});
  };
  // 소리만 나오고 화면이 없는 경우(HEVC 등 영상 코덱을 못 풀 때 오류 없이 이렇게 된다): 영상 트랙이 있으면 변환으로 넘어간다.
  video.onloadedmetadata = async () => {
    if (seq !== openSeq || audio || video.videoWidth || video.getAttribute("src") !== cur) return;
    // 크롬북: 영상을 못 풀고 소리만 나오는 경우(HEVC 등)를 알아내 안내한다.
    if (WEB && webFile && /\.(mp4|m4v|mov|3gp)$/i.test(webFile.name)) {
      if (await looksHevc(webFile).catch(() => false)) { if (seq === openSeq) { video.pause(); return mediaFail(name, null, info, ["영상 없음(HEVC)"], null, seq); } return; }
    }
    const codecs = T && path && !isUrl ? await T.core.invoke("media_probe", { path }).then((c) => (Array.isArray(c) ? c : [])).catch(() => []) : [];
    if (seq !== openSeq || video.getAttribute("src") !== cur) return;
    if (codecs.some((c) => VIDEO_CODEC.has(c)) && !changed) {
      errs.push(`#${n}:영상 없음(${codecs.join(",")})`);
      if (codecs.some((c) => c === "hvc1" || c === "hev1")) markHevcBad();
      n = tries.length; video.pause(); video.removeAttribute("src"); video.load();
      return next();
    }
    $("media").classList.add("audio");   // 영상 트랙이 없는 파일: 소리 화면으로
  };
  video.onerror = () => {
    if (seq !== openSeq || S.kind !== "media" || !video.error || video.getAttribute("src") !== cur) return;
    errs.push(`#${n}:${video.error.code}${video.error.message ? " " + video.error.message : ""}`);
    if (changed) return conv?.onError?.();   // 바꾼 파일을 트는 중의 오류는 변환 쪽에서 처리
    if (/hevc|NO_SUPPORTED_STREAMS/i.test(video.error.message ?? "")) markHevcBad();
    next();
  };
  next();
}

// ───────── 바꾸면서 틀기 ─────────
// 변환(앱에 든 FFmpeg)은 뒤에서 돌며 조각 mp4를 만들고, 화면은 MediaSource로 만들어진 앞부분부터 바로 튼다.
// 다 만들어지면 끝을 알려 전체 길이·위치 옮기기가 되고, 메모리가 모자라 앞부분을 버렸으면 완성 파일로 갈아탄다.
let conv = null;   // { name, seq, onError }
const HEVC_BAD = "hevcBad";
/** 이 PC 화면이 HEVC를 풀 수 있는가(한 번 실패했으면 30일 동안 아니라고 본다). */
function hevcPlays() {
  try { const t = +localStorage.getItem(HEVC_BAD); if (t && Date.now() - t < 30 * 864e5) return false; } catch {}
  try { return !!window.MediaSource?.isTypeSupported('video/mp4; codecs="hvc1.1.6.L93.B0"'); } catch { return false; }
}
function markHevcBad() { try { localStorage.setItem(HEVC_BAD, String(Date.now())); } catch {} }
function stopConv() {
  if (conv && conv.name) T?.core.invoke("media_cancel", { name: conv.name }).catch(() => {});
  conv = null;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 조각 mp4 머리(moov)에서 MediaSource에 알려 줄 코덱 문자열을 만든다. 아직 머리가 덜 왔으면 null. */
function fmp4Codecs(b) {
  const find = (tag, from = 0) => {
    const t = [...tag].map((c) => c.charCodeAt(0));
    for (let i = from; i + 4 <= b.length; i++) if (b[i] === t[0] && b[i + 1] === t[1] && b[i + 2] === t[2] && b[i + 3] === t[3]) return i;
    return -1;
  };
  const moov = find("moov");
  if (moov < 4) return null;
  const size = ((b[moov - 4] << 24) >>> 0) + (b[moov - 3] << 16) + (b[moov - 2] << 8) + b[moov - 1];
  if (moov - 4 + size > b.length) return null;   // 머리가 덜 왔다
  const c = [];
  const avc = find("avcC", moov);
  if (avc > 0 && avc + 8 <= b.length) c.push("avc1." + [b[avc + 5], b[avc + 6], b[avc + 7]].map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase());
  if (find("mp4a", moov) > 0) c.push("mp4a.40.2");
  return { codecs: c, video: avc > 0, end: moov - 4 + size };
}
/**
 * 변환을 시작하고 만들어지는 대로 튼다. fail(이유)는 끝내 못 바꿨을 때, setSrc(주소)는 video.src를 바꿀 때 부른다.
 */
async function playConverted(path, audio, seq, errs, fail, setSrc) {
  const live = () => seq === openSeq && S.kind === "media";
  const say = () => toast("이 PC에서 바로 재생할 수 없는 형식(예: 아이폰 HEVC)이라 재생할 수 있게 바꾸는 중…", 0);
  let job;
  try { job = await T.core.invoke("media_start", { path, audio }); } catch (e) { return fail(String(e)); }
  if (!live()) return T.core.invoke("media_cancel", { name: job?.name ?? "" }).catch(() => {});
  if (!job || typeof job.name !== "string") return fail("변환 결과 없음");
  const me = { name: job.name, seq, onError: null };
  conv = me;
  const mine = () => live() && conv === me;
  const playFile = (file, at = 0, paused = false) => {
    S.convFile = file;
    me.onError = () => fail(`변환본 재생 오류 ${video.error?.code ?? ""} ${video.error?.message ?? ""}`);
    const u = T.core.convertFileSrc(file, "media");
    setSrc(u); video.src = u;
    if (at) video.addEventListener("loadedmetadata", () => { video.currentTime = at; }, { once: true });
    if (!paused) video.play().catch(() => {});
  };
  // 이미 바꿔 둔 것: 바로
  if (job.state === "done") { me.name = ""; $("toast").hidden = true; return playFile(job.file); }
  say();
  // 조각 mp4를 MediaSource로 흘려 넣는다. 안 되면(gen이 바뀌거나 오류) 다 만들어질 때까지 기다렸다가 완성본을 튼다.
  let fails = 0, gen = job.gen, have = 0, sb = null, ms = null, head = new Uint8Array(0), dropped = false, streaming = job.stream && !!window.MediaSource, started = false;
  const giveUpStream = () => {
    if (!streaming) return;
    streaming = false;
    if (started) { video.pause(); video.removeAttribute("src"); video.load(); started = false; say(); }
  };
  me.onError = () => { errs.push("스트리밍 오류"); giveUpStream(); };
  const append = (buf) => new Promise((res, rej) => {
    const done = () => { sb.removeEventListener("updateend", done); sb.removeEventListener("error", bad); res(); };
    const bad = () => { sb.removeEventListener("updateend", done); sb.removeEventListener("error", bad); rej(new Error("append")); };
    sb.addEventListener("updateend", done); sb.addEventListener("error", bad);
    try { sb.appendBuffer(buf); } catch (e) { sb.removeEventListener("updateend", done); sb.removeEventListener("error", bad); rej(e); }
  });
  const trim = () => new Promise((res) => {
    // 메모리가 모자라다: 지금 보는 곳 10초 앞까지 버린다(그 앞으로 되감으려면 완성본이 필요해진다).
    const cut = video.currentTime - 10;
    if (cut <= 1) return res(false);
    dropped = true;
    sb.addEventListener("updateend", () => res(true), { once: true });
    try { sb.remove(0, cut); } catch { res(false); }
  });
  const feed = async (bytes) => {
    if (!sb) {
      const h = new Uint8Array(head.length + bytes.length); h.set(head); h.set(bytes, head.length); head = h;
      const info = fmp4Codecs(head);
      if (!info) return;
      const type = `${info.video ? "video" : "audio"}/mp4; codecs="${info.codecs.join(", ")}"`;
      if (!info.codecs.length || !MediaSource.isTypeSupported(type)) { errs.push(`MSE 미지원 ${type}`); return giveUpStream(); }
      ms = new MediaSource();
      const u = URL.createObjectURL(ms);
      await new Promise((r) => { ms.addEventListener("sourceopen", r, { once: true }); setSrc(u); video.src = u; });
      sb = ms.addSourceBuffer(type);
      started = true;
      bytes = head; head = null;
      $("toast").hidden = true;
      video.play().catch(() => {});
    }
    for (;;) {
      try { await append(bytes); return; }
      catch (e) {
        if (e?.name === "QuotaExceededError" && (await trim())) continue;
        // 더 버릴 앞부분도 없다: 넣던 것을 멈추고, 있는 만큼 보다가 다 만들어지면 완성본으로 갈아탄다.
        if (e?.name === "QuotaExceededError") { streaming = false; dropped = true; return; }
        errs.push(`append ${e?.name ?? e}`); return giveUpStream();
      }
    }
  };
  while (mine()) {
    let st;
    try { st = await T.core.invoke("media_job", { name: me.name }); } catch (e) { st = { state: "fail", err: String(e) }; }
    if (!mine()) return;
    if (st.state === "fail") { conv = null; if (started) { video.pause(); } return fail(st.err || "변환 실패"); }
    if (st.gen !== gen) {   // 다른 방법으로 처음부터 다시 만든다: 읽던 것을 버린다
      gen = st.gen; have = 0; head = new Uint8Array(0); sb = null;
      if (started) giveUpStream();
      streaming = st.stream && !!window.MediaSource;
    }
    if (streaming && st.size > have) {
      // 새로 생긴 부분을 4MB씩 읽어 넣는다(파일이 이름을 바꿨으면 완성본에서).
      try {
        // 앱 통로(IPC)로 바이트를 그대로 받는다(웹 fetch는 CSP·다른 출처 제한에 막힌다).
        const raw = await T.core.invoke("media_read", { path: st.file, start: have, len: Math.min(st.size - have, 4 * MB) });
        const buf = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
        if (!mine()) return;
        if (st.gen === gen) { have += buf.length; fails = 0; if (buf.length) await feed(buf); }
        if (!buf.length) await sleep(60);
      } catch (e) {
        // 계속 못 읽으면 흘려 넣기를 그만두고, 다 만들어진 뒤 완성본을 튼다.
        if (errs.length < 20) errs.push(String(e?.message ?? e));
        if (++fails >= 5) giveUpStream(); else await sleep(150);
      }
      if (!mine()) return;
      if (streaming && have < st.size) continue;
    }
    if (st.state === "done" && (!streaming || have >= st.size)) {
      me.name = "";   // 다 만들어졌으니 취소할 것 없음
      S.convFile = st.file;
      if (streaming && started && !dropped && ms?.readyState === "open") {
        const end = () => { try { ms.endOfStream(); } catch {} };
        if (sb.updating) sb.addEventListener("updateend", end, { once: true }); else end();
        me.onError = () => playFile(st.file, video.currentTime, video.paused);
        return;
      }
      $("toast").hidden = true;
      return playFile(st.file, started ? video.currentTime : 0, started && video.paused);
    }
    await sleep(started ? 250 : 40);
  }
}

const VIDEO_CODEC = new Set(["hvc1", "hev1", "avc1", "avc3", "av01", "vp09", "mp4v", "apcn", "apch", "ap4h", "dvh1", "dvhe"]);
const CODEC_NAME = { hvc1: "HEVC(H.265)", hev1: "HEVC(H.265)", avc1: "H.264", avc3: "H.264", av01: "AV1", vp09: "VP9", mp4v: "MPEG-4", mp4a: "AAC", "ac-3": "Dolby AC-3", "ec-3": "Dolby E-AC-3", Opus: "Opus", fLaC: "FLAC", alac: "ALAC", apcn: "ProRes", apch: "ProRes", ap4h: "ProRes" };
/** 끝내 재생하지 못했을 때: 코덱을 알아내 이유를 알려 준다. */
async function mediaFail(name, path, info, errs, convErr, seq) {
  const codecs = T && path ? await T.core.invoke("media_probe", { path }).then((c) => (Array.isArray(c) ? c : [])).catch(() => []) : [];
  if (seq !== openSeq) return;
  T?.core.invoke("media_log", { msg: `${name} 코덱=${codecs.join(",") || "?"} 오류=${errs.join(" | ")} 변환=${convErr ?? "-"}` }).catch(() => {});
  const named = [...new Set(codecs.map((c) => CODEC_NAME[c] ?? c))];
  const hevc = codecs.some((c) => c === "hvc1" || c === "hev1");
  let msg;
  if (hevc) msg = "HEVC(H.265)로 저장된 동영상인데 재생할 수 있게 바꾸지 못했습니다. 기본 앱(곰플레이어 등)으로 열어 보세요. 트레이 메뉴의 진단 로그에 원인이 남아 있습니다.";
  else msg = `이 PC에서는 이 형식${named.length ? `(${named.join(" · ")})` : "(코덱)"}을 재생할 수 없습니다. 기본 앱으로 열어 보세요.`;
  if (WEB && errs.some((x) => /HEVC/.test(x))) msg = "HEVC(H.265)로 저장된 동영상입니다(아이폰 촬영 영상 등). 이 기기에서는 이 화면으로 HEVC 영상을 풀 수 없습니다. " + (DROID ? "갤럭시 탭의 ‘비디오 플레이어’ 앱으로 열어 보세요." : "크롬북 ‘갤러리’ 앱으로 열어 보세요.");
  else if (WEB) msg = "이 기기에서는 이 동영상·소리 형식을 이 화면으로 재생할 수 없습니다. " + (DROID ? "갤럭시 탭의 ‘비디오 플레이어’ 앱으로 열어 보세요." : "크롬북 ‘갤러리’ 앱으로 열어 보세요.");
  showInfo(name, path, info, msg);
}

// ───────────────────────── 재생 막대 ─────────────────────────
const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const P = { rate: 1, remain: true, idle: 0, drag: false };
try { const v = +localStorage.getItem("vol"); if (localStorage.getItem("vol") !== null && v >= 0 && v <= 1) video.volume = v; } catch {}
const fmtTime = (t) => {
  if (!isFinite(t) || t < 0) t = 0;
  t = Math.floor(t);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};
const rateName = (r) => (r === 1 ? "1×" : `${r}×`);
const OSD_ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.2v13.6a.9.9 0 0 0 1.4.8l10.3-6.8a.9.9 0 0 0 0-1.6L9.4 4.4A.9.9 0 0 0 8 5.2z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6.5 5.5a1 1 0 0 1 1-1h2.2a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H7.5a1 1 0 0 1-1-1zM13.3 5.5a1 1 0 0 1 1-1h2.2a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-2.2a1 1 0 0 1-1-1z"/></svg>',
};
/** 화면 가운데에 잠깐 떴다 사라지는 알림(재생·건너뛰기·속도·소리) */
function osd(content) {
  const o = $("pOsd");
  if (OSD_ICON[content]) o.innerHTML = OSD_ICON[content]; else o.textContent = content;
  o.classList.remove("show"); void o.offsetWidth; o.classList.add("show");
}
function syncPlayer() {
  const d = video.duration, t = video.currentTime;
  $("pPlay").classList.toggle("playing", !video.paused);
  $("pPlay").title = `${video.paused ? "재생" : "일시 정지"} (${comboName(S.akeys.play)})`;
  $("pCur").textContent = fmtTime(t);
  $("pDur").textContent = isFinite(d) ? (P.remain ? "-" + fmtTime(d - t) : fmtTime(d)) : "--:--";
  if (!P.drag) $("pSeek").value = isFinite(d) && d > 0 ? Math.round((t / d) * 1000) : 0;
  $("pSeek").style.setProperty("--p", (($("pSeek").value / 10) || 0) + "%");
  $("pSeek").setAttribute("aria-valuetext", `${fmtTime(t)} / ${isFinite(d) ? fmtTime(d) : "알 수 없음"}`);
  let buf = 0;
  for (let i = 0; i < video.buffered.length; i++) if (video.buffered.start(i) <= t + 0.5) buf = Math.max(buf, video.buffered.end(i));
  $("pSeek").style.setProperty("--b", isFinite(d) && d > 0 ? (buf / d) * 100 + "%" : "0%");
}
function syncVolume() {
  const v = video.muted ? 0 : video.volume;
  $("pVol").value = v; $("pVol").style.setProperty("--v", v * 100 + "%");
  $("pMute").classList.toggle("muted", v === 0);
  $("pMute").classList.toggle("low", v > 0 && v < 0.5);
}
function setRate(r) {
  P.rate = clamp(r, RATES[0], RATES[RATES.length - 1]);
  video.playbackRate = P.rate; video.defaultPlaybackRate = P.rate;
  $("pRate").textContent = rateName(P.rate); $("pRate").classList.toggle("on", P.rate !== 1);
  if (!$("pRates").hidden) showRates();
}
function showRates() {
  const box = $("pRates");
  closePopups("rates");
  box.replaceChildren(el("small", { textContent: "재생 속도" }), ...RATES.slice().reverse().map((r) => el("button", { className: r === P.rate ? "on" : "", textContent: r === 1 ? "기본(1×)" : rateName(r), onclick: (e) => { e.stopPropagation(); setRate(r); box.hidden = true; } })));
  box.hidden = false;
}
const seekEnd = () => (isFinite(video.duration) ? video.duration : video.seekable.length ? video.seekable.end(video.seekable.length - 1) : NaN);
const seekBy = (d) => {
  const end = seekEnd();
  if (!isFinite(end)) return;
  video.currentTime = clamp(video.currentTime + d, 0, end);
  osd(d > 0 ? `+${d}초` : `−${-d}초`); wake();
};
const togglePlay = () => { if (video.paused) { video.play().catch(() => {}); osd("play"); } else { video.pause(); osd("pause"); } wake(); };
const stepRate = (d) => { const i = RATES.indexOf(P.rate); setRate(RATES[clamp((i < 0 ? 2 : i) + d, 0, RATES.length - 1)]); osd(rateName(P.rate)); };
const setVol = (v) => { video.muted = false; video.volume = clamp(Math.round(v * 100) / 100, 0, 1); osd(`소리 ${Math.round(video.volume * 100)}%`); };
async function togglePip() {
  try {
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else await video.requestPictureInPicture();
  } catch { toast("이 PC에서는 PIP(작은 창)를 쓸 수 없습니다.", 2000); }
}
const MEDIA_RUN = {
  play: togglePlay, back5: () => seekBy(-5), fwd5: () => seekBy(5), back10: () => seekBy(-10), fwd10: () => seekBy(10),
  frameBack: () => { video.pause(); video.currentTime = Math.max(0, video.currentTime - 1 / 30); },
  frameFwd: () => { video.pause(); const end = seekEnd(); video.currentTime = isFinite(end) ? Math.min(end, video.currentTime + 1 / 30) : video.currentTime + 1 / 30; },
  toStart: () => { video.currentTime = 0; wake(); }, toEnd: () => { if (isFinite(video.duration)) video.currentTime = Math.max(0, video.duration - 0.05); wake(); },
  slower: () => stepRate(-1), faster: () => stepRate(1), rate1: () => { setRate(1); osd("1×"); },
  volUp: () => setVol(video.volume + 0.05), volDown: () => setVol(video.volume - 0.05),
  mute: () => { video.muted = !video.muted; if (!video.muted && video.volume === 0) video.volume = 0.5; osd(video.muted ? "음소거" : `소리 ${Math.round(video.volume * 100)}%`); },
  loop: () => { video.loop = !video.loop; $("pLoop").classList.toggle("on", video.loop); osd(video.loop ? "반복 켬" : "반복 끔"); },
  pip: () => { if (!$("media").classList.contains("audio")) togglePip(); },
  vfull: () => { if (!PEEK) setFull(); },
};
// ───────── 이어 보기: 빠른 미리보기에서 보던 곳부터 메인 창에서 계속 ─────────
var posAt = 0;
/** 빠른 미리보기: 보는 위치를 앱에 알려 둔다(메인 창이 가져간다). */
function reportPos(force = false) {
  if (!PEEK || !T || S.kind !== "media" || !S.path || !(video.currentTime > 0)) return;
  const now = Date.now();
  if (!force && now - posAt < 250) return;
  posAt = now;
  T.core.invoke("resume_set", { path: S.path, t: video.currentTime, playing: !video.paused && !video.ended }).catch(() => {});
}
if (PEEK) for (const ev of ["timeupdate", "pause", "play", "seeked"]) video.addEventListener(ev, () => reportPos(ev !== "timeupdate"));
var resume = null;   // { seq, path, t, play, muted, until }
/** 메인 창: 방금 빠른 미리보기에서 보던 파일이면 그 위치로 옮겨 이어 튼다. */
async function armResume(path, seq) {
  if (resume) endResume(resume);
  if (PEEK || !T || !path) return;
  const v = await T.core.invoke("resume_get", { path }).catch(() => null);
  if (!Array.isArray(v) || seq !== openSeq || S.kind !== "media" || !(v[0] >= 1)) return;
  resume = { seq, path, t: v[0], play: !!v[1], muted: video.muted, until: Date.now() + 20000 };
  video.muted = true;   // 옮기기 전 처음 부분 소리가 잠깐 나지 않게
  tryResume();
}
function endResume(r, msg = true) {
  if (resume !== r) return;
  resume = null;
  video.muted = r.muted;
  if (msg && /^이어 보던 곳/.test($("toast").textContent)) $("toast").hidden = true;
}
var resumeBusy = false;
async function tryResume() {
  const r = resume;
  if (!r || resumeBusy) return;
  if (r.seq !== openSeq || S.kind !== "media") return endResume(r);
  // 바꾸면서 트는 중이면 그곳이 만들어질 때까지 더 기다린다(긴 영상은 시간이 걸린다).
  if (Date.now() > r.until && !(conv && conv.seq === r.seq && Date.now() < r.until + 100000)) {
    endResume(r);
    if (video.paused) video.play().catch(() => {});
    return toast("이어 보던 곳을 준비하지 못해 처음부터 틉니다.", 3000);
  }
  if (video.readyState < 1) return;
  const dur = isFinite(video.duration) ? video.duration : 0;
  let t = r.t;
  if (dur && t > dur - 0.5) t = Math.max(0, dur - 0.5);
  const end = video.seekable.length ? video.seekable.end(video.seekable.length - 1) : 0;
  if (end + 0.05 < t) {
    if (!video.paused) video.pause();
    if (!/^이어 보던 곳/.test($("toast").textContent) || $("toast").hidden) toast(`이어 보던 곳(${fmtTime(t)})까지 준비하는 중…`, 0);
    return;
  }
  // 가장 새 위치를 한 번 더 받는다(미리보기가 닫히며 마지막 위치를 남긴다).
  resumeBusy = true;
  const v = await T.core.invoke("resume_get", { path: r.path }).catch(() => null);
  resumeBusy = false;
  if (resume !== r || r.seq !== openSeq) return;
  if (Array.isArray(v) && v[0] >= 1 && v[0] <= end + 0.05) { t = v[0]; r.play = !!v[1]; }
  T.core.invoke("resume_clear").catch(() => {});
  video.currentTime = t;
  endResume(r);
  if (r.play) video.play().catch(() => {}); else video.pause();
  osd(`이어 보기 ${fmtTime(t)}`);
}
for (const ev of ["loadedmetadata", "durationchange", "progress", "canplay", "playing", "timeupdate"]) video.addEventListener(ev, () => resume && tryResume());

/** 움직임이 없으면 재생 막대를 숨긴다(동영상만) */
function wake() {
  const m = $("media");
  m.classList.remove("idle");
  clearTimeout(P.idle);
  P.idle = setTimeout(() => {
    if (!video.paused && !m.classList.contains("audio") && !$("pctl").matches(":hover") && $("pRates").hidden && !P.drag) m.classList.add("idle");
  }, 2600);
}
{
  for (const ev of ["timeupdate", "durationchange", "progress", "play", "pause", "seeked", "loadedmetadata", "emptied"]) video.addEventListener(ev, syncPlayer);
  video.addEventListener("volumechange", () => { syncVolume(); try { localStorage.setItem("vol", video.volume); } catch {} });
  video.addEventListener("ratechange", () => { if (video.playbackRate !== P.rate && video.readyState) video.playbackRate = P.rate; });
  video.addEventListener("loadedmetadata", () => { video.playbackRate = P.rate; });
  video.addEventListener("play", wake);
  video.addEventListener("pause", () => { $("media").classList.remove("idle"); clearTimeout(P.idle); });
  video.addEventListener("enterpictureinpicture", () => $("pPip").classList.add("on"));
  video.addEventListener("leavepictureinpicture", () => $("pPip").classList.remove("on"));
  let clickT = 0;
  video.onclick = () => {
    if (!$("pRates").hidden) return ($("pRates").hidden = true);
    clearTimeout(clickT); clickT = setTimeout(togglePlay, 230);
  };
  video.ondblclick = () => { clearTimeout(clickT); MEDIA_RUN.vfull(); };
  $("media").addEventListener("pointermove", wake);
  $("pctl").addEventListener("focusin", wake);
  $("pctl").addEventListener("click", (e) => e.target.closest("button")?.blur());   // 누른 뒤 테두리가 남지 않게
  $("pPlay").onclick = togglePlay;
  $("pBack").onclick = () => seekBy(-10);
  $("pFwd").onclick = () => seekBy(10);
  $("pMute").onclick = () => { video.muted = !video.muted; if (!video.muted && video.volume === 0) video.volume = 0.5; };
  $("pVol").oninput = (e) => { video.muted = false; video.volume = +e.target.value; };
  $("media").addEventListener("contextmenu", (e) => { if (S.kind !== "media" || e.target.closest("#pRates")) return; e.preventDefault(); showMediaMenu(e.clientX, e.clientY); });
  $("pLoop").onclick = MEDIA_RUN.loop;
  $("pPip").onclick = togglePip;
  $("pFull").onclick = () => setFull();
  $("pDur").onclick = () => { P.remain = !P.remain; syncPlayer(); };
  $("pRate").onclick = (e) => { e.stopPropagation(); if ($("pRates").hidden) showRates(); else $("pRates").hidden = true; };
  document.addEventListener("pointerdown", (e) => { if (!$("pRates").hidden && !e.target.closest("#pRates, #pRate")) $("pRates").hidden = true; });
  const seek = $("pSeek");
  seek.addEventListener("pointerdown", () => (P.drag = true));
  seek.addEventListener("input", () => {
    if (isFinite(video.duration)) video.currentTime = (seek.value / 1000) * video.duration;
    seek.style.setProperty("--p", seek.value / 10 + "%");
  });
  const endDrag = () => { if (P.drag) { P.drag = false; syncPlayer(); } };
  seek.addEventListener("pointerup", endDrag); seek.addEventListener("change", endDrag); seek.addEventListener("pointercancel", endDrag);
  seek.addEventListener("keydown", (e) => e.preventDefault());   // 화살표 키는 단축키(건너뛰기)가 맡는다
  $("pTrack").addEventListener("pointermove", (e) => {
    const r = seek.getBoundingClientRect(), f = clamp((e.clientX - r.left) / r.width, 0, 1);
    const h = $("pHover"); h.textContent = fmtTime(f * (video.duration || 0)); h.style.left = f * r.width + "px";
  });
  if (!document.pictureInPictureEnabled) $("pPip").hidden = true;
  setRate(1); syncVolume();
}

// ───────────────────────── 화면 구성과 그리기 ─────────────────────────
let pageIO, thumbIO;
function buildDom() {
  pageIO = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const p = S.pages[en.target.dataset.i];
      if (!p || p.el !== en.target) continue;
      p.visible = en.isIntersecting;
      if (p.visible) { renderPage(p); drawOverlay(p); } else freePage(p);
    }
    for (const p of S.pages) if (p.tl && !p.visible && !selecting(p)) { p.tl.remove(); p.tl = null; }
  }, { root: viewer, rootMargin: "800px 0px" });
  thumbIO = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) {
      thumbIO.unobserve(en.target);
      const p = S.pages[en.target.dataset.i];
      if (p?.thumb === en.target) renderThumb(p);
    }
  }, { root: side, rootMargin: "300px 0px" });

  side.classList.remove("toc");
  addPages(S.pages);
}
/** 쪽들의 화면 요소를 만들어 맨 뒤에 붙인다. */
function addPages(list) {
  for (const p of list) {
    p.cv = el("canvas", { width: 0, height: 0 });
    p.ov = el("canvas", { className: "ov", width: 0, height: 0 });
    p.el = el("div", { className: "page" }, p.cv, p.ov);
    p.el.dataset.i = p.i;
    pagesEl.append(p.el);
    pageIO.observe(p.el);

    const tc = el("canvas");
    tc.style.width = "132px"; tc.style.height = Math.round((132 * p.h) / p.w) + "px";
    p.thumb = el("button", { className: "thumb", onclick: () => { if (!thumbDrag.done) scrollToPage(p.i); } }, tc, el("span", { textContent: p.i + 1 }));
    p.thumb.dataset.i = p.i;
    side.append(p.thumb);
    thumbIO.observe(p.thumb);
  }
}

const capK = (p, k) => Math.min(k, Math.sqrt(MAX_PIXELS / (p.w * p.h)));
const pixelRatio = (p) => capK(p, scale() * (window.devicePixelRatio || 1));

async function paintPage(p, ctx, k, notes = true) {
  await ensurePage(p);
  if (p.bitmap) { ctx.drawImage(p.bitmap, 0, 0, ctx.canvas.width, ctx.canvas.height); return null; }
  return p.pdfPage.render({ canvasContext: ctx, viewport: viewOf(p, k), ...(notes ? {} : { annotationMode: pdfjs.AnnotationMode.DISABLE }) });
}

/** 쪽 전체를 새 캔버스에 그린다(인쇄·글자 인식·그림 저장용). */
async function renderFull(p, k, { annots = false, white = false, notes = true } = {}) {
  await ensurePage(p);
  k = capK(p, k);
  const cv = el("canvas", { width: Math.max(1, Math.round(p.w * k)), height: Math.max(1, Math.round(p.h * k)) });
  const ctx = cv.getContext("2d");
  if (white) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); }
  await (await paintPage(p, ctx, k, notes))?.promise;
  if (annots) drawAnnots(ctx, p.annots, k);
  return { cv, k };
}

async function renderPage(p) {
  const k = pixelRatio(p);
  if (p.k === k) return;
  p.k = k;
  const gen = (p.gen = (p.gen ?? 0) + 1);   // 쪽 크기가 바뀌어 다시 그릴 때 먼저 시작한 그림을 버리기 위한 번호
  p.task?.cancel();
  const cv = el("canvas", { width: Math.max(1, Math.round(p.w * k)), height: Math.max(1, Math.round(p.h * k)) });
  try {
    const task = await paintPage(p, cv.getContext("2d"), k);
    if (task) { p.task = task; await task.promise; }
  } catch { if (p.gen === gen) p.k = 0; return; }   // 취소됐거나 그리기 실패(다음에 다시 그린다)
  if (p.gen !== gen || p.k !== k || !p.visible) return;
  p.task = null;
  p.cv.replaceWith(cv); p.cv = cv;
  if (!p.tl) buildTextLayer(p);
  if (p.pdfPage && !p.links) loadLinks(p);
}

/** 글자를 끌어 고를 수 있게 투명한 글자 층을 쪽 위에 얹는다. */
/** 글자 층의 배율: PDF 글자 층은 쪽의 사용자 단위(UserUnit)를 셈에 넣지 않으므로 곱해 준다. */
const layerScale = (p) => scale() * (p.ocr ? 1 : p.pdfPage?.userUnit || 1);
async function buildTextLayer(p) {
  const div = el("div", { className: "textLayer" });
  div.style.setProperty("--scale-factor", layerScale(p));
  p.tl = div;
  p.el.insertBefore(div, p.ov);
  try {
    if (p.d && !p.pdfPage) await ensurePage(p);
    if (p.ocr || !p.pdfPage) {
      measureCtx ??= document.createElement("canvas").getContext("2d");
      for (const it of p.text ?? []) {
        const span = el("span", { textContent: it.t + " " });
        const b = it.q ?? it;   // 휜 책 사진의 낱말은 글줄을 따라 기운 상자로 놓는다
        const size = b.h * 0.9;
        measureCtx.font = `${size}px ${FONT}`;
        const mw = measureCtx.measureText(it.t).width || 1;
        span.style.cssText = `left:calc(var(--scale-factor)*${b.x}px);top:calc(var(--scale-factor)*${b.y}px);font:calc(var(--scale-factor)*${size}px) ${FONT};transform-origin:0 0;transform:${it.q ? `rotate(${it.q.a}rad) ` : ""}scaleX(${b.w / mw})`;
        div.append(span);
      }
    } else {
      await ensurePage(p);
      await new pdfjs.TextLayer({ textContentSource: await p.pdfPage.getTextContent(), container: div, viewport: p.pdfPage.userUnit > 1 ? new p.vp.constructor({ viewBox: p.pdfPage.view, userUnit: 1, scale: 1, rotation: p.vp.rotation }) : p.vp }).render();
    }
    dragger.arrange(p);
  } catch {}
}

// ───────── PDF 링크·목차 ─────────
async function loadLinks(p) {
  p.links = [];
  try {
    const vp = p.vp;
    for (const a of await p.pdfPage.getAnnotations()) {
      if (a.subtype !== "Link" || !(a.url || a.dest)) continue;
      const [ax, ay, bx, by] = vp.convertToViewportRectangle(a.rect);
      p.links.push({ x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay), url: a.url, dest: a.dest, d: p.d });
    }
  } catch {}
}
function linkAt(p, e) {
  if (!p.links?.length) return null;
  const [x, y] = toPage(p, e);
  return p.links.find((l) => x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h) ?? null;
}
async function followLink({ url, dest, d }) {
  if (url) return /^(https?:|mailto:)/i.test(url) ? openExternal(url) : undefined;
  try {
    const to = typeof dest === "string" ? await d.getDestination(dest) : dest;
    if (!to) return;
    const no = typeof to[0] === "number" ? to[0] : await d.getPageIndex(to[0]);
    const p = S.pages.find((q) => q.d === d && q.no === no);
    if (!p) return toast("그 쪽은 이 문서에 없습니다.");
    await ensurePage(p);
    let y = 0;
    if (to[1]?.name === "XYZ" && to[3] != null) y = p.vp.convertToViewportPoint(to[2] ?? 0, to[3])[1];
    else if (to[1]?.name === "FitH" && to[2] != null) y = p.vp.convertToViewportPoint(0, to[2])[1];
    viewer.scrollTop = p.el.offsetTop + clamp(y, 0, p.h) * scale() - 84;
  } catch {}
}
/** 목차가 있는 PDF면 사이드바에 '쪽 / 목차'를 고르는 단추를 단다. */
async function loadOutline(doc) {
  const list = await doc.getOutline().catch(() => null);
  if (!list?.length || S.doc !== doc) return;
  const row = (it, depth) => {
    const kids = it.items ?? [];
    const b = el("button", { className: "ol", textContent: it.title || "(제목 없음)", onclick: () => followLink({ url: it.url, dest: it.dest, d: doc }) });
    b.style.paddingLeft = 10 + depth * 12 + "px";
    return depth < 6 ? [b, ...kids.flatMap((k) => row(k, depth + 1))] : [b];
  };
  const box = el("div", { id: "outline" }, ...list.flatMap((it) => row(it, 0)).slice(0, 3000));
  const tabs = el("div", { id: "sideTabs", className: "seg" }, ...[["쪽", false], ["목차", true]].map(([t, on]) => el("button", { className: "tb" + (on ? "" : " on"), textContent: t, onclick: (e) => {
    side.classList.toggle("toc", on);
    for (const b of tabs.children) b.classList.toggle("on", b === e.currentTarget);
  } })));
  side.prepend(tabs); side.append(box);
}

function freePage(p) {
  p.task?.cancel(); p.task = null; p.k = 0;
  p.cv.width = p.cv.height = 0; p.ov.width = p.ov.height = 0;
  if (p.tl && !selecting(p)) { p.tl.remove(); p.tl = null; }
}
/** 고른 글자가 이 쪽에 걸쳐 있는가(그동안은 화면 밖이라도 글자 층을 지우지 않는다). */
function selecting(p) { const g = getSelection(); return g.rangeCount > 0 && !g.isCollapsed && g.getRangeAt(0).intersectsNode(p.tl); }

async function renderThumb(p) {
  try { await ensurePage(p); } catch { return; }
  const cv = p.thumb.firstChild;
  const k = (132 / p.w) * Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(p.w * k); cv.height = Math.round(p.h * k);
  try { await (await paintPage(p, cv.getContext("2d"), k))?.promise; } catch {}
}

function applyLayout() {
  const s = scale();
  for (const p of S.pages) {
    p.el.style.width = p.w * s + "px";
    p.el.style.height = p.h * s + "px";
    p.tl?.style.setProperty("--scale-factor", layerScale(p));
  }
  $("btnZoom").textContent = Math.round(S.zoom * 100) + "%";
  clearTimeout(applyLayout.t);
  applyLayout.t = setTimeout(() => {
    for (const p of S.pages) if (p.visible) { renderPage(p); drawOverlay(p); }
  }, 140);
}

function fitZoom() {
  if (S.kind === "html") {
    // 한글 쪽·넓은 표처럼 너비가 정해진 문서는 창 너비에 맞춘다. 창에 맞춰 흐르는 문서는 100%.
    const d = frame.contentDocument;
    const fixed = d ? [...d.querySelectorAll(".hwp > [data-page-number], .sheet.wide, body > table, body > .sheet > table")] : [];
    const widest = Math.max(0, ...fixed.map((n) => Math.max(n.scrollWidth, n.getBoundingClientRect().width / (S.zoom || 1))));
    if (!widest) return 1;
    const avail = frame.clientWidth - 40;
    return d.querySelector(".hwp") ? clamp(avail / widest, 0.25, 3) : Math.min(1, avail / widest);
  }
  const maxW = Math.max(...S.pages.map((p) => p.w));
  const pad = parseFloat(getComputedStyle(viewer).paddingLeft) || 0;
  return (viewer.clientWidth - pad - 48 - 16) / (maxW * BASE);
}

function setZoom(z, anchor) {
  z = clamp(z, 0.1, 8);
  if (S.kind === "html") {
    const old = S.zoom || 1, w = frame.contentWindow, d = frame.contentDocument;
    S.zoom = z;
    if (d) {
      // 보던 곳을 그대로 둔다: 기준점(마우스 자리, 없으면 화면 맨 위 가운데)의 문서 위치가 확대 뒤에도 같은 자리에 오게.
      const ax = anchor?.fx ?? w.innerWidth / 2, ay = anchor?.fy ?? 0;
      const cx = (w.scrollX + ax) / old, cy = (w.scrollY + ay) / old;
      d.documentElement.style.zoom = z;
      w.scrollTo(cx * z - ax, cy * z - ay);
    }
    $("btnZoom").textContent = Math.round(z * 100) + "%";
    return;
  }
  if (!S.pages.length || Math.abs(z - S.zoom) < 1e-4) return;
  closeEditor(true); closeRegion();
  const vr = viewer.getBoundingClientRect();
  const cx = anchor?.x ?? vr.left + viewer.clientWidth / 2;
  const cy = anchor?.y ?? vr.top + viewer.clientHeight / 2;
  const pe = document.elementFromPoint(cx, cy)?.closest?.(".page") ?? S.pages[S.current].el;
  const r1 = pe.getBoundingClientRect();
  const fx = (cx - r1.left) / r1.width, fy = (cy - r1.top) / r1.height;
  S.zoom = z;
  applyLayout();
  const r2 = pe.getBoundingClientRect();
  viewer.scrollLeft += r2.left + fx * r2.width - cx;
  viewer.scrollTop += r2.top + fy * r2.height - cy;
}

function scrollToPage(i) {
  viewer.scrollTop = S.pages[i].el.offsetTop - 12;
}

function updateCurrent() {
  if (!S.pages.length) return;
  const mid = viewer.scrollTop + viewer.clientHeight / 2;
  let cur = 0;
  for (const p of S.pages) { if (p.el.offsetTop <= mid) cur = p.i; else break; }
  S.pages[S.current]?.thumb.classList.remove("on");
  S.current = cur;
  const th = S.pages[cur].thumb;
  th.classList.add("on");
  if (side.offsetParent) th.scrollIntoView({ block: "nearest" });
  $("pageInfo").textContent = S.kind === "pdf" || S.converted || S.pages.length > 1 || !S.pages[0].bitmap ? `${cur + 1} / ${S.pages.length}` : `${S.pages[0].bitmap.width} × ${S.pages[0].bitmap.height}`;
}

// ───────────────────────── 표시(주석) ─────────────────────────
let measureCtx;
function fontMetrics(ctx, size) {
  ctx.font = `${size}px ${FONT}`;
  const m = ctx.measureText("가Ag");
  const asc = m.fontBoundingBoxAscent ?? size * 0.8, desc = m.fontBoundingBoxDescent ?? size * 0.2;
  return { asc, lead: (size * LINE - (asc + desc)) / 2 };
}

function strokePath(ctx, pts, fx, fy) {
  ctx.beginPath();
  ctx.moveTo(fx(pts[0]), fy(pts[0]));
  for (let i = 1; i < pts.length - 1; i++) {
    ctx.quadraticCurveTo(fx(pts[i]), fy(pts[i]), (fx(pts[i]) + fx(pts[i + 1])) / 2, (fy(pts[i]) + fy(pts[i + 1])) / 2);
  }
  const l = pts[pts.length - 1];
  ctx.lineTo(fx(l) + (pts.length === 1 ? 0.01 : 0), fy(l));
  ctx.stroke();
}

/** 글상자·서명처럼 네모로 된 표시: 쪽을 돌려 함께 돌아간 만큼(a.rot) 가운데를 축으로 돌려 그린다. */
function turned(ctx, a, k, draw) {
  if (!a.rot) return draw();
  const cx = (a.x + a.w / 2) * k, cy = (a.y + a.h / 2) * k;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate((a.rot * Math.PI) / 180); ctx.translate(-cx, -cy); draw(); ctx.restore();
}
/** annots를 ctx에 그린다. k = 쪽 단위(pt) 하나당 픽셀 수. covers: 고친 글이 원래 글자를 덮는 바탕도 그릴지. */
function drawAnnots(ctx, annots, k, skip = null, covers = true) {
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  // 고친 글: 원래 글자를 바탕색으로 덮는다. 다른 표시(형광펜 등)를 가리지 않게 맨 먼저 깐다.
  if (covers) for (const { cover: c, bg } of annots) if (c) { ctx.fillStyle = bg; ctx.fillRect(c.x * k, c.y * k, c.w * k, c.h * k); }
  for (const a of annots) {
    if (a === skip) continue;
    if (a.type === "text") turned(ctx, a, k, () => {
      const size = a.size * k, { asc, lead } = fontMetrics(ctx, size), sx = a.sx ?? 1;
      ctx.fillStyle = a.color; ctx.textBaseline = "alphabetic";
      if (a.bold) ctx.font = "bold " + ctx.font;
      a.text.split("\n").forEach((ln, i) => {
        ctx.save(); ctx.translate(a.x * k, a.y * k + i * size * LINE + lead + asc); ctx.scale(sx, 1); ctx.fillText(ln, 0, 0); ctx.restore();
      });
    });
    else if (a.type === "sig") turned(ctx, a, k, () => {
      ctx.strokeStyle = a.color; ctx.lineWidth = Math.max(a.w * a.lw * k, 0.6);
      for (const s of a.strokes) strokePath(ctx, s, (q) => (a.x + q[0] * a.w) * k, (q) => (a.y + q[1] * a.h) * k);
    });
    else {
      ctx.globalAlpha = a.type === "hl" ? HL_ALPHA : 1;
      ctx.strokeStyle = a.color; ctx.lineWidth = a.width * k;
      strokePath(ctx, a.pts, (q) => q[0] * k, (q) => q[1] * k);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

function drawOverlay(p) {
  if (!p.visible) return;
  const k = pixelRatio(p);
  const w = Math.max(1, Math.round(p.w * k)), h = Math.max(1, Math.round(p.h * k));
  if (p.ov.width !== w || p.ov.height !== h) { p.ov.width = w; p.ov.height = h; }
  const ctx = p.ov.getContext("2d");
  ctx.clearRect(0, 0, w, h);
  for (const hit of p.hits) {
    ctx.fillStyle = hit.group === S.hits[S.hitIdx]?.group ? "rgba(255,140,0,.5)" : "rgba(255,214,10,.4)";
    ctx.fillRect(hit.x * k, hit.y * k, hit.w * k, hit.h * k);
  }
  drawAnnots(ctx, p.live && !p.lv ? [...p.annots, p.live] : p.annots, k, p.editing);
  if (S.sel?.p === p && !PEEK) {
    const a = p.live ?? S.sel.a;
    if (p.annots.includes(S.sel.a)) {
      const b = annotBox(a), u = k / scale(), m = 4 * u;
      ctx.save();
      ctx.strokeStyle = "#007aff"; ctx.lineWidth = 1.5 * u; ctx.setLineDash([5 * u, 4 * u]);
      ctx.strokeRect(b.x * k - m, b.y * k - m, b.w * k + m * 2, b.h * k + m * 2);
      ctx.setLineDash([]); ctx.beginPath(); ctx.arc((b.x + b.w) * k + m, (b.y + b.h) * k + m, 5 * u, 0, Math.PI * 2);
      ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 2 * u; ctx.stroke();
      ctx.restore();
    }
  }
  if (p.eraser && S.tool === "eraser" && S.cfg.eraser.mode === "pixel") {
    ctx.save();
    ctx.beginPath(); ctx.arc(p.eraser[0] * k, p.eraser[1] * k, eraserRadius() * k, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fill();
    ctx.lineWidth = Math.max(1, k / scale()); ctx.strokeStyle = "rgba(0,0,0,.45)"; ctx.stroke();
    ctx.restore();
  }
  if (p.lasso?.length > 1) {
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = "round"; ctx.lineWidth = 4 * dpr;
    ctx.shadowColor = "rgba(120,90,255,.9)"; ctx.shadowBlur = 14 * dpr;
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#4c8dff"); g.addColorStop(.5, "#a970ff"); g.addColorStop(1, "#ff6fb1");
    ctx.strokeStyle = g;
    strokePath(ctx, p.lasso, (q) => q[0] * k, (q) => q[1] * k);
    ctx.restore();
  }
  if (p.rect) {
    // 고른 부분만 밝게 남기고 나머지는 어둡게, 테두리는 Google 색으로 빛나게(서클 투 서치).
    const r = p.rect, dpr = window.devicePixelRatio || 1, rad = Math.min(14 * dpr, r.w * k / 3, r.h * k / 3);
    const path = new Path2D(); path.roundRect(r.x * k, r.y * k, r.w * k, r.h * k, rad);
    ctx.save();
    ctx.fillStyle = "rgba(10,14,30,.34)"; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "destination-out"; ctx.fill(path);
    ctx.globalCompositeOperation = "source-over";
    const g = ctx.createLinearGradient(r.x * k, r.y * k, (r.x + r.w) * k, (r.y + r.h) * k);
    g.addColorStop(0, "#4285f4"); g.addColorStop(.38, "#ea4335"); g.addColorStop(.66, "#fbbc04"); g.addColorStop(1, "#34a853");
    ctx.shadowColor = "rgba(120,140,255,.85)"; ctx.shadowBlur = 12 * dpr;
    ctx.strokeStyle = g; ctx.lineWidth = 3 * dpr; ctx.stroke(path);
    ctx.restore();
  }
}

function commit(p, annots) {
  S.undo.push({ p, before: p.annots });
  S.redo = [];
  p.annots = annots;
  setDirty(true); drawOverlay(p); updateButtons();
}
/** 문서 내용을 고치는 중의 실행 취소: 표는 칸 단위로 직접, 나머지는 글 편집기의 것을 쓴다. */
function docStep(name) { const ed = S.docEdit; if (ed[name]) ed[name](); else frame.contentDocument?.execCommand(name); updateButtons(); }
function undo() { if (S.docEdit) return docStep("undo"); step(S.undo, S.redo); }
function redo() { if (S.docEdit) return docStep("redo"); step(S.redo, S.undo); }
function step(from, to) {
  closeEditor(true);
  const e = from.pop();
  if (!e) return;
  if (e.snap) {   // 쪽 돌리기·지우기·옮기기·끼워 넣기
    to.push({ snap: snapPages() }); restorePages(e.snap);
    setDirty(S.undo.length > 0); updateButtons();
    return;
  }
  to.push({ p: e.p, before: e.p.annots });
  e.p.annots = e.before;
  setDirty(S.undo.length > 0); drawOverlay(e.p); updateButtons();
  const r = e.p.el.getBoundingClientRect(), vr = viewer.getBoundingClientRect();
  if (r.bottom < vr.top || r.top > vr.bottom) scrollToPage(e.p.i);
}
function updateButtons() {
  const can = (n) => (S.docEdit.can ? S.docEdit.can(n) : !!frame.contentDocument?.queryCommandEnabled(n));
  $("btnUndo").disabled = S.docEdit ? !can("undo") : !S.undo.length;
  $("btnRedo").disabled = S.docEdit ? !can("redo") : !S.redo.length;
}

const toPage = (p, e) => {
  const r = p.ov.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * p.w, ((e.clientY - r.top) / r.height) * p.h];
};

function hitAnnot(p, [x, y], radius) {
  for (let i = p.annots.length - 1; i >= 0; i--) {
    const a = p.annots[i];
    if (a.type === "text" || a.type === "sig") {
      const b = annotBox(a);
      if (x >= b.x - radius && x <= b.x + b.w + radius && y >= b.y - radius && y <= b.y + b.h + radius) return a;
    } else {
      const d = radius + a.width / 2;
      const pts = a.pts;
      for (let j = 0; j < pts.length; j++) {
        const [ax, ay] = pts[j], [bx, by] = pts[Math.min(j + 1, pts.length - 1)];
        const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
        const t = len2 ? clamp(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1) : 0;
        if (Math.hypot(x - ax - t * dx, y - ay - t * dy) <= d) return a;
      }
    }
  }
  return null;
}

/* 선택 도구로 스캔 페이지나 사진의 글자를 고르려 하면 자동으로 텍스트를 인식한다(따로 누를 단추가 없다). */
function wantText(p) {
  if (PEEK || S.ocrAuto || p.ocr) return;
  pageText(p).then((t) => { if (!t.length && !S.ocrAuto) { S.ocrAuto = true; toast("텍스트 인식 중…", 0); ocrAll(true); } });
}

// ───────── 고른 표시(글상자·서명·획): 끌어 옮기기, 모서리로 크기 바꾸기, 지우기 ─────────
/** 표시를 감싸는 네모(쪽 단위) */
function annotBox(a) {
  if (a.pts) {
    const xs = a.pts.map((q) => q[0]), ys = a.pts.map((q) => q[1]), m = a.width / 2;
    const x = Math.min(...xs) - m, y = Math.min(...ys) - m;
    return { x, y, w: Math.max(...xs) + m - x, h: Math.max(...ys) + m - y };
  }
  if (a.rot % 180) return { x: a.x + (a.w - a.h) / 2, y: a.y + (a.h - a.w) / 2, w: a.h, h: a.w };
  return { x: a.x, y: a.y, w: a.w, h: a.h };
}
const movedAnnot = (a, dx, dy) => (a.pts ? { ...a, pts: a.pts.map((q) => [q[0] + dx, q[1] + dy]) } : { ...a, x: a.x + dx, y: a.y + dy });
function scaledAnnot(a, f) {
  const b = annotBox(a);
  if (a.pts) return { ...a, width: a.width * f, pts: a.pts.map((q) => [b.x + (q[0] - b.x) * f, b.y + (q[1] - b.y) * f]) };
  const n = { ...a, w: a.w * f, h: a.h * f };
  if (a.size) n.size = a.size * f;
  const c = annotBox(n);
  n.x += b.x - c.x; n.y += b.y - c.y;   // 왼쪽 위 모서리를 붙들고 커진다
  return n;
}
function pick(p, a) {
  const old = S.sel;
  S.sel = a ? { p, a } : null;
  if (old && old.p !== p) drawOverlay(old.p);
  if (p) drawOverlay(p);
}
const HANDLE = 9;   // 크기 손잡이를 잡을 수 있는 거리(화면 픽셀)
function onHandle(p, e) {
  if (S.sel?.p !== p || !p.annots.includes(S.sel.a)) return false;
  const b = annotBox(S.sel.a), r = p.ov.getBoundingClientRect(), s = scale();
  return Math.hypot(e.clientX - r.left - (b.x + b.w) * s - 4, e.clientY - r.top - (b.y + b.h) * s - 4) < HANDLE;
}
/** 선택 도구로 누른 곳에서 바로 끌 수 있는 표시. 글자 위의 획은 먼저 한 번 눌러 고른 뒤에 끈다(형광펜 아래 글자를 고를 수 있게). */
function grabbable(p, e, onText) {
  const q = toPage(p, e), a = hitAnnot(p, q, 5 / scale());
  if (!a) {
    // 이미 고른 표시는 감싼 네모 안 어디를 잡아도 된다
    const b = S.sel?.p === p && p.annots.includes(S.sel.a) && annotBox(S.sel.a);
    return b && q[0] >= b.x && q[0] <= b.x + b.w && q[1] >= b.y && q[1] <= b.y + b.h ? S.sel.a : null;
  }
  return a.pts && onText && a !== S.sel?.a ? null : a;
}
function handDown(p, e, onText) {
  if (PEEK) return false;
  closeEditor(true);
  const sizing = onHandle(p, e), a = sizing ? S.sel.a : grabbable(p, e, onText);
  if (!a) { wantText(p); return false; }
  const again = S.sel?.a === a && handDown.t && performance.now() - handDown.t < 400;
  handDown.t = performance.now();
  if (again && !sizing && a.type === "text") { handDown.t = 0; pick(null, null); openEditor(p, a, toPage(p, e)); return true; }
  if (again && !sizing && a.type === "hl") { pick(null, null); return false; }   // 형광펜 위를 두 번 누르면 밑의 낱말을 고른다
  pick(p, a);
  drag = { tool: sizing ? "size" : "move", p, a, at: toPage(p, e), box: annotBox(a), id: e.pointerId };
  return true;
}
/** 끌지 않고 눌렀을 때: 링크 따라가기, 표시 고르기 */
function handTap(p, e) {
  const l = linkAt(p, e);
  if (l) { if (handTap.l !== l || performance.now() - handTap.t > 500) followLink(l); handTap.l = l; handTap.t = performance.now(); return; }   // 두 번 눌러도 한 번만 연다
  if (PEEK) return;
  const a = hitAnnot(p, toPage(p, e), 5 / scale());
  pick(a ? p : S.sel?.p ?? null, a ?? null); if (a) handDown.t = performance.now();
}
function dropSel() { if (S.sel) { const { p } = S.sel; S.sel = null; drawOverlay(p); } }
function deleteSel() {
  const s = S.sel;
  if (!s || !s.p.annots.includes(s.a)) return false;
  S.sel = null;
  commit(s.p, s.p.annots.filter((a) => a !== s.a));
}
function copySel() {
  const s = S.sel;
  if (!s || !s.p.annots.includes(s.a)) return false;
  const d = 12 / scale(), n = movedAnnot(s.a, d, d);
  commit(s.p, [...s.p.annots, n]); pick(s.p, n);
}

// ───────── 그리는 중인 획 ─────────
/* 쪽 전체를 다시 그리지 않도록, 그리는 동안에는 화면에 보이는 만큼만 덮는 캔버스에 새로 지난 부분만 덧그린다. */
function openLive(p) {
  const pr = p.el.getBoundingClientRect(), vr = viewer.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  const x = Math.max(0, vr.left - pr.left), y = Math.max(0, vr.top - pr.top);
  const w = Math.min(pr.width, vr.right - pr.left) - x, h = Math.min(pr.height, vr.bottom - pr.top) - y;
  const cv = el("canvas", { className: "live", width: Math.max(1, Math.ceil(w * dpr)), height: Math.max(1, Math.ceil(h * dpr)) });
  cv.style.cssText = `left:${x}px;top:${y}px;width:${cv.width / dpr}px;height:${cv.height / dpr}px;opacity:${p.live.type === "hl" ? HL_ALPHA : 1}`;
  p.el.append(cv);
  const ctx = cv.getContext("2d"), k = scale() * dpr;
  ctx.setTransform(k, 0, 0, k, -x * dpr, -y * dpr);
  Object.assign(ctx, { lineCap: "round", lineJoin: "round", strokeStyle: p.live.color, lineWidth: p.live.width });
  p.lv = { cv, ctx, n: 0 };
}
function drawLive(p, all = false) {
  const v = p.lv, pts = p.live?.pts;
  if (!v || !pts) return;
  const { ctx } = v;
  if (all) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, v.cv.width, v.cv.height); ctx.restore(); v.n = 0; }
  if (pts.length < 3) { if (v.n < pts.length) { strokePath(ctx, pts, (q) => q[0], (q) => q[1]); v.n = pts.length < 2 ? 1 : 0; } return; }
  const mid = (i) => [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
  const from = Math.max(1, v.n - 1);
  ctx.beginPath(); ctx.moveTo(...(from === 1 ? pts[0] : mid(from - 1)));
  for (let i = from; i < pts.length - 1; i++) ctx.quadraticCurveTo(...pts[i], ...mid(i));
  ctx.stroke();
  v.n = pts.length;
}
function closeLive(p) { p.lv?.cv.remove(); p.lv = null; }

/** 두 점을 잇는 곧은 선. 거의 가로·세로면 딱 맞춘다. */
function straight(a, b) {
  const dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]);
  const e = dy < dx * 0.07 ? [b[0], a[1]] : dx < dy * 0.07 ? [a[0], b[1]] : b;
  return [a, [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2], e];
}
/** 손으로 그린 획이 선·네모·타원에 가까우면 반듯한 모양으로 바꾼다. 아니면 null. */
function tidyShape(pts) {
  const a = pts[0], b = pts[pts.length - 1];
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0, size = Math.hypot(w, h);
  if (size * scale() < 24) return null;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len > size * 0.7) {
    const off = Math.max(...pts.map((q) => Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / len));
    return off < len * 0.12 ? { line: true, pts: straight(a, b) } : null;
  }
  if (len > size * 0.3 || Math.min(w, h) < size * 0.12) return null;
  // 닫힌 모양: 점들이 네모의 변과 타원 중 어느 쪽에 더 가까운가
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let rect = 0, oval = 0;
  for (const [x, y] of pts) {
    rect += Math.min(x - x0, x1 - x, y - y0, y1 - y) / Math.min(w, h);
    oval += Math.abs(Math.hypot((x - cx) / (w / 2), (y - cy) / (h / 2)) - 1) / 2;
  }
  rect /= pts.length; oval /= pts.length;
  if (Math.min(rect, oval) > 0.09) return null;
  if (oval <= rect) return { pts: Array.from({ length: 49 }, (_, i) => { const t = (i / 48) * Math.PI * 2; return [cx + (w / 2) * Math.cos(t), cy + (h / 2) * Math.sin(t)]; }) };
  const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], out = [];
  // 모서리는 같은 점을 겹쳐 두어 둥글어지지 않게 한다
  for (let i = 0; i < 4; i++) out.push(c[i], c[i], c[i], [(c[i][0] + c[i + 1][0]) / 2, (c[i][1] + c[i + 1][1]) / 2]);
  out.push(c[4], c[4]);
  return { pts: out };
}
/** 그리다가 멈추고 잠깐 누르고 있으면 반듯한 모양으로 바꾼다(굿노트처럼). */
function armHold(p) {
  clearTimeout(drag.hold);
  drag.hold = setTimeout(() => {
    if (!drag || drag.p !== p || !p.live || drag.shape) return;
    const s = tidyShape(p.live.pts);
    if (!s) return;
    drag.shape = s.line ? "line" : "closed"; p.live.pts = s.pts; drawLive(p, true);
  }, 550);
}

let drag = null, touch = { pen: () => false, pinching: () => false, frame() {} };
const later = (f) => { if (drag && !drag.raf) { const d = drag; d.raf = requestAnimationFrame(() => { d.raf = 0; f(); }); } };
pagesEl.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || !e.target.classList?.contains("ov") || drag || touch.pinching()) return;
  const p = S.pages[e.target.parentElement.dataset.i];
  const tool = S.tool;
  if (tool === "pen" || tool === "hl") {
    closeEditor(true);
    const c = S.cfg[tool];
    p.live = { type: tool, color: c.color, width: c.width / BASE, pts: [toPage(p, e)] };
    drag = { tool, p, x: e.clientX, y: e.clientY };
    openLive(p); drawLive(p); armHold(p);
  } else if (tool === "eraser") {
    closeEditor(true);
    drag = { tool, p, before: p.annots, last: null };
    eraseAt(p, e);
  } else if (tool === "region") {
    closeRegion();
    drag = { tool, p };
    p.lasso = [toPage(p, e)];
  } else if (tool === "sign") {
    e.preventDefault();
    placeSignature(p, toPage(p, e));
    return;
  } else if (tool === "edit") {
    e.preventDefault();
    if (editor) { closeEditor(true); return; }
    editLineAt(p, toPage(p, e));
    return;
  } else if (tool === "text") {
    e.preventDefault();
    if (editor) { closeEditor(true); return; }
    const pos = toPage(p, e);
    const hit = hitAnnot(p, pos, 2);
    openEditor(p, hit?.type === "text" ? hit : null, pos);
    return;
  } else return;
  drag.id = e.pointerId;
  e.target.setPointerCapture(e.pointerId);
  e.preventDefault();
});

function dragMove(e) {
  if (!drag || (drag.id !== undefined && e.pointerId !== drag.id)) return;
  const p = drag.p;
  if (drag.tool === "move" || drag.tool === "size") {
    const q = toPage(p, e), b = drag.box;
    if (!drag.moved && Math.hypot(q[0] - drag.at[0], q[1] - drag.at[1]) * scale() < 3) return;
    drag.moved = true;
    if (drag.tool === "move") {
      // 쪽 밖으로 완전히 나가 잃어버리지 않게 조금은 남긴다
      const m = 12 / scale();
      p.live = movedAnnot(drag.a, clamp(q[0] - drag.at[0], m - b.x - b.w, p.w - m - b.x), clamp(q[1] - drag.at[1], m - b.y - b.h, p.h - m - b.y));
    } else {
      const f = clamp(((q[0] - b.x) * b.w + (q[1] - b.y) * b.h) / (b.w * b.w + b.h * b.h), 0.15, 12);   // 대각선 방향으로 끈 만큼
      p.live = scaledAnnot(drag.a, f);
    }
    p.editing = drag.a;
    later(() => drawOverlay(p));
  } else if (drag.tool === "eraser") {
    for (const ev of e.getCoalescedEvents?.() ?? [e]) eraseAt(p, ev);
  } else if (drag.tool === "region") {
    const q = toPage(p, e);
    p.lasso.push([clamp(q[0], 0, p.w), clamp(q[1], 0, p.h)]);
    later(() => drawOverlay(p));
  } else {
    const pts = p.live.pts, end = toPage(p, e);
    if (drag.shape === "closed") return;
    if (e.shiftKey || drag.shape === "line") { p.live.pts = straight(pts[0], end); drag.shape = "line"; return later(() => drawLive(p, true)); }
    for (const ev of e.getCoalescedEvents?.() ?? [e]) {
      const q = toPage(p, ev), l = pts[pts.length - 1];
      if (Math.hypot(q[0] - l[0], q[1] - l[1]) * scale() >= 1) pts.push(q);
    }
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) { drag.x = e.clientX; drag.y = e.clientY; armHold(p); }   // 손떨림은 멈춘 것으로 본다
    later(() => drawLive(p));
  }
}

/** 하던 그리기·지우기·옮기기를 없던 일로 한다(두 손가락으로 확대하기 시작했을 때). */
function cancelDrag() {
  if (!drag) return;
  const d = drag, p = d.p; drag = null;
  clearTimeout(d.hold); cancelAnimationFrame(d.raf);
  if (d.tool === "pen" || d.tool === "hl") { p.live = null; closeLive(p); }
  else if (d.tool === "eraser") { p.annots = d.before; drawOverlay(p); }
  else if (d.tool === "region") { p.lasso = null; drawOverlay(p); }
  else { p.live = null; p.editing = null; drawOverlay(p); }
}
function endDrag(e) {
  if (!drag || (e?.pointerId !== undefined && drag.id !== undefined && e.pointerId !== drag.id)) return;   // 다른 손가락을 뗀 것
  const d = drag; drag = null;
  clearTimeout(d.hold); cancelAnimationFrame(d.raf);
  if (d.tool === "move" || d.tool === "size") {
    const n = d.p.live; d.p.live = null; d.p.editing = null;
    if (n && d.moved && d.p.annots.includes(d.a)) { commit(d.p, d.p.annots.map((a) => (a === d.a ? n : a))); S.sel = { p: d.p, a: n }; }
    drawOverlay(d.p);
  } else if (d.tool === "pen" || d.tool === "hl") {
    const a = d.p.live; d.p.live = null;
    commit(d.p, [...d.p.annots, a]); closeLive(d.p);
  } else if (d.tool === "eraser") {
    if (d.p.annots !== d.before) { const after = d.p.annots; d.p.annots = d.before; commit(d.p, after); }
  } else if (d.tool === "region") {
    // 그린 모양을 감싸는 네모(조금 여유를 둔다)를 찾을 곳으로 삼는다.
    const pts = d.p.lasso; d.p.lasso = null;
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), m = 3 / scale();
    const x = clamp(Math.min(...xs) - m, 0, d.p.w), y = clamp(Math.min(...ys) - m, 0, d.p.h);
    const r = { x, y, w: clamp(Math.max(...xs) + m, 0, d.p.w) - x, h: clamp(Math.max(...ys) + m, 0, d.p.h) - y };
    if (r.w * scale() < 10 || r.h * scale() < 10) tapRegion(d.p, pts[0]);   // 누르기만 했으면 그 자리의 글자 줄을 고른다
    else { d.p.rect = r; drawOverlay(d.p); readRegion(d.p); }
  }
}
viewer.addEventListener("pointermove", dragMove);
viewer.addEventListener("pointerup", endDrag);
viewer.addEventListener("pointercancel", endDrag);

/** 픽셀 지우개의 반지름(쪽 단위). 화면에서 보이는 크기가 확대와 상관없이 같다. */
const eraserRadius = () => (4 + S.cfg.eraser.width * 1.3) / scale();
function eraseAt(p, e) {
  const q = toPage(p, e);
  if (S.cfg.eraser.mode !== "pixel") {
    const hit = hitAnnot(p, q, 8 / scale());
    if (!hit) return;
    p.annots = p.annots.filter((a) => a !== hit);
    return drag ? later(() => drawOverlay(p)) : drawOverlay(p);
  }
  // 픽셀 지우개: 빠르게 움직여도 빈틈이 없게 지난 자리와 지금 자리 사이를 촘촘히 지운다.
  const r = eraserRadius(), from = drag?.last ?? q;
  const n = Math.max(1, Math.ceil(Math.hypot(q[0] - from[0], q[1] - from[1]) / (r * 0.5)));
  let annots = p.annots;
  for (let i = 1; i <= n; i++) {
    const c = [from[0] + ((q[0] - from[0]) * i) / n, from[1] + ((q[1] - from[1]) * i) / n];
    let changed = false;
    const next = [];
    for (const a of annots) {
      if (a.type === "pen" || a.type === "hl") { const parts = cutStroke(a, c, r); if (parts.length !== 1 || parts[0] !== a) changed = true; next.push(...parts); }
      else next.push(a);   // 글자와 서명은 픽셀로 자르지 않는다(획 지우개로 지운다)
    }
    if (changed) annots = next;
  }
  if (drag) drag.last = q;
  p.annots = annots; p.eraser = q;
  if (drag) later(() => drawOverlay(p)); else drawOverlay(p);
}
/** 획에서 지우개 원(c, r)에 닿은 부분을 잘라 내고 남은 조각들을 돌려준다. 닿지 않았으면 [a] 그대로. */
function cutStroke(a, c, r) {
  const reach = r + a.width / 2, pts = a.pts;
  const inside = (q) => Math.hypot(q[0] - c[0], q[1] - c[1]) <= reach;
  // 먼저 닿는지 빠르게 본다(선분과 점 사이 거리).
  let touched = false;
  for (let j = 0; j < pts.length && !touched; j++) {
    const [ax, ay] = pts[j], [bx, by] = pts[Math.min(j + 1, pts.length - 1)];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const t = len2 ? clamp(((c[0] - ax) * dx + (c[1] - ay) * dy) / len2, 0, 1) : 0;
    touched = Math.hypot(c[0] - ax - t * dx, c[1] - ay - t * dy) <= reach;
  }
  if (!touched) return [a];
  // 점 사이가 성기면 촘촘히 나눈 뒤, 원 밖에 남은 점들의 이어진 구간만 살린다.
  const step = Math.max(r * 0.35, 0.3), dense = [pts[0]];
  for (let j = 1; j < pts.length; j++) {
    const p0 = pts[j - 1], p1 = pts[j], m = Math.ceil(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / step);
    for (let i = 1; i <= m; i++) dense.push([p0[0] + ((p1[0] - p0[0]) * i) / m, p0[1] + ((p1[1] - p0[1]) * i) / m]);
  }
  if (!dense.some(inside)) return [a];
  const out = []; let run = [];
  for (const q of dense) {
    if (inside(q)) { if (run.length > 1) out.push({ ...a, pts: run }); run = []; }
    else run.push(q);
  }
  if (run.length > 1) out.push({ ...a, pts: run });
  return out;
}
pagesEl.addEventListener("pointermove", (e) => {   // 픽셀 지우개의 크기를 커서 자리에 보여 준다
  if (S.tool !== "eraser" || S.cfg.eraser.mode !== "pixel" || drag || !e.target.classList?.contains("ov")) return;
  const p = S.pages[e.target.parentElement.dataset.i];
  for (const o of S.pages) if (o !== p && o.eraser) { o.eraser = null; drawOverlay(o); }
  p.eraser = toPage(p, e); drawOverlay(p);
});
function clearEraserMark() { for (const p of S.pages) if (p.eraser) { p.eraser = null; drawOverlay(p); } }
pagesEl.addEventListener("pointerleave", clearEraserMark);

// 글자 입력 상자
let editor = null;
function openEditor(p, annot, pos) {
  if (T && !PEEK) T.core.invoke("set_dirty", { on: true }).catch(() => {});   // 글 상자가 열려 있으면 닫을 때 물어보게
  const c = S.cfg.text;
  const size = annot?.size ?? (10 + c.width * 1.5) / BASE;
  const color = annot?.color ?? c.color;
  const ta = el("textarea", { spellcheck: false, rows: 1, value: annot?.text ?? "" });
  const x = annot?.x ?? pos[0], y = annot?.y ?? pos[1] - (size * LINE) / 2;
  if (annot?.cover) { ta.style.background = annot.bg; ta.classList.add("line"); }
  Object.assign(ta.style, { left: x * scale() + "px", top: y * scale() + "px", fontSize: size * scale() + "px", color });
  const fit = () => {
    ta.style.width = ta.style.height = "1px";
    ta.style.width = ta.scrollWidth + 4 + "px"; ta.style.height = ta.scrollHeight + "px";
  };
  ta.addEventListener("input", fit);
  ta.addEventListener("keydown", (e) => {
    // 저장·새로 고침 막기 같은 앱 단축키는 그대로 보낸다. 글 편집 키만 이 칸이 갖는다.
    if (!(/^F\d+$/.test(e.key) || (e.ctrlKey && !/^(Key[ACVXYZ]|Arrow\w+|Home|End|Backspace|Delete|Enter)$/.test(e.code)))) e.stopPropagation();
    if (e.key === "Escape") closeEditor(false);
    else if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); closeEditor(true); }
  });
  ta.addEventListener("blur", () => closeEditor(true));
  editor = { p, annot, ta, x, y, size, color };
  p.editing = annot;
  p.el.append(ta);
  drawOverlay(p);
  fit(); ta.focus(); ta.select();
}

function closeEditor(save) {
  if (!editor) return;
  const { p, annot, ta, x, y, size, color } = editor;
  editor = null; p.editing = null;
  queueMicrotask(() => { if (T && !PEEK) T.core.invoke("set_dirty", { on: !!S.dirty }).catch(() => {}); });
  const text = ta.value.replace(/\s+$/, "");
  ta.remove();
  if (save && text !== (annot?.text ?? "")) {
    const rest = p.annots.filter((a) => a !== annot);
    if (text || annot?.cover) {
      measureCtx ??= document.createElement("canvas").getContext("2d");
      measureCtx.font = `${size}px ${FONT}`;
      const lines = text.split("\n");
      const w = Math.max(...lines.map((l) => measureCtx.measureText(l).width));
      const { rot, sx, bg, cover, scan } = annot ?? {};   // 옮기거나 돌린 글상자는 그대로 이어 간다
      rest.push({ type: "text", x, y, text, size, color, w: w * (sx ?? 1), h: lines.length * size * LINE, ...(rot && { rot }), ...(cover && { sx, bg, cover, scan }) });
    }
    commit(p, rest);
  } else drawOverlay(p);
}

// ───────────────────────── 글자 고치기(PDF·사진) ─────────────────────────
/** 쪽 그림에서 네모 둘레의 바탕색과 안쪽의 글자색을 고른다. */
function colorsAt(p, r) {
  try {
    const cv = p.cv, k = cv.width / p.w, x = Math.max(0, Math.floor(r.x * k) - 2), y = Math.max(0, Math.floor(r.y * k) - 2);
    const w = Math.min(cv.width - x, Math.ceil(r.w * k) + 4), h = Math.min(cv.height - y, Math.ceil(r.h * k) + 4);
    const d = cv.getContext("2d").getImageData(x, y, w, h).data;
    const at = (i, j) => { const o = (j * w + i) * 4; return [d[o], d[o + 1], d[o + 2]]; };
    const rim = [];
    for (let i = 0; i < w; i++) rim.push(at(i, 0), at(i, h - 1));
    for (let j = 0; j < h; j++) rim.push(at(0, j), at(w - 1, j));
    const mid = [0, 1, 2].map((c) => rim.map((q) => q[c]).sort((a, b) => a - b)[rim.length >> 1]);
    const far = (q) => Math.abs(q[0] - mid[0]) + Math.abs(q[1] - mid[1]) + Math.abs(q[2] - mid[2]);
    let top = 0;
    const px = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = at(i, j), f = far(q); if (f > 60) px.push([f, q]); if (f > top) top = f; }
    const ink = px.filter(([f]) => f >= top * 0.8).map(([, q]) => q);
    const hex = (q) => "#" + q.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
    return { bg: hex(mid), ink: ink.length ? hex([0, 1, 2].map((c) => ink.reduce((a, q) => a + q[c], 0) / ink.length)) : "#1b1b1b" };
  } catch { return { bg: "#ffffff", ink: "#1b1b1b" }; }
}
/** 누른 자리의 글자 줄을 고칠 수 있게 연다. 저장하면 원래 줄은 파일에서 빠지고 새 글자가 들어간다(그림 속 글자는 덮는다). */
async function editLineAt(p, q) {
  const old = p.annots.findLast((a) => a.cover && ((b) => q[0] >= b.x - 2 && q[0] <= b.x + b.w + 2 && q[1] >= b.y - 2 && q[1] <= b.y + b.h + 2)(a.text ? annotBox(a) : a.cover));
  if (old) return openEditor(p, old, q);
  const token = S.docToken;
  let items = await pageText(p);
  if (!items.length && !p.ocr) { S.ocrAuto = true; toast("텍스트 인식 중…", 0); await ocrAll(true); items = await pageText(p); }
  if (token !== S.docToken || S.tool !== "edit" || editor) return;
  const on = (it) => q[0] >= it.x - 3 && q[0] <= it.x + it.w + 3 && q[1] >= it.y - 1 && q[1] <= it.y + it.h + 1;
  const line = toLines(items.filter((it) => !it.lean)).find((l) => l.items.some(on));   // 비스듬한 워터마크나 돌아간 글자는 빼고 찾는다
  if (!line && items.some((it) => it.lean === "turn" && on(it))) return toast("돌아간 글자는 고칠 수 없습니다. 쪽을 바로 돌린 뒤 다시 해 보세요.");
  if (!line) return toast(items.length ? "글자를 누르세요." : "이 쪽에서 글자를 찾지 못했습니다.");
  let text = "";
  line.items.forEach((it, i) => { const b = line.items[i - 1]; text += (b && it.x - b.x - b.w > it.h * 0.15 && !/\s$/.test(text) ? " " : "") + it.t; });
  text = text.replace(/\s+/g, " ").trim();
  const r = { x: line.x0, y: line.y0, w: line.x1 - line.x0, h: line.y1 - line.y0 };
  const hs = line.items.map((it) => (it.pdf ? it.pdf.h : (it.q?.h ?? it.h) * 0.86)).sort((a, b) => a - b), size = hs[hs.length >> 1];
  measureCtx ??= document.createElement("canvas").getContext("2d");
  const { asc, lead } = fontMetrics(measureCtx, size);
  const mw = measureCtx.measureText(text).width || 1, sx = clamp(r.w / mw, 0.7, 1.3);
  const { bg, ink } = colorsAt(p, r);
  const it = line.items[0], base = it.pdf ? it.y + it.h * 0.8 : it.y + it.h * 0.84;   // 글자 밑줄(베이스라인) 높이
  openEditor(p, { type: "text", x: r.x, y: base - asc - lead, w: r.w, h: size * LINE, text, size, color: ink, sx, bg, cover: { x: r.x - 1, y: r.y - 0.5, w: r.w + 2, h: r.h + 1 }, scan: !!p.ocr, fresh: true }, q);
}

// ───────────────────────── 쪽 다루기: 돌리기·지우기·순서·끼워 넣기 ─────────────────────────
const snapPages = () => S.pages.map((p) => ({ p, keep: { rot: p.rot, annots: p.annots, w: p.w, h: p.h, vp: p.vp, bitmap: p.bitmap, text: p.text, ocr: p.ocr } }));
function restorePages(list) {
  for (const { p, keep } of list) { const turned = p.rot !== keep.rot; if (turned) resetFace(p); Object.assign(p, keep); if (p.pdfPage) { p.vp = viewOf(p, 1); p.w = p.vp.width; p.h = p.vp.height; } }
  relayPages(list.map((s) => s.p));
}
/** 쪽 내용이 달라졌을 때 그려 둔 것을 버린다. */
function resetFace(p) {
  p.gen = (p.gen ?? 0) + 1; p.task?.cancel(); p.task = null; p.k = 0; p.index = null; p.links = null; p.lay = null; p.hits = [];
  p.tl?.remove(); p.tl = null; p.stale = true;
}
/** 쪽 목록을 화면에 다시 늘어놓는다. */
function relayPages(list) {
  const top = viewer.scrollTop, cur = S.pages[S.current];
  for (const p of S.pages) if (!list.includes(p)) { pageIO.unobserve(p.el); p.visible = false; freePage(p); p.el.remove(); p.thumb.remove(); }
  const fresh = list.filter((p) => !p.el?.isConnected);
  S.pages = list;
  list.forEach((p, i) => { p.i = i; p.el.dataset.i = p.thumb.dataset.i = i; p.thumb.lastChild.textContent = i + 1; });
  pagesEl.replaceChildren(...list.map((p) => p.el));
  const toc = $("outline");
  for (const p of list) if (toc) side.insertBefore(p.thumb, toc); else side.append(p.thumb);
  for (const p of fresh) pageIO.observe(p.el);
  applyLayout();
  for (const p of list) if (p.stale) {
    p.stale = false; p.thumb.firstChild.style.height = Math.round((132 * p.h) / p.w) + "px"; renderThumb(p);
    if (p.visible) { renderPage(p); drawOverlay(p); }
  }
  viewer.scrollTop = top;
  S.current = Math.max(0, list.indexOf(cur));
  clearHits(); if (!$("find").hidden && $("findInput").value) runFind();
  for (const p of list) p.thumb.classList.remove("on");
  updateCurrent();
}
/** 쪽 목록을 바꾸는 일 하나(실행 취소 한 번으로 되돌린다). */
function changePages(f) {
  closeEditor(true); closeRegion(); S.sel = null;
  S.undo.push({ snap: snapPages() }); S.redo = [];
  const list = f([...S.pages]) ?? S.pages;
  relayPages(list); setDirty(true); updateButtons();
}
/** 쪽을 시계 방향으로 돌린다(by: 90 또는 270). 잇달아 눌러도 하나씩 차례로 한다. */
let turning = Promise.resolve();
const rotatePage = (p, by = 90) => (turning = turning.then(() => turnPage(p, by)).catch(() => {}));
async function turnPage(p, by) {
  if (!p) return;
  await ensurePage(p).catch?.(() => {});
  const read = p.ocr;
  const token = S.docToken, turns = by / 90;
  let bitmap = p.bitmap;
  if (bitmap) {
    const cv = el("canvas", { width: bitmap.height, height: bitmap.width }), c = cv.getContext("2d");
    c.translate(cv.width / 2, cv.height / 2); c.rotate((by * Math.PI) / 180); c.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    bitmap = await createImageBitmap(cv);
  }
  if (token !== S.docToken || !S.pages.includes(p)) return;
  changePages(() => {
    for (let n = 0; n < turns; n++) {
      const H = p.h, pt = ([x, y]) => [H - y, x], box = (r) => ({ x: H - r.y - r.h, y: r.x, w: r.h, h: r.w });
      p.annots = p.annots.map((a) => {
        if (a.pts) return { ...a, pts: a.pts.map(pt) };
        const [cx, cy] = pt([a.x + a.w / 2, a.y + a.h / 2]);
        return { ...a, x: cx - a.w / 2, y: cy - a.h / 2, rot: ((a.rot ?? 0) + 90) % 360, ...(a.cover ? { cover: box(a.cover) } : {}) };
      });
      [p.w, p.h] = [p.h, p.w];
    }
    p.rot = (p.rot + by) % 360;
    resetFace(p);
    if (p.pdfPage) p.vp = viewOf(p, 1);
    p.bitmap = bitmap; p.text = null; p.ocr = false;
  });
  if ((p.bitmap || read) && !PEEK) { S.ocrAuto = true; ocrAll(true); }   // 바로 세운 사진에서 글자를 새로 읽는다
}
function deletePage(p) {
  if (S.pages.length < 2) return toast("한 쪽뿐인 문서에서는 쪽을 지울 수 없습니다.");
  changePages((l) => l.filter((q) => q !== p));
  toast(`쪽을 지웠습니다. ${comboName(S.akeys.undo) || "실행 취소"}로 되돌릴 수 있고, 원본 파일은 그대로입니다.`, 3500);
}
function movePage(p, to) {
  const from = S.pages.indexOf(p);
  if (to > from) to--;
  if (from < 0 || to === from) return;
  changePages((l) => { l.splice(from, 1); l.splice(to, 0, p); return l; });
}
/** PDF·사진을 골라 p 뒤에 끼워 넣는다. */
async function insertFiles(p) {
  const token = S.docToken, exts = ["pdf", ...IMAGE_EXT];
  let files = [];
  try {
    if (T) {
      const l = await T.dialog.open({ multiple: true, filters: [{ name: "PDF·사진", extensions: exts }] });
      files = (Array.isArray(l) ? l : l ? [l] : []).map((path) => ({ name: baseName(path), read: () => readPath(path, 400 * MB) }));
    } else {
      const inp = el("input", { type: "file", multiple: true, accept: exts.map((e) => "." + e).join(",") });
      files = await new Promise((r) => { inp.onchange = () => r([...inp.files].map((f) => ({ name: f.name, read: async () => new Uint8Array(await f.arrayBuffer()) }))); inp.oncancel = () => r([]); inp.click(); });
    }
  } catch (e) { return toast(`파일을 고를 수 없습니다. (${e?.message ?? e})`); }
  if (!files.length) return;
  const add = [], docs = [], bad = [];
  for (const [n, f] of files.entries()) {
    toast(`끼워 넣는 중… ${n + 1} / ${files.length}`, 0);
    try {
      const bytes = await f.read(), r = await loadPages(bytes, extOf(f.name));
      if (r.doc) { docs.push(r.doc); r.doc.srcBytes = bytes; }
      add.push(...r.pages);
    } catch { bad.push(f.name); }
  }
  if (token !== S.docToken) { docs.forEach((d) => d.destroy()); return; }
  if (!add.length) return toast(`끼워 넣을 수 없습니다: ${bad.join(", ")}`, 5000);
  S.docs.push(...docs);
  for (const q of add) if (q.bitmap) {   // 사진은 옆 쪽에 맞게 줄인다(카메라 사진을 그대로 넣으면 쪽이 몇 배로 커진다)
    const k = Math.min(1, Math.max(Math.min(p.w / q.w, p.h / q.h), Math.min(p.h / q.w, p.w / q.h)));
    q.w *= k; q.h *= k;
  }
  const made = add.map((q) => newPage(q, 0));
  addPages(made);
  for (const q of made) { pageIO.unobserve(q.el); q.el.remove(); q.thumb.remove(); }
  changePages((l) => { l.splice(l.indexOf(p) + 1, 0, ...made); return l; });
  docs.forEach(readAhead);
  gotoPage(S.pages.indexOf(made[0]));
  toast(`${add.length}쪽을 끼워 넣었습니다.${bad.length ? ` 열지 못한 파일: ${bad.join(", ")}` : ""}`, 4000);
}
/** 한글·Word 등 틀 안의 문서에서 글을 고르고 오른쪽 클릭한 메뉴 */
function frameMenu(e) {
  const text = frame.contentDocument.getSelection().toString().trim();
  if (PEEK || !text) return;
  const r = frame.getBoundingClientRect(), k = (a) => (S.akeys[a] ? comboName(S.akeys[a]) : "");
  closePopups("down");
  openMenu([["메모장에 담기", k("memoAdd"), () => memo.add()], ["글자 복사", "Ctrl + C", async () => {
    frame.contentWindow.focus();   // 틀에 초점이 없으면 복사 명령이 먹지 않는다
    const ok = frame.contentDocument.execCommand("copy") || (await navigator.clipboard.writeText(text).then(() => true, () => false));
    toast(ok ? "복사됨" : "복사할 수 없습니다. Ctrl+C를 눌러 보세요.", ok ? 1200 : 3000);
  }]], { x: r.left + e.clientX, y: r.top + e.clientY });
}
/** 메모장에 담을 글: 서클 투 서치 결과, 쪽에서 고른 글, 틀 안에서 고른 글 */
function pickedText() {
  const src = () => S.name || "문서";
  const box = [document.activeElement, S.kind === "html" && frame.contentDocument?.activeElement].find((n) => n?.tagName === "TEXTAREA" && n.id !== "regionText");   // 고치는 중인 글 상자
  if (box && box.selectionEnd > box.selectionStart) return { text: box.value.slice(box.selectionStart, box.selectionEnd), src: src() };
  const g = frame.contentDocument?.getSelection();
  if (S.kind === "html" && g?.rangeCount && !g.isCollapsed) { const d = document.createElement("div"); for (let i = 0; i < g.rangeCount; i++) d.append(g.getRangeAt(i).cloneContents());
    // 문단 사이 여백을 브라우저가 빈 줄로 옮긴다: 진짜 빈 줄만 남긴다
    const para = frame.contentDocument.querySelector("p"), gap = d.querySelector("p") && para && parseFloat(frame.contentWindow.getComputedStyle(para).marginBottom) > 0;
    return { text: gap ? g.toString().replace(/\n\n/g, "\n") : g.toString(), html: d.querySelector("td") ? (d.querySelector("table") ? d.innerHTML : `<table>${d.innerHTML}</table>`) : "", src: src() }; }
  const s = getSelection(), text = s.anchorNode && pagesEl.contains(s.anchorNode) ? dragger.selectedText() : "";
  if (text.trim()) {
    const r = s.getRangeAt(0), on = S.pages.filter((p) => p.tl && r.intersectsNode(p.tl)).map((p) => p.i + 1);
    return { text, src: src() + (S.kind === "pdf" && on.length ? `, ${on.length > 1 ? on[0] + "~" + on.at(-1) : on[0]}쪽` : "") };
  }
  if (!$("region").hidden && $("regionText").value.trim()) return { text: $("regionText").value, src: src() + (S.pages.length > 1 && regionPage ? `, ${regionPage.i + 1}쪽` : "") };
  return null;
}
/** 글을 텍스트 파일로 저장한다. */
async function saveText(text, name) {
  const bytes = new TextEncoder().encode("\ufeff" + text);
  try {
    if (!T) { const n = await saveBlob(new Blob([bytes], { type: "text/plain" }), name + ".txt"); if (n) toast(`‘${n}’에 저장했습니다.${SAVED_IN}`, SAVED_IN ? 5000 : 3200); return; }
    const own = await T.core.invoke("save_dir").catch(() => "");
    const to = await T.dialog.save({ defaultPath: (own ? own.replace(/[\\/]?$/, "\\") : "") + name + ".txt", filters: [{ name: "TXT", extensions: ["txt"] }] });
    if (!to) return;
    if (samePath(to, S.path)) return toast("지금 연 문서에는 덮어쓰지 않습니다. 다른 이름으로 저장해 주세요.", 4000);
    await T.core.invoke("write_file", bytes, { headers: { "x-path": encodeURIComponent(to) } });
    toast(`‘${baseName(to)}’에 저장했습니다.`, 3200);
  } catch (e) { toast(`저장할 수 없습니다. (${e?.message ?? e})`, 5000); }
}
/** 메모장을 열고 닫으면 문서 자리가 달라진다: 너비에 맞춰 보던 쪽은 새 너비에 맞추고, 닫으면 되돌린다. */
let memoZoom = null;
const firstZoom = () => clamp(Math.min(fitZoom(), 1.25), 0.1, 5);
function memoLayout() {
  placeIndicator();
  if (!S.pages.length) return;
  const f = fitZoom(), z = S.zoom;
  if (!document.body.classList.contains("memo")) {
    if (memoZoom && Math.abs(memoZoom.to - z) < 1e-3 && memoZoom.token === S.docToken) setZoom(memoZoom.from);
    else if (Math.abs((S.autoZoom ?? 0) - z) < 1e-3) { setZoom(firstZoom()); S.autoZoom = S.zoom; }   // 메모장을 연 채 연 문서
    memoZoom = null;
  }
  else if (z > f) { const from = memoZoom && Math.abs(memoZoom.to - z) < 1e-3 ? memoZoom.from : z; setZoom(f); memoZoom = { from, to: S.zoom, token: S.docToken }; }
  else if (memoZoom && Math.abs(memoZoom.to - z) < 1e-3) { setZoom(Math.min(memoZoom.from, f)); memoZoom.to = S.zoom; }
}
/** 쪽(또는 축소판)에서 오른쪽 클릭한 메뉴 */
function pageMenu(p, at, e) {
  const k = (a) => (S.akeys[a] ? comboName(S.akeys[a]) : ""), items = [];
  const text = dragger.selectedText().trim();
  if (text) items.push(["메모장에 담기", k("memoAdd"), () => memo.add()], ["글자 복사", "Ctrl + C", () => navigator.clipboard.writeText(text).then(() => toast("복사됨", 1200), () => toast("복사할 수 없습니다."))], ["웹에서 검색", text.length > 24 ? text.slice(0, 24) + "…" : text, () => openExternal("https://www.google.com/search?q=" + encodeURIComponent(text.slice(0, 300)))], null);
  const a = e && hitAnnot(p, toPage(p, e), 5 / scale());
  if (a) { if (S.tool !== "hand") setTool("hand"); pick(p, a); items.push(["표시 복제", k("selCopy"), copySel], ["표시 지우기", k("selDel"), deleteSel], null); }
  items.push(["쪽을 그림으로 복사", "펜·형광펜 포함", () => pageBlob(p).then((b) => navigator.clipboard.write([new ClipboardItem({ "image/png": b })])).then(() => toast("그림으로 복사했습니다.", 2000), (err) => toast(`복사할 수 없습니다. (${err?.message ?? err})`))]);
  items.push(null, ["오른쪽으로 돌리기", k("pageRotR"), () => rotatePage(p, 90)], ["왼쪽으로 돌리기", k("pageRotL"), () => rotatePage(p, 270)]);
  items.push(["뒤에 PDF·사진 끼워 넣기", "여러 파일을 한 PDF로 합치기", () => insertFiles(p)]);
  if (S.pages.length > 1) items.push(["이 쪽만 따로 저장", "PDF 한 장으로", () => save([p])], ["이 쪽 지우기", "원본 파일은 그대로", () => deletePage(p)]);
  closePopups("down");
  openMenu(items, at);
}
viewer.addEventListener("contextmenu", (e) => {
  const pg = e.target.closest?.(".page"), p = pg && S.pages[pg.dataset.i];
  if (!p || PEEK || e.target.tagName === "TEXTAREA") return;
  e.preventDefault(); pageMenu(p, { x: e.clientX, y: e.clientY }, e);
});
side.addEventListener("contextmenu", (e) => {
  const t = e.target.closest?.(".thumb"), p = t && S.pages[t.dataset.i];
  if (!p || PEEK) return;
  e.preventDefault(); pageMenu(p, { x: e.clientX, y: e.clientY });
});
/** 축소판을 끌어 쪽 순서 바꾸기 */
const thumbDrag = { p: null, done: false };
side.addEventListener("pointerdown", (e) => {
  const t = e.target.closest?.(".thumb");
  thumbDrag.done = false;
  if (!t || e.button !== 0 || PEEK || e.pointerType === "touch") return;
  Object.assign(thumbDrag, { p: S.pages[t.dataset.i], y: e.clientY, on: false, to: null, id: e.pointerId });
});
side.addEventListener("pointermove", (e) => {
  const d = thumbDrag;
  if (!d.p || !(e.buttons & 1)) return void (d.p = null);
  if (!d.on) {
    if (Math.abs(e.clientY - d.y) < 6) return;
    d.on = true; side.setPointerCapture(d.id); d.p.thumb.classList.add("lift");
    d.bar = el("div", { className: "dropbar" }); side.append(d.bar);
  }
  const r = side.getBoundingClientRect();
  if (e.clientY < r.top + 30) side.scrollTop -= 14; else if (e.clientY > r.bottom - 30) side.scrollTop += 14;
  let to = S.pages.length;
  for (const q of S.pages) { const b = q.thumb.getBoundingClientRect(); if (e.clientY < b.top + b.height / 2) { to = q.i; break; } }
  d.to = to;
  const ref = S.pages[to]?.thumb, prev = S.pages[to - 1]?.thumb;
  d.bar.style.top = (ref ? ref.offsetTop - 5 : prev.offsetTop + prev.offsetHeight + 3) + "px";
});
const dropThumb = (e) => {
  const d = thumbDrag, p = d.p;
  d.p = null;
  if (!d.on) return;
  d.on = false; d.done = true; d.bar.remove(); p.thumb.classList.remove("lift");
  setTimeout(() => (d.done = false), 0);
  if (e.type === "pointerup" && d.to !== null) movePage(p, d.to);
};
side.addEventListener("pointerup", dropThumb); side.addEventListener("pointercancel", dropThumb);

// ───────── 보던 곳 기억 ─────────
let posTimer = 0;
const posKey = () => (S.path && !/miribogi-screen\.bmp$/i.test(S.path) ? `${S.kind}|${S.path}` : WEB && webFile && S.kind ? `${S.kind}|${webFile.name}|${webFile.size}` : null);
const readPos = () => { try { return JSON.parse(localStorage.getItem("pos") ?? "{}") ?? {}; } catch { return {}; } };
/** 보던 쪽·확대를 파일마다 기억한다(최근 80개). */
function keepPos(now = false) {
  clearTimeout(posTimer);
  if (!now) return void (posTimer = setTimeout(() => keepPos(true), 1200));
  const key = posKey();
  if (!key || PEEK || S.docEdit || !["pdf", "html"].includes(S.kind) || S.undo.some((u) => u.snap)) return;
  let v = null;
  if (S.kind === "pdf") {
    const p = S.pages[S.current];
    if (p) v = { n: S.pages.length, i: S.current, f: +((viewer.scrollTop - p.el.offsetTop) / Math.max(1, p.el.offsetHeight)).toFixed(4), z: +S.zoom.toFixed(3) };
  } else {
    const w = frame.contentWindow, de = frame.contentDocument?.documentElement;
    if (de?.scrollHeight) v = { h: +(w.scrollY / de.scrollHeight).toFixed(4) };
  }
  if (!v) return;
  const all = readPos();
  delete all[key];
  if (v.i || v.f > 0.3 || v.h > 0.01) all[key] = v;
  const ks = Object.keys(all);
  for (const k of ks.slice(0, Math.max(0, ks.length - 80))) delete all[k];
  try { localStorage.setItem("pos", JSON.stringify(all)); } catch {}
}
function restorePos() {
  const v = !PEEK && readPos()[posKey()];
  if (!v) return;
  if (S.kind === "pdf" && v.n === S.pages.length && S.pages[v.i]) {
    if (v.z) { S.zoom = clamp(v.z, 0.1, 5); applyLayout(); }
    const p = S.pages[v.i];
    viewer.scrollTop = p.el.offsetTop + v.f * p.el.offsetHeight; S.current = v.i;
    if (v.i) toast(`지난번에 보던 ${v.i + 1}쪽입니다.`, 2200);
  } else if (S.kind === "html" && v.h) {
    const w = frame.contentWindow;
    w.scrollTo(0, v.h * frame.contentDocument.documentElement.scrollHeight);
  }
}

// ───────── 쪽 번호로 가기 · 같은 폴더의 앞뒤 파일 ─────────
async function askPage() {
  if (S.pages.length < 2) return;
  const inp = el("input", { type: "number", min: 1, max: S.pages.length, value: S.current + 1 });
  const v = await dialog({ title: "쪽 번호로 가기", body: [inp, el("small", { textContent: `1 ~ ${S.pages.length}` })], buttons: [{ label: "가기", accent: true, value: () => +inp.value }, { label: "취소", value: null }] });
  if (v) gotoPage(Math.round(v) - 1);
}
let stepping = false;
async function stepFile(d) {
  if (!T || PEEK || !S.path || arcFrom || stepping) return;
  stepping = true;
  try {
    const dir = S.path.replace(/[^\\/]+$/, ""), me = baseName(S.path), ext = extOf(me);
    const group = [IMAGE_EXT, MEDIA_EXT].find((g) => g.includes(ext)) ?? ALL_EXT.filter((e) => !IMAGE_EXT.includes(e) && !MEDIA_EXT.includes(e) && !ARC_EXT.includes(e));
    const names = await T.core.invoke("list_dir", { path: dir });
    const list = names.filter((n) => n === me || group.includes(extOf(n))).sort(new Intl.Collator("ko", { numeric: true, sensitivity: "base" }).compare);
    const i = list.indexOf(me);
    if (list.length < 2 || !list[i + d]) return toast(d > 0 ? "폴더의 마지막 파일입니다." : "폴더의 첫 파일입니다.", 1600);
    if (!(await confirmDiscard())) return;
    setDirty(false);
    // 열 수 없는 파일은 건너뛴다
    for (let to = i + d, n = 0; list[to] && n < 20; to += d, n++) {
      await openPath(dir + list[to]);
      if (S.path === dir + list[to]) { toast(`${to + 1} / ${list.length}${n ? ` · 열 수 없는 파일 ${n}개를 건너뛰었습니다` : ""}`, n ? 3000 : 1400); break; }
      if (S.path !== dir + me) break;
    }
  } catch (e) { toast(`폴더를 읽을 수 없습니다. (${e?.message ?? e})`); }
  finally { stepping = false; }
}

// ───────────────────────── 문서 내용 고치기(한글·Word·PowerPoint·Excel·글 파일) ─────────────────────────
const EDITABLE = ["hwp", "hwt", "hwpx", "docx", "docm", "dotx", "dotm", "pptx", "pptm", "ppsx", "potx", "xlsx", "xlsm", "xltx", "odt", "odp"];
/** 옛 형식: 내용을 되돌려 쓸 수 없다. 다른 형식으로 저장해 오라고 알려 준다. */
const NOT_EDITABLE = { doc: "Word에서 docx로", dot: "Word에서 docx로", rtf: "Word에서 docx로", xls: "Excel에서 xlsx로", xlsb: "Excel에서 xlsx로", ods: "Excel에서 xlsx로", ppt: "PowerPoint에서 pptx로", pps: "PowerPoint에서 pptx로", pot: "PowerPoint에서 pptx로", hwpml: "한글에서 hwpx로", owpml: "한글에서 hwpx로", cell: "한셀에서 xlsx로", nxl: "한셀에서 xlsx로", show: "한쇼에서 pptx로", hpt: "한쇼에서 pptx로" };
/** 컴퓨터에 깔린 Office로 새 형식으로 바꿔서 고칠 수 있는 것 */
const NEW_FORM = { doc: "docx", dot: "docx", rtf: "docx", xls: "xlsx", xlsb: "xlsx", ods: "xlsx", ppt: "pptx", pps: "pptx", pot: "pptx" };
/** 옛 형식을 새 형식으로 바꾼 내용. { bytes, ext, note } */
async function modernize(ext) {
  const to = NEW_FORM[ext]; let why = "";
  if (T && S.path) {
    try { return { bytes: await readPath(await T.core.invoke("convert_new", { path: S.path }), 400 * MB), ext: to, note: `${ext}를 ${to}로 바꿔 열었습니다. 글자를 눌러 고치세요. 저장하면 ${to} 파일이 새로 만들어집니다.` }; }
    catch (e) { why = String(e?.message ?? e); }
  }
  if (to === "xlsx" && ext !== "ods") {   // ods는 수식 꼴이 달라 이 방법으로는 표가 어긋난다   // Office가 없어도 표는 값·수식을 살려 바꿀 수 있다
    await loadLib("vendor/xlsx.min.js");
    const wb = readBook(await sourceBytes(), { type: "array", cellNF: true, cellStyles: true });
    for (const ws of Object.values(wb.Sheets)) {
      for (const c of ws["!cols"] ?? []) if (c && !c.level) delete c.level;
      for (const c of Object.values(ws)) for (const n of c?.c ?? []) if (typeof n?.t === "string") n.t = n.t.replace(/[\0-\x08\x0b\x0c\x0e-\x1f]/g, "");
    }
    return { bytes: new Uint8Array(window.XLSX.write(wb, { type: "array", bookType: "xlsx", cellStyles: true, compression: true })), ext: to, note: `${ext}를 xlsx로 바꿔 열었습니다. ${wb.asText ? "번호와 날짜는 적힌 글자 그대로 두었습니다." : "값과 수식은 그대로지만"} 글꼴·색·테두리·차트는 빠집니다.` };
  }
  throw new Error(`.${ext}는 옛 형식입니다. ${/설치/.test(why) || !T ? `Microsoft Office가 없어 바꾸지 못했습니다. ${NOT_EDITABLE[ext]} 저장한 뒤 열어 주세요.` : `${why} ${NOT_EDITABLE[ext]} 저장한 뒤 열어도 됩니다.`}`);
}
const DOC_EDIT = (ext) => EDITABLE.includes(ext) || TEXT_EXT.includes(ext) || ext in NOT_EDITABLE;
const sourceBytes = async () => (S.path && T ? await readPath(S.path, 400 * MB) : webFile ? new Uint8Array(await webFile.arrayBuffer()) : null);
async function enterEdit() {
  const { name, path } = S;
  let ext = S.ext;
  if (NOT_EDITABLE[ext] && !NEW_FORM[ext]) return toast(`.${ext} 형식은 내용을 바로 고칠 수 없습니다. ${NOT_EDITABLE[ext]} 저장한 뒤 열어 주세요.`, 6000);
  if (!(await confirmDiscard())) return;
  const seq = ++openSeq;
  toast("고칠 수 있게 여는 중…", 0);
  const calm = () => { if (/^(고칠 수 있게 여는|새 형식)/.test($("toast").textContent)) $("toast").hidden = true; };   // 그사이 다른 파일을 열었다
  let ed, made = null;
  try {
    if (NEW_FORM[ext]) { toast(`새 형식(${NEW_FORM[ext]})으로 바꾸는 중…`, 0); made = await modernize(ext); if (seq !== openSeq) return calm(); ext = made.ext; }
    const bytes = made?.bytes ?? (await sourceBytes());
    if (!bytes) throw new Error("원본 파일을 읽을 수 없습니다.");
    ed = await (await import("./edit.js")).openDoc(bytes, ext);
  } catch (e) { return seq === openSeq ? toast(`내용을 고칠 수 없습니다. (${e?.message ?? e})`, 6000) : calm(); }
  if (seq !== openSeq) return calm();
  const zoom = S.zoom;
  resetDoc("html", name, path);
  S.ext = ext; S.docEdit = ed;
  document.body.classList.add("docedit"); S.tool = "edit"; document.body.dataset.tool = "edit";
  for (const b of document.querySelectorAll("#tools [data-tool]")) b.classList.toggle("on", b.dataset.tool === "edit");
  placeIndicator();
  frame.inert = true;   // 긴 문서는 나눠서 뜬다: 다 뜨기 전에 친 글은 '처음 내용'으로 잘못 알게 되므로 그때까지 입력을 막는다
  frame.srcdoc = `<!doctype html><html lang="ko"><meta charset="utf-8"><style>${FRAME_CSS}${ed.css ?? ""}</style><body>${ed.html}</body></html>`;
  frame.onload = () => {
    if (S.docEdit !== ed) return;
    const d = frame.contentDocument;
    frameWheel();
    frame.contentWindow.addEventListener("keydown", onKey);
    d.addEventListener("input", () => { if (S.dirty) S.edits++; else setDirty(true); updateButtons(); });
    ed.start(d); ed.ready = true; frame.inert = false;
    toast(made?.note ?? ed.hint ?? "글자를 눌러 바로 고치세요. 저장하면 새 파일로 저장되고 원본은 그대로입니다.", 5000);
    if (zoom > 1.01 && ed.kind === "paper") setZoom(Math.min(zoom, 2));
    updateButtons();
  };
}
/** 고치기를 끝내고 보기로 돌아간다. 저장했으면 저장한 파일을, 아니면 원본을 다시 연다. */
async function leaveEdit() {
  if (!(await confirmDiscard())) return false;
  const back = S.saved, path = S.path;
  setDirty(false); S.docEdit = null;
  arcNext = arcFrom;   // 압축 파일에서 연 문서면 목록으로 돌아가는 단추를 남긴다
  if (T) await openPath(back ?? path);
  else await openFileObject(S.savedFile ?? webFile);
  return true;
}
async function saveDoc() {
  const ed = S.docEdit;
  if (!ed.ready) throw new Error("문서를 아직 여는 중입니다. 잠시 뒤 다시 저장해 주세요.");
  toast("저장 중…", 0);
  const out = await ed.save(frame.contentDocument);
  return { bytes: out.bytes, ext: S.ext, note: out.note ?? "" };
}

// ───────────────────────── 서명 ─────────────────────────
function savedSignature() { try { return JSON.parse(localStorage.getItem("signature")); } catch { return null; } }

/** 서명을 그리는 대화상자. 저장하면 { strokes(0~1 정규화), ratio(세로/가로), lw } 를 돌려준다. */
async function drawSignature() {
  const pad = el("canvas", { id: "sigPad", width: 520, height: 200 });
  const ctx = pad.getContext("2d");
  let strokes = [], cur = null;
  const redraw = () => {
    ctx.clearRect(0, 0, pad.width, pad.height);
    ctx.lineCap = ctx.lineJoin = "round"; ctx.lineWidth = 2.6; ctx.strokeStyle = "#1b1b1b";
    for (const s of strokes) strokePath(ctx, s, (q) => q[0], (q) => q[1]);
  };
  const pos = (e) => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  pad.onpointerdown = (e) => { cur = [pos(e)]; strokes.push(cur); pad.setPointerCapture(e.pointerId); redraw(); };
  pad.onpointermove = (e) => { if (cur) { cur.push(pos(e)); redraw(); } };
  pad.onpointerup = pad.onpointercancel = () => (cur = null);
  const clear = el("button", { className: "tb", textContent: "지우기", onclick: () => { strokes = []; redraw(); } });
  clear.style.alignSelf = "flex-start";
  const ok = await dialog({
    title: "서명 만들기",
    body: [el("span", { textContent: "아래에 서명을 그리세요. 서명은 이 PC에만 저장됩니다." }), pad, clear],
    buttons: [{ label: "완료", accent: true, value: true }, { label: "취소", value: null }],
  });
  if (!ok || !strokes.length) return null;
  const all = strokes.flat();
  const x0 = Math.min(...all.map((q) => q[0])), x1 = Math.max(...all.map((q) => q[0]));
  const y0 = Math.min(...all.map((q) => q[1])), y1 = Math.max(...all.map((q) => q[1]));
  const w = Math.max(x1 - x0, 8), h = Math.max(y1 - y0, 8);
  const sig = { strokes: strokes.map((s) => s.map((q) => [+((q[0] - x0) / w).toFixed(4), +((q[1] - y0) / h).toFixed(4)])), ratio: h / w, lw: 2.6 / w };
  localStorage.setItem("signature", JSON.stringify(sig));
  return sig;
}

function placeSignature(p, [x, y]) {
  const sig = savedSignature();
  if (!sig) return;
  const w = Math.min(150, p.w * 0.5), h = w * sig.ratio;
  commit(p, [...p.annots, { type: "sig", x: x - w / 2, y: y - h / 2, w, h, strokes: sig.strokes, lw: sig.lw, color: "#1b1b1b" }]);
  setTool("hand");
}

// ───────────────────────── 도구 막대 ─────────────────────────
function placeIndicator() {
  const btn = document.querySelector(`#tools [data-tool="${S.tool}"]`);
  $("indicator").style.transform = `translateX(${btn.offsetLeft + (btn.offsetWidth - 16) / 2}px)`;
}
async function setTool(tool) {
  closeEditor(true);
  if (S.docEdit) {   // 문서 내용을 고치는 중에 다른 도구를 고르면 고치기를 끝낸다
    if (tool === "edit") return;
    if (!(await leaveEdit())) return;
    if (tool === "hand") return;
  }
  if (tool === "edit" && !PEEK && S.kind && DOC_EDIT(S.ext)) return enterEdit();
  if (S.kind === "html" && !PEEK && tool !== "hand") {
    try { await htmlToPages(); } catch (e) { return toast(`이 문서에는 표시할 수 없습니다. (${e?.message ?? e})`); }
  }
  if (tool === "sign" && (S.tool === "sign" || !savedSignature())) {
    if (!(await drawSignature()) && !savedSignature()) return;
  }
  if (tool !== "region") closeRegion();
  if (tool !== "hand") { dropSel(); getSelection().removeAllRanges(); }
  S.tool = tool;
  document.body.dataset.tool = tool;
  for (const b of document.querySelectorAll("#tools [data-tool]")) b.classList.toggle("on", b.dataset.tool === tool);
  placeIndicator();
  showOpts();
  if (tool !== "eraser") clearEraserMark();
  if (tool === "sign") toast("서명을 넣을 위치를 클릭하세요.");
  else if (tool === "edit") toast("고칠 글자 줄을 누르세요. 저장하면 새 파일이 만들어지고 원본은 그대로입니다.", 4500);
  else if (tool === "region") toast("찾을 부분을 동그라미로 그리거나 단어를 누르세요.", 3500);
}
/** 고른 도구의 색·굵기 창(굿노트의 도구 옵션처럼 도구 막대 아래에 뜬다). */
function showOpts() {
  const tool = S.tool, c = S.cfg[tool], er = tool === "eraser";
  for (const b of document.querySelectorAll("#tools [data-tool]")) { const k = S.cfg[b.dataset.tool]; if (k?.color) b.style.setProperty("--c", k.color); }
  const sign = tool === "sign";
  const on = (!!c || sign) && (S.kind === "pdf" || S.kind === "image") && !PEEK;
  $("opts").hidden = !on;
  if (!on) return;
  closePopups("opts");
  $("signNew").hidden = !sign;
  for (const id of ["colors", "customWrap", "sizes", "eraseMode"]) $(id).hidden = sign;
  document.querySelector("#opts .sep").hidden = sign;
  if (sign) return;
  $("eraseMode").hidden = !er;
  $("colors").hidden = $("customWrap").hidden = er;
  $("sizes").hidden = er && c.mode !== "pixel";
  document.querySelector("#opts .sep").hidden = er && c.mode !== "pixel";
  for (const b of $("eraseMode").children) b.classList.toggle("on", b.dataset.m === c.mode);
  let custom = !er;
  for (const sw of $("colors").children) { const hit = sw.dataset.c === c.color; sw.classList.toggle("on", hit); if (hit) custom = false; }
  $("customWrap").classList.toggle("on", custom);
  if (!er) { $("customColor").value = c.color; $("customWrap").style.setProperty("--c", c.color); }
  $("sizes").replaceChildren(...SIZES[tool].map((w, i) => {
    const b = el("button", { className: "tb size" + (c.width === w ? " on" : ""), title: ["가늘게", "보통", "굵게"][i], onclick: () => { c.width = w; saveCfg(); showOpts(); } });
    if (tool === "text") b.append(el("span", { className: "ga", textContent: "가", style: `font-size:${11 + i * 3}px` }));
    else b.append(el("span", { className: "dotw", style: `width:${[4, 7, 11][i]}px;height:${[4, 7, 11][i]}px;${tool === "hl" ? "border-radius:2px;opacity:.7;" : ""}background:${er ? "currentColor" : c.color}` }));
    return b;
  }));
}
for (const color of COLORS) {
  const b = el("button", { className: "sw", title: COLOR_NAME[color] ?? color, onclick: () => { const c = S.cfg[S.tool]; if (c) { c.color = color; saveCfg(); showOpts(); } } });
  b.dataset.c = color; b.style.setProperty("--c", color);
  $("colors").append(b);
}
$("customColor").oninput = (e) => { const c = S.cfg[S.tool]; if (c && c.color !== undefined) { c.color = e.target.value; saveCfg(); showOpts(); } };
$("signNew").onclick = async () => { if (await drawSignature()) toast("새 서명을 넣을 위치를 클릭하세요."); };
$("eraseMode").onclick = (e) => {
  const m = e.target.closest("[data-m]")?.dataset.m; if (!m) return;
  S.cfg.eraser.mode = m; localStorage.setItem("eraser", m); showOpts();
};

/* 단추에 커서를 올리면 이름이 뜬다. 기본 풍선(title)은 느리고 모양이 달라 직접 그린다. */
{
  const tip = $("tip"); let timer = 0, owner = null;
  tip.popover = "manual";
  const hide = () => { clearTimeout(timer); owner = null; tip.hidden = true; try { tip.hidePopover(); } catch {} };
  const show = (elx) => {
    const [name, ...rest] = elx.dataset.tip.split(": ");
    tip.replaceChildren(el("b", { textContent: name }), ...(rest.length ? [el("br"), el("span", { textContent: rest.join(": ") })] : []));
    tip.hidden = false;
    try { tip.hidePopover(); tip.showPopover(); } catch {}   // 맨 위 층에 띄워 대화상자 위에서도 보이게
    const r = elx.getBoundingClientRect(), t = tip.getBoundingClientRect();
    const below = r.bottom + 8 + t.height < innerHeight;
    tip.style.left = clamp(r.left + r.width / 2 - t.width / 2, 6, innerWidth - t.width - 6) + "px";
    tip.style.top = (below ? r.bottom + 8 : r.top - t.height - 8) + "px";
  };
  document.addEventListener("pointerover", (e) => {
    const elx = e.target.closest?.("button[title], input[title], [data-tip]");
    if (elx?.title) { elx.dataset.tip = elx.title; elx.setAttribute("aria-label", elx.title); elx.removeAttribute("title"); }
    if (elx === owner) return;
    hide();
    if (!elx?.dataset.tip || e.pointerType === "touch") return;
    owner = elx;
    timer = setTimeout(() => { if (owner === elx && elx.isConnected) show(elx); }, 350);
  });
  for (const ev of ["pointerdown", "keydown", "wheel", "blur"]) window.addEventListener(ev, hide, true);
  document.addEventListener("pointerleave", hide);
}
$("tools").addEventListener("click", (e) => { const b = e.target.closest("[data-tool]"); if (b) pickTool(b.dataset.tool); });
/** 도구 막대·단축키로 고를 때: 이미 고른 도구를 다시 고르면 선택(커서) 도구로 돌아간다. */
function pickTool(t) { setTool(S.tool === t && t !== "hand" ? "hand" : t); }
/** 떠 있는 창은 한 번에 하나만: 새로 여는 것(keep)을 뺀 나머지를 닫는다. */
function closePopups(keep) {
  if (keep !== "find" && !$("find").hidden) toggleFind(false);
  if (keep !== "region" && !$("region").hidden) closeRegion();
  if (keep !== "rates") $("pRates").hidden = true;
  if (keep !== "opts") $("opts").hidden = true;
  if (keep !== "down") $("downMenu").hidden = true;
}
/* 쪽 밖의 빈 곳을 누르면 선택(커서) 도구로 돌아간다. */
viewer.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || S.tool === "hand" || e.target.closest(".page")) return;
  if (e.target !== viewer && e.target !== pagesEl) return;
  if (e.offsetX > e.target.clientWidth || e.offsetY > e.target.clientHeight) return;   // 스크롤 막대
  setTool("hand");
});
// 마우스로 누른 도구 단추에 초점을 남기지 않는다(남으면 Space가 화면 옮기기 대신 그 단추를 누른다)
$("bar").addEventListener("click", (e) => { if (e.detail) e.target.closest("button")?.blur(); });
$("btnUndo").onclick = undo; $("btnRedo").onclick = redo;
$("btnOpen").onclick = $("btnStartOpen").onclick = pickAndOpen;
$("btnSide").onclick = () => { document.body.classList.toggle("noside"); };
$("btnZoomIn").onclick = () => setZoom(S.zoom * 1.2);
$("btnZoomOut").onclick = () => setZoom(S.zoom / 1.2);
$("btnZoom").onclick = () => setZoom(fitZoom());
$("btnSave").onclick = () => save();
$("pageInfo").onclick = askPage;
$("btnFind").onclick = () => toggleFind(true);
$("btnPrint").onclick = printDoc;
$("btnDown").onclick = () => ($("downMenu").hidden ? showDown() : ($("downMenu").hidden = true));
$("btnEdit").onclick = editInMain;
$("btnKeys").onclick = keySettings;

/** 단추마다 맞는 단축키를 이름 풍선에 함께 보여 준다. */
const ACTION_BTN = {
  open: "btnOpen", save: "btnSave", memo: "btnMemo", memoAdd: "memoAdd", find: "btnFind", print: "btnPrint", download: "btnDown", side: "btnSide", undo: "btnUndo", redo: "btnRedo", zoomIn: "btnZoomIn", zoomOut: "btnZoomOut", fit: "btnZoom", keys: "btnKeys", main: "btnEdit",
  findEnter: "findNext", findBack: "findPrev", findClose: "findClose",
  rWeb: "regionWeb", rLens: "regionLens", rTr: "regionTr", rCopy: "regionCopy", rClose: "regionClose", iOpen: "infoOpen", iReveal: "infoReveal",
  play: "pPlay", back10: "pBack", fwd10: "pFwd", mute: "pMute", loop: "pLoop", pip: "pPip", vfull: "pFull",
  hand: "t-hand", pen: "t-pen", hl: "t-hl", eraser: "t-eraser", text: "t-text", sign: "t-sign", region: "t-region", edit: "t-edit",
};
const TOOL_TIP = { hand: "텍스트를 드래그해 선택", sign: "서명을 넣을 곳을 누르기", region: "동그라미로 표시한 부분 검색" };
/** "C-KeyM" 같은 조합을 키보드 훅이 쓰는 값(가상 키 | 조합 키 << 16)으로. 바꿀 수 없으면 0. */
function comboToVk(combo) {
  const [mods, code] = (combo ?? "").includes("-") ? combo.split("-") : ["", combo ?? ""];
  const vk = codeVk(code);
  if (!vk) return 0;
  return vk | (((mods.includes("C") ? 1 : 0) | (mods.includes("A") ? 2 : 0) | (mods.includes("S") ? 4 : 0)) << 16);
}
function applyKeys() {
  if (T && !PEEK) T.core.invoke("set_main_key", { key: comboToVk(S.akeys.main) }).catch(() => {});
  for (const [a, id] of Object.entries(ACTION_BTN)) {
    const b = id.startsWith("t-") ? document.querySelector(`#tools [data-tool="${id.slice(2)}"]`) : $(id);
    if (!b) continue;
    b.dataset.base ??= id.startsWith("t-") ? TOOL_LABEL[a] + (TOOL_TIP[a] ? ": " + TOOL_TIP[a] : "") : (b.title || b.dataset.tip || b.textContent.trim()).replace(/ \([^)]*\)/, "");
    const [name, ...rest] = b.dataset.base.split(": ");
    b.title = name + (S.akeys[a] ? ` (${comboName(S.akeys[a])})` : "") + (rest.length ? ": " + rest.join(": ") : "");
    delete b.dataset.tip;
  }
}
/** 전역 단축키 값(가상 키 코드 | 조합 키 << 16)을 읽기 좋은 이름으로. */
function hotkeyName(key) {
  const vk = key & 0xffff, m = key >> 16, code = vkCode(vk);
  const base = vk === 0x1b ? "Esc" : code ? KB_LABEL[code] ?? code : `키 ${vk}`;
  return [(m & 1) && "Ctrl", (m & 2) && "Alt", (m & 4) && "Shift", (m & 8) && "Win", base].filter(Boolean).join(" + ");
}
/* 화면에 그리는 자판. [키 코드, 글자, 너비] */
const KB_ROWS = [
  [["Escape", "Esc", 1.3], ..."1 2 3 4 5 6 7 8 9 10 11 12".split(" ").map((n) => ["F" + n, "F" + n, 1])],
  [["Backquote", "`", 1], ..."1234567890".split("").map((n) => ["Digit" + n, n, 1]), ["Minus", "-", 1], ["Equal", "=", 1], ["Backspace", "⌫", 1.8]],
  [["Tab", "Tab", 1.5], ..."QWERTYUIOP".split("").map((c) => ["Key" + c, c, 1]), ["BracketLeft", "[", 1], ["BracketRight", "]", 1], ["Backslash", "\\", 1.3]],
  [["CapsLock", "Caps", 1.8], ..."ASDFGHJKL".split("").map((c) => ["Key" + c, c, 1]), ["Semicolon", ";", 1], ["Quote", "'", 1], ["Enter", "Enter", 2.05]],
  [["ShiftLeft", "Shift", 2.3], ..."ZXCVBNM".split("").map((c) => ["Key" + c, c, 1]), ["Comma", ",", 1], ["Period", ".", 1], ["Slash", "/", 1], ["ShiftRight", "Shift", 2.6]],
  [["ControlLeft", "Ctrl", 1.5], ["MetaLeft", "Win", 1.2], ["AltLeft", "Alt", 1.2], ["Space", "Space", 6.6], ["AltRight", "Alt", 1.2], ["ControlRight", "Ctrl", 1.5]],
];
/* 오른쪽의 이동 키 묶음. null은 빈자리 */
const KB_NAV = [
  [null, null, null],
  [["Insert", "Ins"], ["Home", "Home"], ["PageUp", "PgUp"]],
  [["Delete", "Del"], ["End", "End"], ["PageDown", "PgDn"]],
  [null, null, null],
  [null, ["ArrowUp", "↑"], null],
  [["ArrowLeft", "←"], ["ArrowDown", "↓"], ["ArrowRight", "→"]],
];
const KB_VK = {
  Space: 0x20, Enter: 0x0d, Tab: 0x09, Backspace: 0x08, CapsLock: 0x14, Backquote: 0xc0, Minus: 0xbd, Equal: 0xbb, BracketLeft: 0xdb, BracketRight: 0xdd, Backslash: 0xdc, Semicolon: 0xba, Quote: 0xde, Comma: 0xbc, Period: 0xbe, Slash: 0xbf,
  Insert: 0x2d, Delete: 0x2e, Home: 0x24, End: 0x23, PageUp: 0x21, PageDown: 0x22, ArrowLeft: 0x25, ArrowUp: 0x26, ArrowRight: 0x27, ArrowDown: 0x28,
};
const KB_MOD = { Control: 1, Alt: 2, Shift: 4, Meta: 8 };
const codeMod = (code) => KB_MOD[code.replace(/Left$|Right$/, "")] ?? 0;
function codeVk(code) {
  if (/^Key[A-Z]$/.test(code)) return code.charCodeAt(3);
  if (/^Digit\d$/.test(code)) return code.charCodeAt(5);
  if (/^F\d+$/.test(code)) return 0x6f + +code.slice(1);
  return KB_VK[code] ?? 0;
}
function vkCode(vk) {
  if (vk >= 0x41 && vk <= 0x5a) return "Key" + String.fromCharCode(vk);
  if (vk >= 0x30 && vk <= 0x39) return "Digit" + String.fromCharCode(vk);
  if (vk >= 0x70 && vk <= 0x7b) return "F" + (vk - 0x6f);
  return Object.keys(KB_VK).find((c) => KB_VK[c] === vk) ?? "";
}
const KB_LABEL = Object.fromEntries([...KB_ROWS.flat(), ...KB_NAV.flat().filter(Boolean)].map(([code, label]) => [code, label]));
/** 눌린 키를 "C-KeyS" 꼴로. 조합 키만 눌렀으면 null. */
function comboOf(e) {
  if (!e.code || codeMod(e.code) || e.metaKey) return null;
  const m = (e.ctrlKey ? "C" : "") + (e.altKey ? "A" : "") + (e.shiftKey ? "S" : "");
  return (m ? m + "-" : "") + e.code;
}
function splitCombo(combo) { return combo.includes("-") ? combo.split("-") : ["", combo]; }
function comboName(combo) {
  if (!combo) return "없음";
  const [m, code] = splitCombo(combo);
  return [m.includes("C") && "Ctrl", m.includes("A") && "Alt", m.includes("S") && "Shift", KB_LABEL[code] ?? code.replace(/^Numpad/, "숫자판 ")].filter(Boolean).join(" + ");
}
/** 글자 칸에 입력하는 중이면 이 조합은 입력에 양보한다(글자·이동·지우기 키). 한 줄 칸의 Enter는 단축키로 쓴다. */
function yieldsToTyping(combo, field) {
  const [m, code] = splitCombo(combo);
  if (/[CA]/.test(m) || code === "Escape" || /^F\d+$/.test(code)) return false;
  if (code === "Enter") return field?.tagName === "TEXTAREA";
  return true;
}

/** 단축키 설정: 왼쪽에서 묶음을, 가운데에서 항목을 고르고 키를 누르면(또는 자판 그림을 누르면) 바로 저장된다. */
async function keySettings() {
  if (PEEK || $("dlg").open) return;
  const dlg = $("dlg");
  const hot = T ? await T.core.invoke("get_hotkeys").catch(() => null) : null;
  const HOT_DEF = { quick: 0x20, circle: 0x20 | (5 << 16) };
  const items = [
    ...Object.keys(SHORTCUTS).filter((id) => T || !/^file(Prev|Next)$/.test(id)).map((id) => ({ id, group: SHORTCUTS[id][0], label: SHORTCUTS[id][1], kind: "combo" })),
    ...(hot ? [{ id: "quick", group: "global", label: "탐색기에서 바로 열기", kind: "global" }, { id: "circle", group: "global", label: "화면에서 서클 투 서치", kind: "global" }] : []),
  ];
  const FIXED = [
    ["대화상자·메뉴 닫기", "Esc"], ["전체 화면 끝내기", "Esc"],
    ["다시 실행(보조)", "Ctrl + Shift + Z"], ["확대·축소(보조)", "Ctrl + 숫자판 + / −, Ctrl + 마우스 휠"],
    ["화면 끌어 옮기기", "빈 곳 끌기, 가운데 단추 끌기, Space + 끌기"], ["곧은 선·반듯한 도형", "Shift + 끌기, 그리고 잠깐 멈추기"],
    ["복사 · 붙여넣기 · 모두 선택", "Ctrl + C · V · A"], ["새로 고침 막기", "F5"],
  ];
  const groups = KEY_GROUPS.filter(([g]) => g === "fixed" || items.some((it) => it.group === g));
  let tipsFn = null;
  let sel = items[0], armed = 0;   // armed: 자판 그림에서 눌러 둔 조합 키
  const note = el("span", { className: "knote" });
  const nav = el("div", { className: "knav" });
  const list = el("div", { className: "klist" });
  const board = el("div", { className: "kbd" });
  const keyEl = {};
  const keyBtn = ([code, label, w = 1]) => (keyEl[code] = el("button", { className: "k", textContent: label, tabIndex: -1, style: `flex-grow:${w};flex-basis:${w * 34}px` }));
  board.append(
    el("div", { className: "kmain" }, ...KB_ROWS.map((r) => el("div", { className: "krow" }, ...r.map(keyBtn)))),
    el("div", { className: "knavk" }, ...KB_NAV.map((r) => el("div", { className: "krow" }, ...r.map((k) => (k ? keyBtn(k) : el("span", { className: "k gap" })))))),
  );
  for (const [code, b] of Object.entries(keyEl)) b.dataset.code = code;
  const nameOf = (it) => (it.kind === "global" ? hotkeyName(hot[it.id]) : comboName(S.akeys[it.id]));
  const ctxIt = (it) => (it.kind === "global" ? "global" : ctxOf(it.id));
  const modCodes = (m) => [(m & 1) && ["ControlLeft", "ControlRight"], (m & 2) && ["AltLeft", "AltRight"], (m & 4) && ["ShiftLeft", "ShiftRight"], (m & 8) && ["MetaLeft"]].filter(Boolean).flat();
  const modBits = (m) => (m.includes("C") ? 1 : 0) | (m.includes("A") ? 2 : 0) | (m.includes("S") ? 4 : 0);
  /** 항목이 쓰는 키 코드들. 첫째가 본 키, 나머지는 조합 키. */
  const codesOf = (it) => {
    if (it.kind === "global") return [vkCode(hot[it.id] & 0xffff), ...modCodes(hot[it.id] >> 16)];
    const [m, code] = splitCombo(S.akeys[it.id]);
    return [code, ...modCodes(modBits(m))];
  };
  const HINT = {
    app: " Ctrl 또는 Alt와 함께 누르세요. (F1~F12는 단독 사용 가능)", doc: "", media: "", info: "", start: "", keys: " Ctrl 또는 Alt와 함께 누르세요.",
    find: " 글자를 입력하는 칸이라 Ctrl·Alt 조합, Enter, F 키를 쓸 수 있습니다.", region: " 글자를 고치는 칸이 있어 Ctrl·Alt 조합이나 F 키를 쓸 수 있습니다.",
    quick: "", circle: " Ctrl + Shift 또는 Ctrl + Alt와 함께 누르세요.",
  };
  const say = (t) => { note.textContent = t ?? `‘${sel.label}’에 사용할 키를 누르세요.` + (HINT[sel.kind === "global" ? sel.id : ctxIt(sel)] ?? "") + (sel.kind === "global" ? "" : " Esc는 자판 그림에서 누르면 지정됩니다."); };
  const rowFor = new Map(), headFor = {};
  const pick = (it, scroll = true) => { sel = it; armed = 0; paint(); say(); if (scroll) rowFor.get(it)?.scrollIntoView({ block: "nearest" }); };
  const build = () => {
    nav.replaceChildren(...groups.map(([g, name]) => el("button", { className: "kg", tabIndex: -1, onclick: () => { const it = items.find((x) => x.group === g); if (it) pick(it, false); headFor[g]?.scrollIntoView({ block: "start", behavior: "smooth" }); } }, name)));
    nav.querySelectorAll(".kg").forEach((b, i) => (b.dataset.g = groups[i][0]));
    list.replaceChildren(el("div", { className: "kcols" }, ...groups.map(([g, name, , desc]) => {
      const head = (headFor[g] = el("div", { className: "khead" }, el("h4", { textContent: name }), el("small", { textContent: desc })));
      const rows = g === "fixed"
        ? FIXED.map(([label, v]) => el("div", { className: "kline fixed" }, el("span", { textContent: label }), el("kbd", { textContent: typeof v === "function" ? v() : v })))
        : items.filter((it) => it.group === g).map((it) => {
          const r = el("button", { className: "kline", tabIndex: -1, onclick: () => pick(it, false) }, el("span", { textContent: it.label }), el("kbd"));
          rowFor.set(it, r); return r;
        });
      return el("section", { className: "ksec" }, head, ...rows);
    })));
  };
  const paint = () => {
    tipsFn?.();
    for (const [it, r] of rowFor) {
      r.classList.toggle("sel", it === sel);
      const k = r.querySelector("kbd"), v = nameOf(it);
      k.textContent = v;
      const def = it.kind === "global" ? HOT_DEF[it.id] === hot[it.id] : SHORTCUTS[it.id][2] === S.akeys[it.id];
      r.classList.toggle("changed", !def);
    }
    for (const b of nav.children) b.classList.toggle("on", b.dataset.g === sel.group);
    const mine = new Set(codesOf(sel)), c = ctxIt(sel);
    const used = new Map();
    for (const it of items) if (it !== sel && (it.kind === "global" ? c === "global" : ctxClash(ctxIt(it), c))) { const k = codesOf(it)[0]; used.set(k, used.has(k) ? used.get(k) + ", " + it.label : it.label); }
    for (const [code, b] of Object.entries(keyEl)) {
      const mod = codeMod(code);
      const ok = sel.kind === "global" ? (mod ? mod !== 8 : codeVk(code)) && code !== "Escape" : mod !== 8;
      b.className = "k" + (mine.has(code) ? " on" : "") + (used.has(code) && !mine.has(code) ? " used" : "") + (ok ? "" : " off") + (mod && (armed & mod) ? " held" : "");
      b.title = ""; b.dataset.tip = mine.has(code) ? sel.label : used.get(code) ?? ""; if (!b.dataset.tip) delete b.dataset.tip;
    }
  };
  const flash = (code, cls) => { const b = keyEl[code]; if (!b) return; b.classList.remove("hit", "bad"); void b.offsetWidth; b.classList.add(cls); };
  const bad = (code, msg) => { flash(code, "bad"); say(msg); };
  /** 조합을 이 항목에 쓸 수 있는지. 문제가 있으면 이유를 돌려준다. */
  const check = (it, combo) => {
    const c = ctxOf(it.id), [m, code] = splitCombo(combo);
    if (RESERVED_COMBO.includes(combo)) return `${comboName(combo)}: 시스템 단축키라 사용할 수 없습니다.`;
    if (code === "Escape" && c !== "find" && c !== "region") return "Esc는 닫기·전체 화면 끝내기에 쓰여 찾기 칸·서클 투 서치의 닫기에만 지정할 수 있습니다.";
    if (EXTRA_COMBO[combo] && EXTRA_COMBO[combo] !== it.id) return `${comboName(combo)}: ‘${SHORTCUTS[EXTRA_COMBO[combo]][1]}’의 보조 키라 사용할 수 없습니다.`;
    if ((c === "app" || c === "keys") && !/[CA]/.test(m) && !(c === "app" && /^F\d+$/.test(code))) return HINT[c].trim().replace("누르세요", "눌러야 합니다");
    if (c === "find" && yieldsToTyping(combo, $("findInput"))) return "찾기 칸에 글자를 입력할 때 쓰이는 키입니다. Ctrl·Alt 조합, Enter, F 키를 쓰세요.";
    if (c === "region" && yieldsToTyping(combo, $("regionText"))) return "결과 창의 글자 칸에서 쓰이는 키입니다. Ctrl·Alt 조합이나 F 키를 쓰세요.";
    const other = Object.keys(S.akeys).find((o) => o !== it.id && S.akeys[o] === combo && ctxClash(ctxOf(o), c));
    if (other) return `${comboName(combo)}: ‘${SHORTCUTS[other][1]}’(${KEY_GROUPS.find(([g]) => g === SHORTCUTS[other][0])[1]})에서 이미 사용 중입니다.`;
    return "";
  };
  /** 키 하나를 지금 고른 항목에 넣는다. mods: Ctrl 1, Alt 2, Shift 4, Win 8 */
  const assign = (code, mods) => {
    if (mods & 8) return bad(code, "Windows 키는 사용할 수 없습니다.");
    if (sel.kind === "combo") {
      const combo = ((mods & 1 ? "C" : "") + (mods & 2 ? "A" : "") + (mods & 4 ? "S" : "")).replace(/.+/, "$&-") + code;
      const why = check(sel, combo);
      if (why) return bad(code, why);
      S.akeys[sel.id] = combo; saveKeys();
    } else {
      const vk = codeVk(code);
      if (!vk) return bad(code, "사용할 수 없는 키입니다.");
      const key = vk | (mods << 16);
      if (sel.id === "circle" && (!(mods & 1) || !(mods & 6))) return bad(code, "Ctrl + Shift 또는 Ctrl + Alt와 함께 눌러야 합니다. (예: Ctrl + Shift + Space)");
      if (sel.id === "quick" && !mods && (/^(Key|Digit)/.test(code) || ["Enter", "Tab", "Backspace", "Delete", "Home", "End", "PageUp", "PageDown"].includes(code) || /^Arrow/.test(code))) return bad(code, "이 키를 단독으로 쓰면 파일 탐색기 사용에 방해가 됩니다. Ctrl과 함께 누르세요.");
      if (sel.id === "quick" && mods && !(mods & 1)) return bad(code, "조합 키를 쓰려면 Ctrl을 포함해야 합니다.");
      const other = items.find((o) => o.kind === "global" && o !== sel && hot[o.id] === key);
      if (other) return bad(code, `‘${other.label}’에서 이미 사용 중입니다.`);
      setHot(sel, key);
    }
    applyKeys(); armed = 0; paint(); flash(code, "hit"); say(`‘${sel.label}’ 단축키를 변경했습니다: ${nameOf(sel)}`);
  };
  const setHot = (it, key) => {
    const prev = hot[it.id]; hot[it.id] = key;
    return T.core.invoke("set_hotkey", { which: it.id, key }).catch((e) => { hot[it.id] = prev; paint(); say(String(e)); });
  };
  const resetOne = () => {
    if (sel.kind === "global") {
      const other = items.find((o) => o.kind === "global" && o !== sel && hot[o.id] === HOT_DEF[sel.id]);
      if (other) return say(`기본값이 ‘${other.label}’에서 사용 중이라 되돌릴 수 없습니다.`);
      setHot(sel, HOT_DEF[sel.id]);
    } else {
      const why = check(sel, SHORTCUTS[sel.id][2]);
      if (why) return say(`기본값으로 되돌릴 수 없습니다. ${why}`);
      S.akeys[sel.id] = SHORTCUTS[sel.id][2]; saveKeys();
    }
    applyKeys(); paint(); say(`‘${sel.label}’ 단축키를 기본값(${nameOf(sel)})으로 되돌렸습니다.`);
  };
  const resetAll = () => {
    for (const k of Object.keys(SHORTCUTS)) S.akeys[k] = SHORTCUTS[k][2];
    localStorage.removeItem("keys"); localStorage.removeItem("akeys");
    if (hot) {
      // 서로 겹치지 않게: 빠른 미리보기를 먼저 기본값으로, 그다음 서클 투 서치.
      hot.quick = HOT_DEF.quick; hot.circle = HOT_DEF.circle;
      T.core.invoke("set_hotkey", { which: "quick", key: hot.quick }).catch(() => {})
        .then(() => T.core.invoke("set_hotkey", { which: "circle", key: hot.circle })).catch((e) => say(`기본값으로 재설정할 수 없습니다. (${e})`));
    }
    applyKeys(); paint(); say("모든 단축키를 기본값으로 재설정했습니다.");
  };
  /** 설정 창 자체의 단축키 */
  const move = (d) => { const i = items.indexOf(sel); pick(items[(i + d + items.length) % items.length]); };
  const moveGroup = (d) => {
    const gs = groups.map(([g]) => g).filter((g) => items.some((it) => it.group === g));
    const g = gs[(gs.indexOf(sel.group) + d + gs.length) % gs.length];
    pick(items.find((it) => it.group === g), false); headFor[g]?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  const OWN = { kPrev: () => move(-1), kNext: () => move(1), kPrevGroup: () => moveGroup(-1), kNextGroup: () => moveGroup(1), kReset: resetOne, kResetAll: resetAll };
  board.onclick = (e) => {
    const code = e.target.closest(".k")?.dataset.code; if (!code) return;
    const mod = codeMod(code);
    if (mod) { armed ^= mod; paint(); return say("함께 사용할 키를 누르세요."); }
    assign(code, armed);
  };
  const down = (e) => {
    if (e.key === "Escape" || !e.code) return;
    e.preventDefault(); e.stopPropagation();
    keyEl[e.code]?.classList.add("held");
    if (codeMod(e.code) || e.repeat && !/^Arrow/.test(e.code)) return;
    const own = idFor(comboOf(e), ["keys"]);
    if (own) return OWN[own]();
    assign(e.code, (e.ctrlKey ? 1 : 0) | (e.altKey ? 2 : 0) | (e.shiftKey ? 4 : 0) | (e.metaKey ? 8 : 0));
  };
  const up = (e) => { if (e.key !== "Escape") e.preventDefault(); const b = keyEl[e.code]; if (b && !(codeMod(e.code) & armed)) b.classList.remove("held"); };
  const one = el("button", { className: "tb", textContent: "이 항목 기본값", onclick: resetOne });
  const all = el("button", { className: "tb", textContent: "모두 기본값", onclick: resetAll });
  window.addEventListener("keydown", down, true); window.addEventListener("keyup", up, true);
  dlg.classList.add("wide", "keys");
  T?.core.invoke("hotkeys_pause", { on: true });
  build(); paint(); say();
  tipsFn = () => { one.title = `고른 항목만 기본값으로 (${comboName(S.akeys.kReset)})`; all.title = `모든 단축키를 기본값으로 (${comboName(S.akeys.kResetAll)})`; };
  tipsFn();
  await dialog({ title: "단축키", body: [el("div", { className: "kpanes" }, nav, list), board, el("div", { className: "krowend" }, note, el("div", { className: "kbtns" }, one, all))], buttons: [{ label: "닫기", accent: true, value: true }] });
  window.removeEventListener("keydown", down, true); window.removeEventListener("keyup", up, true);
  dlg.classList.remove("wide", "keys");
  T?.core.invoke("hotkeys_pause", { on: false });
}

/** 문서 칸(iframe) 안에서도 Ctrl+휠로 확대·축소한다(휠은 칸 안으로 가서 바깥에서는 못 받는다). */
function frameWheel() {
  touch.frame(frame.contentWindow);
  frame.contentWindow?.addEventListener("wheel", (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setZoom(S.zoom * Math.exp(-clamp(e.deltaY, -200, 200) * 0.0015), { fx: e.clientX, fy: e.clientY });
  }, { passive: false });
}
viewer.addEventListener("wheel", (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  setZoom(S.zoom * Math.exp(-clamp(e.deltaY, -200, 200) * 0.0015), { x: e.clientX, y: e.clientY });
}, { passive: false });
let scrollRaf = 0;
viewer.addEventListener("scroll", () => { if (S.kind === "pdf") keepPos(); scrollRaf ||= requestAnimationFrame(() => { scrollRaf = 0; updateCurrent(); }); });
window.addEventListener("resize", placeIndicator);

let isFull = false;
/** 전체 화면을 켜고 끈다(값을 안 주면 반대로). */
async function setFull(on = !isFull) {
  isFull = on; document.body.classList.toggle("full", on);
  try { await T?.window.getCurrentWindow().setFullscreen(on); } catch {}
  if (!T) { try { on ? await document.documentElement.requestFullscreen() : await document.exitFullscreen(); } catch {} }
  if (on) toast("전체 화면을 끝내려면 Esc를 누르세요.", 2500);
}
/** 메인 화면으로: 빠른 미리보기에서는 뷰어 창으로 열고, 전체 화면에서는 보통 창으로 돌아간다. */
async function toMain() {
  if (PEEK) return editInMain();
  if (isFull) return setFull(false);
  // 메인 창에서는 시작 화면(최근 항목)으로 돌아간다.
  if (!S.kind && $("info").hidden) return;
  if (!(await confirmDiscard())) return;
  openSeq++; resetDoc(null, "", null); showRecent();
}
function closeWindow() {
  if (PEEK) return T?.core.invoke("peek_hide");
  if (isFull) setFull(false);
  T?.window.getCurrentWindow().close().catch(() => {});
}
function editInMain() { if (T && S.path) { reportPos(true); T.core.invoke("open_in_main", { path: S.path }); } }

/** 도구 옵션(굵기·색) 단축키: 옵션 창이 보일 때만 */
function toolSize(i) {
  const c = S.cfg[S.tool]; if (!c || $("opts").hidden || (S.tool === "eraser" && c.mode !== "pixel")) return;
  c.width = SIZES[S.tool][i]; saveCfg(); showOpts();
}
function toolColor(d) {
  const c = S.cfg[S.tool]; if (!c?.color || $("opts").hidden) return;
  const i = COLORS.indexOf(c.color);
  c.color = COLORS[(i < 0 ? 0 : i + d + COLORS.length) % COLORS.length]; saveCfg(); showOpts();
}
const gotoPage = (i) => { if (S.pages.length) scrollToPage(clamp(i, 0, S.pages.length - 1)); };
/** 다음·이전 쪽. 확대해서 쪽이 화면보다 길면 먼저 한 화면씩 넘긴다. 쪽이 없으면 false(키를 막지 않음). */
function pageStep(d) {
  if (!S.pages.length) return false;
  const p = S.pages[S.current], top = viewer.scrollTop, h = viewer.clientHeight;
  const pt = p.el.offsetTop, pb = pt + p.el.offsetHeight;
  if (p.el.offsetHeight > h && (d > 0 ? top + h < pb - 4 : top > pt + 4)) { viewer.scrollBy({ top: d * h * 0.9 }); return; }
  gotoPage(S.current + d);
}
const clickIf = (id) => { const b = $(id); if (b && !b.hidden && !b.closest("[hidden]")) b.click(); };
/** 상황별 단축키가 하는 일 */
const RUN = {
  size1: () => toolSize(0), size2: () => toolSize(1), size3: () => toolSize(2), colorPrev: () => toolColor(-1), colorNext: () => toolColor(1),
  eraseMode: () => { S.cfg.eraser.mode = S.cfg.eraser.mode === "pixel" ? "stroke" : "pixel"; localStorage.setItem("eraser", S.cfg.eraser.mode); if (S.tool !== "eraser") setTool("eraser"); else showOpts(); toast(S.cfg.eraser.mode === "pixel" ? "지우개: 픽셀(문지른 부분만)" : "지우개: 획(통째로)", 1200); },
  selDel: deleteSel, selCopy: copySel,
  pageRotR: () => (S.pages.length && !PEEK ? void rotatePage(S.pages[S.current], 90) : false), pageRotL: () => (S.pages.length && !PEEK ? void rotatePage(S.pages[S.current], 270) : false),
  pagePrev: () => pageStep(-1), pageNext: () => pageStep(1),
  pageFirst: () => (S.pages.length ? gotoPage(0) : false), pageLast: () => (S.pages.length ? gotoPage(S.pages.length - 1) : false),
  findEnter: () => (S.kind === "html" ? gotoHit(1) : gotoHit(S.hitIdx + 1)), findBack: () => (S.kind === "html" ? gotoHit(-1) : gotoHit(S.hitIdx - 1)), findClose: () => toggleFind(false),
  rWeb: () => clickIf("regionWeb"), rLens: () => clickIf("regionLens"), rTr: () => clickIf("regionTr"), rCopy: () => clickIf("regionCopy"), rClose: closeRegion,
  iOpen: () => clickIf("infoOpen"), iReveal: () => clickIf("infoReveal"),
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => ["recent" + n, () => { const p = recentList()[n - 1]; if (p && T && !PEEK) openPath(p); }])),
};
for (const t of Object.keys(TOOL_LABEL)) RUN[t] = () => pickTool(t);

// ───────── 이미지 복사(Ctrl+C) ─────────
/** 지금 동영상 장면을 PNG로. 화면에서 바로 꺼내고, 안 되면(다른 출처) 앱에 든 FFmpeg로 뽑는다. */
async function frameBlob() {
  try {
    const c = document.createElement("canvas");
    c.width = video.videoWidth; c.height = video.videoHeight;
    c.getContext("2d").drawImage(video, 0, 0);
    const b = await new Promise((r) => c.toBlob(r, "image/png"));
    if (b) return b;
  } catch {}
  if (!T || !S.path) throw new Error("이 장면은 꺼낼 수 없습니다");
  const bytes = await T.core.invoke("media_frame_png", { path: S.path, t: video.currentTime });
  return new Blob([bytes], { type: "image/png" });
}
/** 지금 보이는 쪽(펜·형광펜 포함)을 PNG로. 그림 파일은 원래 해상도로. */
async function pageBlob(p) {
  const k = p.bitmap ? (p.bitmap.width || p.w) / p.w : 2;
  const { cv } = await renderFull(p, k, { white: true, annots: true });
  return await new Promise((r, j) => cv.toBlob((b) => (b ? r(b) : j(new Error("그림을 만들지 못했습니다"))), "image/png"));
}
/** Ctrl+C: 고른 글자가 없으면 지금 보는 그림·쪽·동영상 장면을 이미지로 복사한다. 처리했으면 true. */
function copyImage(e) {
  const ae = document.activeElement;
  if (ae && (/^(INPUT|TEXTAREA)$/.test(ae.tagName) || ae.isContentEditable)) return false;
  const sel = window.getSelection();
  if (sel && !sel.isCollapsed && sel.toString().trim()) return false;   // 고른 글자는 글자로 복사
  let make = null, what = "";
  if (S.kind === "media" && video.videoWidth && !$("media").classList.contains("audio")) { make = frameBlob(); what = `${fmtTime(video.currentTime)} 장면`; }
  else if (S.pages.length && S.pages[S.current]) {
    const p = S.pages[S.current];
    make = pageBlob(p); what = S.kind === "image" || p.bitmap ? "그림" : `${S.current + 1}쪽`;
  }
  if (!make) return false;
  e.preventDefault();
  make.catch(() => {});
  const done = () => toast(`${what}을 이미지로 복사했습니다. 다른 곳에 Ctrl+V로 붙여 넣으세요.`, 2600);
  const fail = (err) => toast(`이미지를 복사할 수 없습니다. (${err?.message ?? err})`, 4000);
  let p;
  try { p = navigator.clipboard.write([new ClipboardItem({ "image/png": make })]); }   // 만드는 동안 기다리게 바로 맡긴다
  catch { p = make.then((b) => navigator.clipboard.write([new ClipboardItem({ "image/png": b })])); }
  p.then(done, (err) => make.then((b) => navigator.clipboard.write([new ClipboardItem({ "image/png": b })])).then(done, fail));
  return true;
}
function onKey(e) {
  if (e.key === "F5" || (e.key === "BrowserRefresh")) return e.preventDefault();   // 새로 고침하면 표시가 사라진다
  if ($("dlg").open) return;
  const ae = document.activeElement;
  const inMemo = ae?.id === "memoEd";
  const typing = inMemo || (/^(INPUT|TEXTAREA)$/.test(ae?.tagName) && ae.type !== "range" && !ae.readOnly);
  const combo = comboOf(e);
  if (!combo) return;
  if (S.docEdit && e.target?.ownerDocument === frame.contentDocument) {
    // 문서 내용을 고치는 중: 글자 입력과 편집 키(실행 취소·Ctrl+←→ 등)는 문서 칸에 맡기고, 저장·찾기 같은 앱 단축키만 받는다.
    const a = EXTRA_COMBO[combo] ?? idFor(combo, ["app"]);
    if (!a || ["undo", "redo", "filePrev", "fileNext"].includes(a)) { if (BROWSER_COMBO.includes(combo)) e.preventDefault(); return; }
  }
  // 웹 화면의 기본 단축키(새로 고침·찾기·인쇄 등)는 단축키를 바꿨더라도 항상 막는다. 새로 고침되면 편집 내용이 사라진다.
  const deco = inMemo && /^C-Key[BIU]$/.test(combo);   // 메모장의 굵게·기울임·밑줄
  if (BROWSER_COMBO.includes(combo) && !deco) e.preventDefault();
  if (e.isComposing || deco) return;   // 한글 조합 중
  const act = EXTRA_COMBO[combo] ?? idFor(combo, ["app"]);
  if (act) {
    const has = S.kind && S.kind !== "media", paged = S.pages.length > 0, edit = act === "undo" || act === "redo";
    if ((edit || act === "filePrev" || act === "fileNext") && typing) return;   // 글자 칸 안에서는 칸의 실행 취소·낱말 건너뛰기가 먼저
    e.preventDefault();
    if (inMemo && act === "save") return void memo.flush().then(() => toast("메모는 저절로 저장됩니다.", 1600));   // 문서가 아니라 메모를 쓰는 중이다
    const findStep = (d) => { if ($("find").hidden) toggleFind(true); else RUN[d > 0 ? "findEnter" : "findBack"](); };
    const run = {
      keys: [!PEEK, keySettings], open: [!PEEK, pickAndOpen], save: [(paged || !!S.docEdit) && !PEEK, () => save()], download: [!!S.kind, () => showDown()], find: [has, () => toggleFind(true)], print: [has, printDoc], ocr: [paged && !PEEK, ocrAll],
      findNext: [has, () => findStep(1)], findPrev: [has, () => findStep(-1)],
      goto: [S.pages.length > 1, askPage], filePrev: [!PEEK, () => stepFile(-1)], fileNext: [!PEEK, () => stepFile(1)],
      side: [paged, () => $("btnSide").click()], undo: [(paged || !!S.docEdit) && !PEEK, undo], redo: [(paged || !!S.docEdit) && !PEEK, redo],
      zoomIn: [has, () => setZoom(S.zoom * 1.2)], zoomOut: [has, () => setZoom(S.zoom / 1.2)], fit: [has, () => setZoom(fitZoom())], actual: [has, () => setZoom(1)],
      full: [!PEEK, () => setFull()], memo: [!PEEK, () => memo.open()], memoAdd: [!PEEK, () => memo.add()], main: [true, toMain], close: [true, closeWindow],
    }[act];
    if (run?.[0]) run[1]();
    return;
  }
  if (e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && e.code === "KeyC" && copyImage(e)) return;
  const field = typing && (ae === $("findInput") || ae === $("regionText"));
  if (typing && !field) return;   // 글자 상자(텍스트 도구 등)에 입력 중
  // 초점이 단추에 있으면 Enter·Space는 그 단추를 누른다.
  if (ae?.tagName === "BUTTON" && (combo === "Enter" || combo === "Space") && ae.closest("#info, #find, #region, #recent, #memo, #downMenu")) return;
  let ctxs = activeCtx();
  if (PEEK) {
    // 빠른 미리보기: 찾기 칸·결과 창이 열려 있지 않을 때 Space·Esc는 닫기, Enter는 메인 창
    const open = ctxs.includes("find") || ctxs.includes("region");
    if (!open && (combo === "Space" || combo === "Escape")) { e.preventDefault(); return T?.core.invoke("peek_hide"); }
    if (!open && combo === "Enter") { e.preventDefault(); return editInMain(); }
    ctxs = ctxs.filter((c) => c === "media" || c === "find" || c === "region");
  }
  const id = idFor(combo, ctxs);
  if (id && !(typing && yieldsToTyping(combo, ae))) {
    if ((RUN[id] ?? MEDIA_RUN[id])?.() !== false) e.preventDefault();
    return;
  }
  if (combo === "Escape" && !$("pRates").hidden) return ($("pRates").hidden = true);
  if (combo === "Escape" && S.sel) return dropSel();
  if (combo === "Escape" && isFull) return setFull(false);
}
window.addEventListener("keydown", onKey);

// ───────────────────────── 쪽의 글자(찾기·영역 검색·글자 인식 공용) ─────────────────────────
/** 쪽의 글자 조각 목록. 좌표는 화면 기준 쪽 단위(왼쪽 위 원점). pdf 조각은 회전 계산용 원래 좌표도 갖는다. */
async function pageText(p) {
  if (p.text) return p.text;
  if (p.bitmap) return [];
  await ensurePage(p);
  const tc = await p.pdfPage.getTextContent();
  return (p.text = tc.items.filter((it) => it.str.trim()).map((it) => {
    const h = it.height || Math.hypot(it.transform[2], it.transform[3]);
    const [a, b, c, d, x, y] = it.transform, n = Math.hypot(a, b) || 1, m = Math.hypot(c, d) || 1;
    const pdf = { x, y, w: it.width, h, u: [a / n, b / n], v: [c / m, d / m] };   // u: 글이 나아가는 쪽, v: 글자 위쪽
    const [ma, mb, mc, md] = p.vp.transform, dx = ma * pdf.u[0] + mc * pdf.u[1], dy = mb * pdf.u[0] + md * pdf.u[1];   // 화면에서 글이 나아가는 쪽
    const lean = Math.abs(dy) < 0.05 * Math.abs(dx) ? (dx > 0 ? "" : "turn") : Math.abs(dx) < 0.05 * Math.abs(dy) ? "turn" : "skew";
    return { t: it.str, s: it.str.toLowerCase(), pdf, lean, ...partRect(p, { pdf }, 0, 1) };
  }));
}
/** 글자 조각의 앞에서 f0~f1 비율 구간이 차지하는 네모. */
function partRect(p, it, f0, f1) {
  if (!it.pdf) return { x: it.x + it.w * f0, y: it.y, w: it.w * (f1 - f0), h: it.h };
  const { x, y, w, h, u, v } = it.pdf, X = [], Y = [];
  for (const f of [f0, f1]) for (const g of [-0.22, 0.88]) { const [a, b] = p.vp.convertToViewportPoint(x + u[0] * w * f + v[0] * h * g, y + u[1] * w * f + v[1] * h * g); X.push(a); Y.push(b); }
  const l = Math.min(...X), t = Math.min(...Y);
  return { x: l, y: t, w: Math.max(...X) - l, h: Math.max(...Y) - t };
}

// ───────────────────────── 글자 인식 ─────────────────────────
let ocrRun = null;   // 진행 중인 글자 인식 { token, stop, at }
async function ocrAll(auto = false) {
  if (!S.pages.length) return;
  if (ocrRun && ocrRun.token === S.docToken) {
    if (auto) return;
    if (performance.now() - ocrRun.at < 600) return;   // 두 번 누르기(더블 클릭)로 바로 멈추지 않게
    ocrRun.stop = true; return toast("텍스트 인식을 중단하는 중…");
  }
  const run = (ocrRun = { token: S.docToken, stop: false, at: performance.now() });
  const token = S.docToken;
  try {
    // 원래 글자가 들어 있는 쪽은 건너뛴다. 이미 인식한 쪽은 다시 누르면 새로 읽는다.
    const targets = [];
    for (const p of S.pages) if (p.ocr || !(await pageText(p)).length) targets.push(p);
    if (token !== S.docToken) return;
    if (!targets.length) return auto || toast("이미 텍스트가 포함된 문서입니다.", 4500);
    const { recognize } = await import("./ocr.js");
    let found = 0, engine = "";
    for (const [n, p] of targets.entries()) {
      if (targets.length > 1 || !auto) toast(`텍스트 인식 중… ${n + 1} / ${targets.length}${auto ? "" : " (Ctrl+R을 다시 누르면 중단)"}`, 0);
      const rot = p.rot, { cv, k } = await renderFull(p, 3, { white: true });
      const r = await recognize(cv);
      if (token !== S.docToken) return;
      if (rot !== p.rot && !run.stop) { targets.push(p); continue; }   // 읽는 사이에 쪽을 돌렸다: 다시 읽는다
      if (run.stop) { toast(`텍스트 인식을 중단했습니다. (${n} / ${targets.length}페이지 완료)`); return; }
      engine = r.engine;
      p.text = r.words.map((w) => ({ t: w.text, s: w.text.toLowerCase(), x: w.x / k, y: w.y / k, w: w.w / k, h: w.h / k, q: w.q && { x: w.q.x / k, y: w.q.y / k, w: w.q.w / k, h: w.q.h / k, a: w.q.a } }));
      p.ocr = true; p.index = null; found += r.words.length;
      p.tl?.remove(); p.tl = null;
      if (p.visible) buildTextLayer(p);
    }
    if (!auto || targets.length > 1) toast(found ? `텍스트 인식을 완료했습니다.${engine === "tesseract" ? " (기본 인식 엔진 사용)" : ""}` : "텍스트를 찾을 수 없습니다.", 4500);
    if (!$("find").hidden) runFind();
  } catch (e) {
    if (token === S.docToken && !auto) toast(`텍스트를 인식할 수 없습니다. (${e?.message ?? e})`);
  } finally {
    if (ocrRun === run) ocrRun = null;
    if (auto && /^텍스트 인식 중/.test($("toast").textContent) && token === S.docToken) $("toast").hidden = true;
  }
}

// ───────────────────────── 영역 검색 ─────────────────────────
let regionPage = null;
/** 지금 고른 곳을 그림으로 잘라 낸다. */
async function cropRegion() {
  const p = regionPage, r = p.rect;
  const { cv, k } = await renderFull(p, 3, { white: true, annots: true });
  const crop = el("canvas", { width: Math.max(1, Math.round(r.w * k)), height: Math.max(1, Math.round(r.h * k)) });
  crop.getContext("2d").drawImage(cv, -Math.round(r.x * k), -Math.round(r.y * k));
  return crop;
}
/** 누른 자리의 글자(같은 줄의 조각들)를 골라 검색한다. */
async function tapRegion(p, q) {
  const items = await pageText(p);
  const hit = items.find((it) => it.lean !== "skew" && q[0] >= it.x - 2 && q[0] <= it.x + it.w + 2 && q[1] >= it.y - 2 && q[1] <= it.y + it.h + 2);
  if (!hit) { drawOverlay(p); return toast(items.length ? "글자를 누르거나 찾을 부분을 동그라미로 그리세요." : "찾을 부분을 동그라미로 그리세요."); }
  const pick = [hit];   // PDF는 그 글자 조각, 사진은 인식한 낱말 하나
  const m = 2;
  const x = Math.min(...pick.map((i) => i.x)) - m, y = Math.min(...pick.map((i) => i.y)) - m;
  p.rect = { x, y, w: Math.max(...pick.map((i) => i.x + i.w)) + m - x, h: Math.max(...pick.map((i) => i.y + i.h)) + m - y };
  drawOverlay(p); readRegion(p);
}
function closeRegion() {
  $("region").hidden = true;
  if (regionPage) { regionPage.rect = null; drawOverlay(regionPage); regionPage = null; }
}
async function readRegion(p) {
  regionPage = p;
  const r = p.rect, box = $("region"), ta = $("regionText");
  closePopups("region");
  const pr = p.el.getBoundingClientRect(), br = $("body").getBoundingClientRect();
  box.hidden = false;
  box.style.left = clamp(pr.left - br.left + r.x * scale(), 10, Math.max(10, (memo.isOpen ? $("memo").getBoundingClientRect().left - br.left : br.width) - 392)) + "px";
  const below = pr.top - br.top + (r.y + r.h) * scale() + 14;
  box.style.top = (below + 230 < br.height ? below : clamp(pr.top - br.top + r.y * scale() - 244, 76, br.height - 240)) + "px";
  $("regionLens").classList.remove("main"); $("regionWeb").classList.remove("main");
  ta.value = "인식 중…";
  const token = S.docToken;
  let text = "";
  try {
    const inside = (await pageText(p)).filter((it) => {
      const cx = it.x + it.w / 2, cy = it.y + it.h / 2;
      return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
    });
    if (inside.length) {
      inside.sort((a, b) => a.y - b.y || a.x - b.x);
      const lines = [];
      for (const it of inside) {
        const last = lines[lines.length - 1];
        if (last && Math.abs(it.y - last.y) < Math.max(it.h, last.h) * 0.6) last.items.push(it);
        else lines.push({ y: it.y, h: it.h, items: [it] });
      }
      text = lines.map((l) => l.items.sort((a, b) => a.x - b.x).map((it) => it.t).join(" ")).join("\n");
    } else {
      text = (await (await import("./ocr.js")).recognize(await cropRegion())).text;
    }
  } catch (e) { text = ""; toast(`텍스트를 인식할 수 없습니다. (${e?.message ?? e})`); }
  if (token !== S.docToken || regionPage !== p) return;
  ta.value = text.replace(/[ \t]+/g, " ").trim();
  ta.placeholder = "글자가 없습니다. 이미지로 검색해 보세요.";
  (ta.value ? $("regionWeb") : $("regionLens")).classList.add("main");
  ta.focus(); ta.select();
}
const regionValue = () => { const ta = $("regionText"); return (ta.selectionEnd > ta.selectionStart ? ta.value.slice(ta.selectionStart, ta.selectionEnd) : ta.value).trim(); };
$("regionCopy").onclick = async () => {
  try { await navigator.clipboard.writeText(regionValue()); toast("복사됨"); }
  catch { $("regionText").select(); document.execCommand("copy"); toast("복사됨"); }
};
$("regionWeb").onclick = () => regionValue() && openExternal("https://www.google.com/search?q=" + encodeURIComponent(regionValue()));
$("regionTr").onclick = () => regionValue() && openExternal("https://translate.google.com/?sl=auto&tl=ko&op=translate&text=" + encodeURIComponent(regionValue()));
$("regionLens").onclick = async () => {
  if (!regionPage?.rect) return;
  try {
    const cv = await cropRegion();
    const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
    try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); } catch {}
    if (T) {
      const b64 = cv.toDataURL("image/png").split(",")[1];
      await T.core.invoke("lens_search", { pngBase64: b64 });
      toast("Google 렌즈에서 검색합니다. 결과가 안 뜨면 렌즈에서 Ctrl+V로 붙여 넣으세요.", 6000);
    } else {
      openExternal("https://lens.google.com/");
      toast("이미지를 복사했습니다. Google 렌즈에서 Ctrl+V로 붙여 넣으세요.", 8000);
    }
  } catch (e) { toast(`이미지로 검색할 수 없습니다. (${e?.message ?? e})`); }
};
$("regionClose").onclick = closeRegion;

// ───────────────────────── 찾기 ─────────────────────────
function toggleFind(on) {
  if (!S.kind || S.kind === "media") return;
  if (on) closePopups("find");
  $("find").hidden = !on;
  if (!on) showOpts();
  if (on) { $("findInput").focus(); $("findInput").select(); if ($("findInput").value) runFind(); }
  else { $("findInput").blur(); clearHits(); }
}
function clearHits() {
  S.findToken++;
  S.hits = []; S.hitIdx = -1;
  for (const p of S.pages) if (p.hits.length) { p.hits = []; drawOverlay(p); }
  $("findCount").textContent = "";
}
/** 쪽의 글자를 빈칸 없이 이어 붙인 문자열과, 각 글자가 어느 조각의 몇 번째인지의 표. */
async function pageIndex(p) {
  const items = await pageText(p);
  if (p.index?.items === items) return p.index;
  let str = ""; const map = [];
  items.forEach((it, n) => { for (let i = 0; i < it.s.length; i++) if (/\S/.test(it.s[i])) { str += it.s[i]; map.push([n, i]); } });
  return (p.index = { items, str, map });
}
async function runFind() {
  clearHits();
  const q = $("findInput").value.toLowerCase().replace(/\s+/g, "");
  if (!q || S.kind === "html") return;
  const token = S.findToken;
  const hits = [];
  let blank = 0;
  for (const p of S.pages) {
    const { items, str, map } = await pageIndex(p);
    if (token !== S.findToken) return;
    if (!items.length && !p.ocr) blank++;
    for (let at = str.indexOf(q); at >= 0; at = str.indexOf(q, at + q.length)) {
      // 찾은 구간을 조각별로 나눠 네모를 만든다. 같은 group이 한 건이다.
      const group = {};
      let first = true;
      for (let c = at; c < at + q.length; ) {
        const [n, i0] = map[c];
        let i1 = i0;
        while (c + 1 < at + q.length && map[c + 1][0] === n) { c++; i1 = map[c][1]; }
        c++;
        const it = items[n];
        const hit = { p, group, first, ...partRect(p, it, i0 / it.s.length, (i1 + 1) / it.s.length) };
        p.hits.push(hit); if (first) hits.push(hit);
        first = false;
      }
    }
  }
  S.hits = hits;
  if (blank && !ocrRun && !S.ocrAuto) { S.ocrAuto = true; ocrAll(true); }   // 스캔 페이지는 자동으로 인식해 함께 찾는다(끝나면 다시 찾는다)
  if (!hits.length) { $("findCount").textContent = "결과 없음"; return; }
  const first = hits.findIndex((h) => h.p.i >= S.current);
  gotoHit(first < 0 ? 0 : first);
  for (const p of S.pages) if (p.hits.length) drawOverlay(p);
}
function gotoHit(i) {
  if (S.kind === "html") {
    const q = $("findInput").value.trim();
    if (!q || !frame.contentWindow.find(q, false, i < 0, true)) { $("findCount").textContent = q ? "결과 없음" : ""; S.hf = null; return; }
    // 몇 번째인지: 문서 글자에서 모두 세고, 앞뒤로 갈 때마다 하나씩 옮긴다.
    const body = (frame.contentDocument.body.innerText || "").toLowerCase(), ql = q.toLowerCase();
    let total = 0;
    for (let at = body.indexOf(ql); at >= 0; at = body.indexOf(ql, at + ql.length)) total++;
    total = Math.max(total, 1);
    if (!S.hf || S.hf.q !== q) S.hf = { q, n: i < 0 ? total : 1 };
    else S.hf.n = i < 0 ? ((S.hf.n - 2 + total) % total) + 1 : (S.hf.n % total) + 1;
    $("findCount").textContent = `${S.hf.n} / ${total}`;
    return;
  }
  if (!S.hits.length) return;
  const prev = S.hits[S.hitIdx];
  S.hitIdx = (i + S.hits.length) % S.hits.length;
  const h = S.hits[S.hitIdx];
  $("findCount").textContent = `${S.hitIdx + 1} / ${S.hits.length}`;
  const top = h.p.el.offsetTop + h.y * scale();
  if (top < viewer.scrollTop + 40 || top > viewer.scrollTop + viewer.clientHeight - 80) viewer.scrollTop = top - viewer.clientHeight / 3;
  const left = h.p.el.offsetLeft + h.x * scale();
  if (left < viewer.scrollLeft || left > viewer.scrollLeft + viewer.clientWidth - 60) viewer.scrollLeft = left - viewer.clientWidth / 3;
  if (prev && prev.p !== h.p) drawOverlay(prev.p);
  drawOverlay(h.p);
}
let findTimer;
$("findInput").addEventListener("input", () => { clearTimeout(findTimer); findTimer = setTimeout(runFind, 180); });
$("findNext").onclick = () => (S.kind === "html" ? gotoHit(1) : gotoHit(S.hitIdx + 1));
$("findPrev").onclick = () => (S.kind === "html" ? gotoHit(-1) : gotoHit(S.hitIdx - 1));
$("findClose").onclick = () => toggleFind(false);

// ───────────────────────── 저장 ─────────────────────────
const canvasBytes = (cv, type = "image/png", q) => new Promise((res, rej) => cv.toBlob(async (b) => (b ? res(new Uint8Array(await b.arrayBuffer())) : rej(new Error("이미지를 만들 수 없습니다."))), type, q));

/** 표시와 쪽 바꾸기를 입힌 결과 파일을 만든다. PDF는 원래 쪽 위에 표시만 덧그린다(글자는 그대로 남는다). */
async function buildOutput(pages = S.pages) {
  if (S.kind === "image" && !S.converted && pages.length === 1 && pages[0].bitmap) {
    const p = S.pages[0], cv = el("canvas", { width: p.bitmap.width, height: p.bitmap.height });
    const ctx = cv.getContext("2d");
    ctx.drawImage(p.bitmap, 0, 0);
    drawAnnots(ctx, p.annots, BASE);
    return { bytes: await canvasBytes(cv), ext: "png" };
  }
  // 글자가 인식으로 얻은 것인 쪽(스캔)은 원래 글이 그림 속에 있다: 그림째 새로 만든다
  const flat = new Set(pages.filter((p) => p.d && p.annots.some((a) => a.cover && (p.ocr || a.scan))));
  let r = await composePdf(pages, flat);
  if (pages.some((p) => p.d && !flat.has(p) && p.annots.some((a) => a.cover))) {
    // 다른 글자까지 달라졌거나 원래 글자가 남은 쪽도 새로 만든다
    const more = await checkEdits(r, pages, flat);
    if (more.size) { more.forEach((p) => flat.add(p)); r = await composePdf(pages, flat); }
  }
  const notes = [];
  if (r.raster) notes.push(r.open.has("shut") ? "만든 사람이 편집을 막아 둔 PDF라 쪽을 그림으로 저장했습니다." : "구조를 고칠 수 없는 PDF라 쪽을 그림으로 저장했습니다.");
  if (r.open.has("key")) notes.push("저장한 파일에는 암호가 걸려 있지 않습니다.");
  if (r.open.has("sign")) notes.push("원본의 전자서명은 저장한 파일에서 효력이 없습니다.");
  if (r.files) notes.push(`첨부 파일 ${r.files}개는 고치지 않고 그대로 담았습니다.`);
  if (flat.size && !r.raster) notes.push(`${flat.size > 1 ? flat.size + "쪽은" : "고친 쪽은"} 원래 글자가 파일에 남지 않도록 쪽 그림을 새로 만들었습니다.`);
  if (r.scrubbed) notes.push(`옛 글을 옮겨 적은 메모 ${r.scrubbed}개에서 그 글을 지웠습니다.`);
  if (r.links) notes.push(`고친 글에 걸려 있던 링크 ${r.links}개를 뺐습니다.`);
  if (r.info) notes.push("문서 정보에서 옛 글이 든 항목을 지웠습니다.");
  if (r.near) notes.push(`고치기 전 글과 겹치는 말이 있는 메모·책갈피·문서 정보 ${r.near}개는 그대로 두었습니다. 확인하세요.`);
  return { bytes: r.bytes, ext: "pdf", note: notes.join(" ") };
}
/** 쪽에 고친 글이 덮는 자리들을 PDF 좌표 네모로 */
const coverBoxes = (p) => p.annots.filter((a) => a.cover).map(({ cover: q }) => { const [a, b] = p.vp.convertToPdfPoint(q.x, q.y), [c, d] = p.vp.convertToPdfPoint(q.x + q.w, q.y + q.h); return [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]; });
/** 쪽들을 PDF로 엮는다. flat: 보이는 모습 그대로 그림 한 장으로 새로 만들 쪽(엮다가 필요하면 더한다) */
async function composePdf(pages, flat) {
  const L = window.PDFLib, { PDFDocument, PDFName, degrees, rgb } = L;
  const { stripText, plantText, sweep, emptyPage, slim, bringPages, dropPages, traces, scrubNotes, scrubDoc, dropXfa, attached, signed, untwin, relabel } = await import("./pdftext.js");
  const open = new Set();   // 알릴 것: key 암호가 있었다, shut 편집을 막아 두었다, sign 서명이 있었다
  const libs = new Map();   // 연 PDF → pdf-lib 문서(고칠 수 없으면 null)
  for (const p of pages) if (p.d && !libs.has(p.d)) {
    const src = p.d === S.doc ? S.bytes : p.d.srcBytes;
    let l = null;
    try { l = await PDFDocument.load(src); untwin(L, l); l.getPages(); }
    catch {
      l = null;
      const key = await p.d.getMetadata().then((m) => m.info.EncryptFilterName, () => null);
      if (key) { open.add("key"); const { openLocked, Shut } = await import("./pdfkey.js"); try { l = await openLocked(L, src, p.d.word); untwin(L, l); l.getPages(); } catch (x) { l = null; if (x instanceof Shut) open.add("shut"); } }
    }
    if (l && signed(L, l)) open.add("sign");
    libs.set(p.d, l);
  }
  // 원래 문서를 바탕으로 쪽만 갈아 끼운다(목차·링크·양식이 남는다). 몇 쪽만 따로 저장할 때는 새 문서에 담는다.
  const main = pages === S.pages && S.doc && pages.some((p) => p.d === S.doc) ? libs.get(S.doc) : null;
  const same = main && pages.length === main.getPageCount() && pages.every((p, i) => p.d === S.doc && p.no === i);
  const out = main ?? (await PDFDocument.create()), got = new Map(), whole = main?.getPages(); let moved = false;
  for (const [d, l] of libs) if (l) {
    const mine = pages.filter((p) => p.d === d);
    if (l === out) { mine.forEach((p) => got.set(p, whole[p.no])); continue; }
    const made = await bringPages(L, out, l, mine.map((p) => p.no)); moved = true;   // 한꺼번에 옮겨야 함께 쓰는 글꼴·그림이 겹쳐 들어가지 않는다
    mine.forEach((p, i) => got.set(p, made[i]));
  }
  let gone = [], raster = false, cut = moved, slimmer = moved, scrubbed = 0, near = 0, links = 0;   // slimmer: 다른 쪽에 매달린 그림까지 정리해야 하는가
  const edits = [];
  if (main && !same) {
    const keep = new Set(pages.map((p) => got.get(p)));
    for (const pg of whole) for (const k of ["Resources", "MediaBox", "CropBox", "Rotate"]) { const key = PDFName.of(k), v = pg.node.getInheritableAttribute(key); if (v && !pg.node.get(key)) pg.node.set(key, v); }
    const drop = whole.filter((pg) => !keep.has(pg));
    for (let i = whole.length - 1; i >= 0; i--) main.removePage(i);
    if (drop.length) { gone = dropPages(L, main, drop, [...keep].filter((pg) => pg && whole.includes(pg))); slimmer = true; }
    relabel(L, main, pages.map((p) => (p.d === S.doc ? p.no : -1)));
  }
  for (const [n, p] of pages.entries()) {
    if (pages.length > 8 && n % 8 === 0) { toast(`저장 중… ${n + 1} / ${pages.length}`, 0); await new Promise((r) => setTimeout(r)); }
    const pg = got.get(p);
    if (!pg) {
      // 사진, 암호가 걸렸거나 구조를 고칠 수 없는 PDF: 쪽을 그림으로 넣는다.
      if (p.d) raster = true;
      const { cv } = await renderFull(p, p.bitmap && !p.ocr ? Math.max(2, p.bitmap.width / p.w) : p.bitmap ? Math.max(BASE, Math.min(4, p.bitmap.width / p.w)) : 3, { annots: true, white: true });
      const img = await out.embedJpg(await canvasBytes(cv, "image/jpeg", 0.92));
      const at = out.addPage([p.w, p.h]); at.drawImage(img, { x: 0, y: 0, width: p.w, height: p.h });
      if (p.d && ((await p.d.getPermissions().catch(() => null)) ?? [16]).includes(16)) try {   // 글자 복사까지 막은 문서가 아니면 찾기·복사용 글자를 심는다
        const to = ([x, y]) => { const [a, b] = p.vp.convertToViewportPoint(x, y); return [a, p.h - b]; };
        plantText(L, out, at, [...(await keptLines(p)), ...textLines(p)].map((l) => ({ ...l, o: to(l.o), x: to(l.x), up: to(l.up) })));
      } catch {}
      continue;
    }
    if (!same) out.addPage(pg);
    if (p.rot) pg.setRotation(degrees((((pg.getRotation().angle + p.rot) % 360) + 360) % 360));
    if (!p.annots.length) continue;
    await ensurePage(p);
    const covers = p.annots.filter((a) => a.cover);
    const e = covers.length ? await cutText(p) : [], had = traces(e);
    if (covers.length && !flat.has(p)) { try { const r = stripText(L, out, pg, coverBoxes(p), had); if (r.n) cut = slimmer = true; if (r.hidden) flat.add(p); } catch { flat.add(p); } }
    const whole1 = flat.has(p);
    if (covers.length) {
      edits.push(...e);
      const lostUnder = ([a, b, c, d]) => { const [x, y] = p.vp.convertToViewportPoint(a, b), [z, w] = p.vp.convertToViewportPoint(c, d), l = Math.min(x, z) - 1, r = Math.max(x, z) + 1, t = Math.min(y, w) - 1, u = Math.max(y, w) + 1; return e.some((q) => { const s = q.chars.filter(([, i, j]) => i >= l && i <= r && j >= t && j <= u).map(([ch]) => ch).join(""); return s.trim() && !q.now.replace(/\s+/g, "").includes(s.replace(/\s+/g, "")); }); };
      const q = scrubNotes(L, out, pg, had, lostUnder); gone.push(...q.refs); scrubbed += q.n; near += q.near; links += q.links; if (q.n || q.links) cut = true;
    }
    let img;
    if (whole1) {
      const { cv } = await renderFull(p, 4, { annots: true, white: true, notes: false });   // 메모·입력 칸은 그대로 남기므로 그림에는 넣지 않는다
      emptyPage(L, out, pg, had); cut = slimmer = true;
      img = await out.embedJpg(await canvasBytes(cv, "image/jpeg", 0.9));
    } else {
      const k = capK(p, 4);
      const cv = el("canvas", { width: Math.round(p.w * k), height: Math.round(p.h * k) });
      drawAnnots(cv.getContext("2d"), p.annots, k, null, false);
      img = await out.embedPng(await canvasBytes(cv));
    }
    const uu = p.pdfPage.userUnit || 1;   // 화면 치수는 이 배율이 곱해져 있다
    const [bx, by, ex, ey] = p.pdfPage.view;   // 보이는 영역(CropBox와 MediaBox가 겹친 곳)
    const rot = ((pg.getRotation().angle % 360) + 360) % 360;
    // 화면은 쪽을 시계 방향으로 rot만큼 돌려 보여 주므로, 덧그림은 반대로 돌려 넣는다.
    const at = { 0: [bx, by], 90: [ex, by], 180: [ex, ey], 270: [bx, ey] }[rot] ?? [bx, by];
    // 덮는 바탕은 그림이 아니라 도형으로 넣는다(그림이면 가장자리에 옅은 선이 비친다)
    const c = Math.round(Math.cos((rot * Math.PI) / 180)), s = Math.round(Math.sin((rot * Math.PI) / 180));
    // 원래 글자는 이미 뺐으므로 위쪽은 조금 덜 덮는다(촘촘한 줄에서 윗줄 글자의 꼬리가 잘리지 않게)
    if (!whole1) for (const { cover: q, bg } of covers) {
      const u = q.x / uu, v = (p.h - q.y - q.h) / uu, h = parseInt(bg.slice(1), 16);
      pg.drawRectangle({ x: at[0] + u * c - v * s, y: at[1] + u * s + v * c, width: q.w / uu, height: (q.h * 0.86) / uu, rotate: degrees(rot), color: rgb((h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255) });
    }
    pg.drawImage(img, { x: at[0], y: at[1], width: p.w / uu, height: p.h / uu, rotate: degrees(rot) });
    try { plantText(L, out, pg, [...(whole1 ? await keptLines(p) : []), ...textLines(p)]); } catch {}
  }
  const touched = edits.length || gone.length;
  if (touched) dropXfa(L, out);
  const rest = edits.length ? scrubDoc(L, out, edits, traces(edits)) : { near: 0, info: 0 };
  if (cut || gone.length) { await out.flush(); if (slimmer) await slim(L, out, () => new Promise((r) => setTimeout(r))); sweep(L, out, gone); }
  return { bytes: await out.save(), raster, scrubbed, near: near + rest.near, info: rest.info, links, open, files: touched ? attached(L, out) : 0 };
}
/** 그림으로 새로 만드는 쪽에 도로 심을 글자: 원래 글자 가운데 덮지 않은 것 */
async function keptLines(p) {
  const out = [], boxes = coverBoxes(p), covered = (x, y) => boxes.some((b) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]);
  const put = (str, o, u, up) => {   // o: 밑줄 시작, u: 밑줄 전체 벡터, up: 글자 높이 벡터
    const ch = [...str], w = ch.map((c) => measureCtx.measureText(c).width || 1), sum = w.reduce((a, b) => a + b, 0);
    let at = 0, run = null;
    const end = () => { if (run?.text.trim()) out.push({ text: run.text, widths: run.w, o: [o[0] + u[0] * run.a, o[1] + u[1] * run.a], x: [o[0] + u[0] * at, o[1] + u[1] * at], up: [o[0] + u[0] * run.a + up[0], o[1] + u[1] * run.a + up[1]] }); run = null; };
    ch.forEach((c, i) => {
      const f = w[i] / sum, m = at + f / 2;
      if (covered(o[0] + u[0] * m + up[0] * 0.32, o[1] + u[1] * m + up[1] * 0.32)) end(); else { run ??= { text: "", w: [], a: at }; run.text += c; run.w.push(w[i] / 100); }
      at += f;
    });
    end();
  };
  measureCtx ??= document.createElement("canvas").getContext("2d");
  measureCtx.font = `100px ${FONT}`;
  if (p.ocr) {
    for (const it of p.text ?? []) {
      const b = it.q ?? it, a = it.q?.a ?? 0, C = Math.cos(a), N = Math.sin(a), pt = (x, y) => p.vp.convertToPdfPoint(b.x + x * C - y * N, b.y + x * N + y * C);
      const o = pt(0, b.h * 0.8), e = pt(b.w, b.h * 0.8), u = pt(0, 0);
      put(it.t, o, [e[0] - o[0], e[1] - o[1]], [u[0] - o[0], u[1] - o[1]]);
    }
  } else for (const it of (await p.pdfPage.getTextContent()).items) {
    if (!it.str?.trim()) continue;
    const [a, b, c, d, e, f] = it.transform, q = Math.hypot(a, b) || 1;
    put(it.str, [e, f], [(a / q) * it.width, (b / q) * it.width], [c, d]);
  }
  return out;
}
/** 고친 줄마다 원래 글과 새 글: [{ was, now, chars: 덮은 글자와 그 자리 }] */
async function cutText(p) {
  const items = p.ocr ? (p.text ?? []).map((it) => { const b = it.q ?? it, a = it.q?.a ?? 0, C = Math.cos(a), N = Math.sin(a), n = it.t.length; return [...it.t].map((c, i) => { const x = (b.w * (i + 0.5)) / n, y = b.h / 2; return [c, b.x + x * C - y * N, b.y + x * N + y * C]; }); })
    : (await p.pdfPage.getTextContent()).items.filter((it) => it.str?.trim()).map((it) => { const [a, b, c, d, e, f] = it.transform, q = Math.hypot(a, b) || 1, n = it.str.length; return [...it.str].map((ch, i) => { const w = (it.width * (i + 0.5)) / n; return [ch, ...p.vp.convertToViewportPoint(e + (a / q) * w + c * 0.3, f + (b / q) * w + d * 0.3)]; }); });
  const within = (q) => { const l = items.map((l) => l.filter(([, x, y]) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h)); return { chars: l.flat(), was: l.map((r) => r.map(([c]) => c).join("")).filter(Boolean).join(" ") }; };
  return p.annots.filter((a) => a.cover).map(({ cover: q, text }) => ({ now: text ?? "", ...within(q) }));
}
/** 글상자와 고친 글의 줄마다 놓인 자리(PDF 좌표)와 글자 너비 */
function textLines(p) {
  const out = [];
  measureCtx ??= document.createElement("canvas").getContext("2d");
  for (const a of p.annots) if (a.type === "text") {
    const { asc, lead } = fontMetrics(measureCtx, a.size); if (a.bold) measureCtx.font = "bold " + measureCtx.font;
    const cx = a.x + a.w / 2, cy = a.y + a.h / 2, r = ((a.rot ?? 0) * Math.PI) / 180, C = Math.cos(r), N = Math.sin(r);
    const pt = (x, y) => p.vp.convertToPdfPoint(cx + (x - cx) * C - (y - cy) * N, cy + (x - cx) * N + (y - cy) * C);
    a.text.split("\n").forEach((text, i) => {
      const y = a.y + i * a.size * LINE + lead + asc, widths = [...text].map((q) => measureCtx.measureText(q).width / a.size), w = measureCtx.measureText(text).width * (a.sx ?? 1);
      if (text.trim()) out.push({ text, widths, o: pt(a.x, y), x: pt(a.x + w, y), up: pt(a.x, y - a.size) });
    });
  }
  return out;
}
/** 저장한 PDF를 다시 읽어, 고친 줄 밖의 글자가 달라졌거나 원래 글자가 남은 쪽을 찾는다. */
async function checkEdits({ bytes }, pages, flat) {
  const bad = new Set();
  const task = pdfjs.getDocument({ data: bytes.slice(), cMapUrl: VENDOR + "cmaps/", cMapPacked: true, standardFontDataUrl: VENDOR + "standard_fonts/", isEvalSupported: false });
  try {
    const doc = await task.promise;
    for (const [i, p] of pages.entries()) {
      if (!p.d || flat.has(p) || !p.annots.some((a) => a.cover)) continue;
      const boxes = coverBoxes(p), all = async (pg) => (await pg.getTextContent()).items.filter((it) => it.str.trim());
      const inBox = (x, y) => boxes.some((b) => x >= b[0] - 1 && x <= b[2] + 1 && y >= b[1] - 1 && y <= b[3] + 1);
      const split = (l) => { const o = { in: "", out: new Map() }; for (const it of l) { const [, , c, d, e, f] = it.transform, a = it.transform[0], b = it.transform[1], q = Math.hypot(a, b) || 1, n = it.str.length; [...it.str].forEach((ch, k) => { if (!ch.trim()) return; const w = (it.width * (k + 0.5)) / n; if (inBox(e + (a / q) * w + c * 0.3, f + (b / q) * w + d * 0.3)) o.in += ch; else o.out.set(ch, (o.out.get(ch) ?? 0) + 1); }); } return o; };
      const was = split(await all(p.pdfPage)), now = split(await all(await doc.getPage(i + 1))), near = (a) => { const r = annotBox(a); return p.annots.some(({ cover: q }) => q && r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y); };
      const mine = p.annots.filter((a) => a.type === "text" && near(a)).map((a) => a.text).join("");
      const extra = new Map(); for (const ch of mine) extra.set(ch, (extra.get(ch) ?? 0) + 1);
      let lost = 0; for (const [ch, n] of was.out) lost += Math.max(0, n - (now.out.get(ch) ?? 0));
      if (lost > 2) bad.add(p);   // 상자 가장자리에 걸친 글자 한둘은 셈이 갈릴 수 있다
      let rest = 0; for (const ch of now.in) { const n = extra.get(ch) ?? 0; if (n) extra.set(ch, n - 1); else rest++; }
      if (rest > 0 && was.in) bad.add(p);
    }
  } catch { for (const p of pages) if (p.d && p.annots.some((a) => a.cover)) bad.add(p); }
  finally { task.destroy(); }
  return bad;
}

const samePath = (a, b) => !!a && !!b && a.replace(/\//g, "\\").toLowerCase() === b.replace(/\//g, "\\").toLowerCase();
const MIME = { pdf: "application/pdf", png: "image/png" };
/** 늘 다른 파일로 저장한다. 원본 자리를 고르면 저장하지 않고 다시 묻는다. only: 이 쪽들만(따로 저장). */
async function save(only = null) {
  if (!Array.isArray(only)) only = null;
  if ((!S.pages.length && !S.docEdit) || PEEK || save.busy) return;
  closeEditor(true);
  save.busy = true;
  const token = S.docToken, version = S.edits;
  try {
    const out = S.docEdit ? await saveDoc() : await buildOutput(only ?? undefined);
    if (token !== S.docToken) return toast("저장하지 않았습니다. 저장하는 사이에 다른 파일을 열었습니다.", 5000);
    const name = `${S.name.replace(/\.[^.]+$/, "")} (${only ? `${only.map((p) => p.i + 1).join(",")}쪽` : "편집됨"}).${out.ext}`;
    const done = out.note ? " " + out.note : "";
    if (T) {
      // 바탕 화면의 "미리보기" 폴더를 먼저 보여 준다. 만들 수 없으면 원본 파일이 있는 폴더.
      const own = await T.core.invoke("save_dir").catch(() => "");
      let to = (own ? own.replace(/[\\/]?$/, "\\") : S.path ? S.path.replace(/[^\\/]+$/, "") : "") + name;
      for (;;) {
        const path = await T.dialog.save({ defaultPath: to, filters: out.ext ? [{ name: out.ext.toUpperCase(), extensions: [out.ext] }] : [] });
        if (!path) { $("toast").hidden = true; return; }
        if (!samePath(path, S.path)) { to = path; break; }
        await dialog({ title: "원본에는 덮어쓰지 않습니다", body: [el("span", { textContent: "고친 내용은 다른 이름이나 다른 폴더에 저장해 주세요." })], buttons: [{ label: "다시 고르기", accent: true, value: true }] });
      }
      await T.core.invoke("write_file", out.bytes, { headers: { "x-path": encodeURIComponent(to) } });
      if (S.docEdit && token === S.docToken) S.saved = to;
      toast(`‘${baseName(to)}’에 저장했습니다. 원본은 그대로입니다.${done}`, done ? 7000 : 3600);
    } else {
      const blob = new Blob([out.bytes], { type: MIME[out.ext] ?? "application/octet-stream" });
      const n = await saveBlob(blob, name, webHandle);
      if (!n) { $("toast").hidden = true; return; }
      if (S.docEdit && token === S.docToken) S.savedFile = new File([blob], n);
      toast(`‘${n}’에 저장했습니다. 원본은 그대로입니다.${done}${SAVED_IN}`, done || SAVED_IN ? 7000 : 3600);
    }
    if (!only && token === S.docToken && version === S.edits) setDirty(false);   // 저장하는 사이에 더 고쳤으면 그대로 둔다
  } catch (e) {
    toast(`저장할 수 없습니다. (${e?.message ?? e})`, 6000);
  } finally { save.busy = false; }
}
window.__buildOutput = buildOutput; // 시험 스크립트용

// ───────────────────────── 인쇄 ─────────────────────────
async function printDoc() {
  if (S.kind === "html") return DROID ? toast("문서 형식은 갤럭시 탭 버전에서 인쇄할 수 없습니다. PDF와 사진은 인쇄할 수 있습니다.", 5000) : frame.contentWindow.print();
  if (!S.pages.length) return;
  closeEditor(true);
  const box = $("print"), token = S.docToken, urls = [];
  box.replaceChildren();
  try {
    for (const [n, p] of S.pages.entries()) {
      toast(`인쇄 준비 중… ${n + 1} / ${S.pages.length}`, 0);
      const { cv } = await renderFull(p, 2.2, { annots: true, white: true });
      const url = URL.createObjectURL(new Blob([await canvasBytes(cv, "image/jpeg", 0.92)], { type: "image/jpeg" }));
      urls.push(url);
      const img = el("img", { src: url });
      box.append(img);
      await img.decode().catch(() => {});
      if (token !== S.docToken) return;
    }
    $("toast").hidden = true;
    window.addEventListener("afterprint", () => { box.replaceChildren(); urls.forEach((u) => URL.revokeObjectURL(u)); }, { once: true });
    if (DROID) DROID.print(S.name || "미리보기"); else window.print();   // 갤럭시 탭: 앱이 인쇄 창을 띄우고, 끝나면 afterprint를 알린다
  } catch (e) {
    toast(`인쇄할 수 없습니다. (${e?.message ?? e})`);
  }
}
window.__preparePrint = printDoc;

// ───────────────────────── 갤럭시 탭(안드로이드 앱)과 주고받기 ─────────────────────────
function installApp() {
  document.body.classList.add("droid");
  /** 다른 앱(내 파일·공유)에서 건넨 파일을 연다. o: { name, url, uri, size, modified, keep } */
  const take = async (o) => {
    try { await openFileObject(await appFile(o, isMedia(o.name)), o.keep ? { name: o.name, uri: o.uri } : null); }
    catch (e) { toast(`파일을 열 수 없습니다. (${e?.message ?? e})`); }
  };
  window.__androidOpen = take;
  try { const first = JSON.parse(DROID.pending() || "null"); if (first) take(first); } catch {}
  /** 뒤로 가기: 열려 있는 것부터 하나씩 닫는다. 닫을 것이 없으면 false(앱이 뒤로 물러난다). */
  window.__androidBack = () => {
    const dlg = $("dlg");
    if (dlg.open) return dlg.dispatchEvent(new Event("cancel", { cancelable: true })), true;
    if (!$("downMenu").hidden) return ($("downMenu").hidden = true);
    if (!$("pRates").hidden) return ($("pRates").hidden = true);
    if (editor) return closeEditor(true), true;
    if (!$("find").hidden) return toggleFind(false), true;
    if (!$("region").hidden) return closeRegion(), true;
    if (isFull) return setFull(false), true;
    if (S.sel) return dropSel(), true;
    if (S.docEdit) return leaveEdit(), true;
    if (S.kind || !$("info").hidden) return toMain(), true;
    return false;
  };
  // 글자 복사: 화면이 막으면 앱에 맡긴다
  const clip = navigator.clipboard, write = clip?.writeText?.bind(clip);
  const viaApp = (t) => { if (!DROID.copyText(String(t))) throw new Error("복사할 수 없습니다."); };
  if (clip) clip.writeText = (t) => (write ? write(t) : Promise.reject()).catch(() => viaApp(t));
}

// ───────────────────────── 최근 파일·끌어다 놓기·시작 ─────────────────────────
function recentList() { try { return JSON.parse(localStorage.getItem("recent") ?? "[]"); } catch { return []; } }
function remember(path) {
  localStorage.setItem("recent", JSON.stringify([path, ...recentList().filter((p) => p !== path)].slice(0, 6)));
  showRecent();
}
/** 파일 아이콘(확장자 배지가 붙은 문서 모양) */
function fileIcon(name, dir = false) {
  const n = $("ficonTpl").content.firstElementChild.cloneNode(true);
  const ext = extOf(name);
  n.classList.add(dir ? "folder" : fileTone(ext));
  n.querySelector(".badge").textContent = dir ? "" : ext.toUpperCase().slice(0, 5);
  return n;
}
/** 크롬북: 최근 항목(파일 핸들) */
async function showRecentWeb() {
  const list = await recentHandles();
  if (S.kind) return;
  $("recent").hidden = !list.length;
  $("recentList").replaceChildren(...list.map(({ name, handle }, i) => {
    const forget = el("span", { className: "x", title: "목록에서 제거", onclick: async (e) => { e.stopPropagation(); await forgetHandle(i); showRecentWeb(); } }, "×");
    const b = el("button", { onclick: () => openHandle(handle), title: name },
      fileIcon(name), el("span", { className: "name", textContent: name }), el("small", { textContent: kindName(extOf(name)) }), forget);
    return el("li", { style: `--i:${i}` }, b);
  }));
}
function showRecent() {
  if (WEB) return void showRecentWeb();
  const list = T && !PEEK ? recentList() : [];
  $("recent").hidden = !list.length;
  $("recentList").replaceChildren(...list.map((path, i) => {
    const forget = el("span", { className: "x", title: "목록에서 제거", onclick: (e) => {
      e.stopPropagation();
      localStorage.setItem("recent", JSON.stringify(recentList().filter((p) => p !== path)));
      showRecent();
    } }, "×");
    const b = el("button", { onclick: () => openPath(path), title: path },
      fileIcon(baseName(path)), el("span", { className: "name", textContent: baseName(path) }), el("small", { textContent: path.replace(/[\\/][^\\/]*$/, "").replace(/^.*[\\/]/, "") }), forget);
    return el("li", { style: `--i:${i}` }, b);
  }));
}

$("filePick").onchange = (e) => { openFileObject(e.target.files[0], pickedInApp()); e.target.value = ""; };

if (T) {
  const win = T.window.getCurrentWindow();
  if (PEEK) {
    // 빠른 미리보기 창: 탐색기에서 고른 파일 경로를 받아 보여 준다.
    T.event.listen("peek-open", (ev) => openPath(ev.payload));
    T.event.listen("peek-clear", () => { reportPos(true); openSeq++; resetDoc(null, "", null); });
    T.core.invoke("peek_path").then((path) => path && openPath(path));
    win.onCloseRequested((ev) => { ev.preventDefault(); T.core.invoke("peek_hide"); });
  } else {
    T.webview.getCurrentWebview().onDragDropEvent((ev) => {
      const t = ev.payload.type;
      document.body.classList.toggle("dragging", t === "enter" || t === "over");
      if (t === "drop" && ev.payload.paths?.[0]) openPath(ev.payload.paths[0]);
    });
    // 창 닫기는 Rust가 처리한다(화면이 멈춰도 닫히게): 편집이 없으면 바로 숨기고 알려 주고, 있으면 물어보라고 한다.
    const cleanup = () => {
      T.core.invoke("hotkeys_pause", { on: false }).catch(() => {});
      if (isFull) setFull(false);
      memo.open(false);
      openSeq++; resetDoc(null, "", null); $("info").hidden = true; document.body.classList.remove("info"); showRecent();
    };
    T.event.listen("main-hidden", () => { try { closeEditor(false); cleanup(); } catch {} });
    T.event.listen("close-ask", async () => {
      closeEditor(true);
      if (!(await confirmDiscard())) return;
      await T.core.invoke("main_hide").catch(() => win.destroy());
      try { cleanup(); } catch {}
    });
    // 열 파일 받기: 숨어 있던 창이면 파일을 그린 뒤에 띄운다(시작 화면이 먼저 비치지 않게).
    const takePending = async () => {
      const path = await T.core.invoke("initial_file").catch(() => null);
      if (!path) return;
      // 이미 열어 둔 그 파일이고 그 뒤로 바뀌지 않았으면 다시 읽지 않는다(인식한 글자·확대·위치·고친 내용이 그대로 남게). 창만 앞으로.
      if (S.kind && S.path === path && openedFile?.path === path) {
        const now = await T.core.invoke("file_info", { path }).catch(() => null);
        if (now && now.modified === openedFile.modified) return T.core.invoke("main_show").catch(() => {});
      }
      document.body.classList.add("opening");
      const opened = openPath(path).catch(() => {});
      // 무엇이든 그려지면(간이 보기·정보 카드 포함) 바로 띄운다. 오래 걸려도 1.5초 뒤에는 띄운다.
      const drawn = (async () => { for (let i = 0; i < 50 && !(S.kind || !$("info").hidden); i++) await sleep(30); })();
      await Promise.race([opened, drawn]);
      document.body.classList.remove("opening");
      T.core.invoke("main_show").catch(() => {});
    };
    T.event.listen("quit-request", async () => { closeEditor(true); if (await confirmDiscard()) T.core.invoke("quit"); });
    // 받는 쪽을 다 걸어 둔 뒤에 처음 확인한다(그 사이에 온 "열어라" 알림을 놓치지 않게).
    T.event.listen("open-file", takePending).catch(() => {}).finally(takePending);
  }
} else {
  // 크롬북 파일 앱의 '연결 프로그램'으로 열었을 때
  if ("launchQueue" in window) window.launchQueue.setConsumer(async (p) => { const h = p.files?.[0]; if (h) openHandle(h); });
  if ("serviceWorker" in navigator && window.isSecureContext && !DROID) navigator.serviceWorker.register("sw.js").catch(() => {});
  if (DROID) installApp();
  window.addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("dragging"); });
  window.addEventListener("dragleave", () => document.body.classList.remove("dragging"));
  window.addEventListener("drop", async (e) => {
    e.preventDefault(); document.body.classList.remove("dragging");
    // 끌어다 놓은 항목은 이 순간에만 읽을 수 있다: 파일과 핸들 요청을 먼저 잡아 둔다.
    const f = e.dataTransfer.files[0];
    const item = [...(e.dataTransfer.items ?? [])].find((i) => i.kind === "file");
    const h = await item?.getAsFileSystemHandle?.()?.catch(() => null);
    if (h?.kind === "file") return openHandle(h);
    openFileObject(f);
  });
}
window.addEventListener("contextmenu", (e) => { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });

const dragger = installDrag({
  S, viewer, pagesEl, inset: 74, busy: () => !!drag || !!S.docEdit,
  // 펜을 쓰는 사람의 손가락: 그리기 도구에서도 그리지 않고 화면을 옮긴다
  fingerPan: (e) => touch.pen() && !touch.pinching() && ["pen", "hl", "eraser"].includes(S.tool) && e.target.classList?.contains("ov"),
  onHand: handDown, onTap: handTap, needText: (p) => { if (!p.tl) buildTextLayer(p); },
  cursorAt: (p, e) => { if (onHandle(p, e)) return "nwse-resize"; if (linkAt(p, e)) return "pointer"; const q = toPage(p, e), a = hitAnnot(p, q, 5 / scale()); return a && !PEEK ? (a === S.sel?.a ? "move" : "pointer") : ""; },
});
touch = installTouch({ viewer, S, setZoom, zoomable: () => S.pages.length > 0 || S.kind === "html", cancel: () => { cancelDrag(); dragger.cancel(); } });
const memo = installMemo({ toast, openMenu, saveText, selected: pickedText, onLayout: memoLayout });
document.addEventListener("paste", (e) => { const t = document.activeElement; if (PEEK || $("dlg").open || S.docEdit || e.defaultPrevented || /^(INPUT|TEXTAREA)$/.test(t?.tagName) || t?.isContentEditable) return; memo.pasteFromDoc(e); });
showRecent();
applyKeys();
if (KEYS_GONE.length && !PEEK) setTimeout(() => toast(`새 단축키와 겹쳐 비워 둔 항목이 있습니다: ${KEYS_GONE.join(", ")}. 단축키 설정(${comboName(S.akeys.keys)})에서 다시 지정하세요.`, 7000), 600);
setTool("hand");
