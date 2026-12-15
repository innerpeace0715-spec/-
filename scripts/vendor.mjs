// 프런트엔드가 쓰는 라이브러리를 node_modules에서 src/vendor로 복사한다.
import { cpSync, mkdirSync, rmSync, existsSync } from "node:fs";
const out = "src/vendor";
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const pdfjs = "node_modules/pdfjs-dist";
cpSync(`${pdfjs}/build/pdf.min.mjs`, `${out}/pdf.min.js`);
cpSync(`${pdfjs}/build/pdf.worker.min.mjs`, `${out}/pdf.worker.min.js`);
for (const dir of ["cmaps", "standard_fonts", "wasm"]) {
  if (existsSync(`${pdfjs}/${dir}`)) cpSync(`${pdfjs}/${dir}`, `${out}/${dir}`, { recursive: true });
}
cpSync("node_modules/pdf-lib/dist/pdf-lib.min.js", `${out}/pdf-lib.min.js`);
console.log("vendor 복사 완료");
