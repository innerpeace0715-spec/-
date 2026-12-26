// 크롬북(웹 앱) 빌드: src/를 docs/로 복사하고, 설치용 manifest·오프라인용 서비스 워커·아이콘을 붙인다.
// GitHub Pages가 docs/ 폴더를 그대로 공개한다.   사용: node web/build.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const src = path.join(root, "src"), out = path.join(root, "docs");
const version = JSON.parse(fs.readFileSync(path.join(root, "src-tauri/tauri.conf.json"), "utf8")).version;

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true, filter: (p) => !/[\\/]_f($|[\\/])/.test(p) });

// 아이콘(192·512)
for (const n of [192, 512]) {
  execFileSync("python3", ["-I", "-c", `from PIL import Image; Image.open(${JSON.stringify(path.join(src, "icon.png"))}).convert("RGBA").resize((${n},${n}), Image.LANCZOS).save(${JSON.stringify(path.join(out, `icon-${n}.png`))})`]);
}

// 크롬북 파일 앱의 '연결 프로그램'에 나올 형식
const types = {
  "application/pdf": [".pdf"],
  "image/*": [".png", ".jpg", ".jpeg", ".jfif", ".gif", ".bmp", ".webp", ".avif", ".svg", ".ico", ".heic", ".tif", ".tiff"],
  "video/*": [".mp4", ".m4v", ".mov", ".webm", ".mkv", ".ogv", ".3gp"],
  "audio/*": [".mp3", ".wav", ".m4a", ".aac", ".ogg", ".oga", ".opus", ".flac", ".weba"],
  "application/zip": [".zip"],
  "text/plain": [".txt", ".md", ".markdown", ".csv", ".tsv", ".json", ".log", ".xml", ".yaml", ".yml", ".ini", ".html", ".htm"],
  "application/x-hwp": [".hwp", ".hwpx", ".hwt", ".cell", ".show"],
  "application/msword": [".doc", ".docx", ".rtf", ".odt"],
  "application/vnd.ms-excel": [".xls", ".xlsx", ".ods"],
  "application/vnd.ms-powerpoint": [".ppt", ".pptx", ".odp"],
  "application/epub+zip": [".epub"],
  "font/ttf": [".ttf", ".otf", ".woff", ".woff2"],
};
const manifest = {
  id: "./", name: "미리보기", short_name: "미리보기", description: "PDF·사진·한글·Office·동영상·압축 파일 보기와 필기",
  lang: "ko", start_url: "./", scope: "./", display: "standalone", background_color: "#eef0f6", theme_color: "#eef0f6",
  icons: [{ src: "icon-192.png", sizes: "192x192", type: "image/png" }, { src: "icon-512.png", sizes: "512x512", type: "image/png" }, { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
  file_handlers: [{ action: "./", accept: types, launch_type: "single-client" }],
  launch_handler: { client_mode: "focus-existing" },
};
fs.writeFileSync(path.join(out, "manifest.webmanifest"), JSON.stringify(manifest, null, 2));

// 서비스 워커: 앱 화면은 미리 담아 두고(오프라인에서도 열림), 나머지(pdf.js·글자 인식 데이터 등)는 처음 쓸 때 담는다.
const shell = ["./", "index.html", "app.js", "docs.js", "web.js", "ocr.js", "dewarp.js", "drag.js", "edit.js", "editsheet.js", "pack.js", "pdftext.js", "memo.js", "hypua.js", "touch.js", "pdfkey.js", "old.js", "vendor/xlsx.min.js", "style.css", "icon.png", "icon-192.png", "icon-512.png", "manifest.webmanifest", "vendor/pdf.min.js", "vendor/pdf.worker.min.js"];
fs.writeFileSync(path.join(out, "sw.js"), `// 자동 생성(web/build.mjs) — 버전 ${version}
const CACHE = "miribogi-${version}";
const SHELL = ${JSON.stringify(shell)};
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || e.request.headers.has("range")) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(e.request);
    if (res.ok && res.type === "basic") c.put(e.request, res.clone());
    return res;
  }));
});
`);

// index.html: 설치 정보 붙이기
const ip = path.join(out, "index.html");
fs.writeFileSync(ip, fs.readFileSync(ip, "utf8").replace('<link rel="stylesheet" href="style.css">',
  `<link rel="stylesheet" href="style.css">\n<link rel="manifest" href="manifest.webmanifest">\n<meta name="theme-color" content="#eef0f6">\n<link rel="icon" href="icon-192.png">\n<meta name="description" content="${manifest.description}">`));
fs.writeFileSync(path.join(out, ".nojekyll"), "");
console.log(`docs/ ← 미리보기 웹 ${version}`);
