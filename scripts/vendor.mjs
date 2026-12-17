// 프런트엔드가 쓰는 라이브러리를 node_modules에서 src/vendor로 복사한다.
import { cpSync, mkdirSync, rmSync, existsSync, writeFileSync, readFileSync } from "node:fs";
import { build } from "esbuild";
const out = "src/vendor";
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/tess/lang`, { recursive: true });
const nm = "node_modules";
cpSync(`${nm}/pdfjs-dist/build/pdf.min.mjs`, `${out}/pdf.min.js`);
cpSync(`${nm}/pdfjs-dist/build/pdf.worker.min.mjs`, `${out}/pdf.worker.min.js`);
for (const dir of ["cmaps", "standard_fonts", "wasm"]) {
  if (existsSync(`${nm}/pdfjs-dist/${dir}`)) cpSync(`${nm}/pdfjs-dist/${dir}`, `${out}/${dir}`, { recursive: true });
}
cpSync(`${nm}/pdf-lib/dist/pdf-lib.min.js`, `${out}/pdf-lib.min.js`);
cpSync(`${nm}/mammoth/mammoth.browser.min.js`, `${out}/mammoth.min.js`);
cpSync(`${nm}/xlsx/dist/xlsx.full.min.js`, `${out}/xlsx.min.js`);

// 글자 인식(Tesseract): 인터넷 없이 쓰도록 엔진과 한국어·영어 데이터를 함께 넣는다.
cpSync(`${nm}/tesseract.js/dist/tesseract.min.js`, `${out}/tess/tesseract.min.js`);
cpSync(`${nm}/tesseract.js/dist/worker.min.js`, `${out}/tess/worker.min.js`);
for (const v of ["", "-simd", "-relaxedsimd"]) {
  cpSync(`${nm}/tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `${out}/tess/tesseract-core${v}-lstm.wasm.js`);
}
for (const lang of ["kor", "eng"]) {
  cpSync(`${nm}/@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`, `${out}/tess/lang/${lang}.traineddata.gz`);
}

// 한글(HWP) 뷰어: node용 fs 참조를 빈 모듈로 바꿔 브라우저용으로 묶는다.
mkdirSync("node_modules/.stub", { recursive: true });
writeFileSync("node_modules/.stub/fs.js", "export default {}; export const readFileSync = () => { throw new Error('fs 없음'); };");
await build({
  entryPoints: [`${nm}/hwp.js/build/esm.js`], bundle: true, format: "esm", minify: true, platform: "browser",
  alias: { fs: "./node_modules/.stub/fs.js" }, outfile: `${out}/hwp.js`, logLevel: "error",
  define: { global: "globalThis", "process.env.NODE_ENV": '"production"' },
});
// hwp.js 고침: 그림·표 위치(세로·가로 어긋남)는 부호 있는 값인데 부호 없이 읽어, 음수가 약 42억이 되어
// 문서가 끝없이 길어지는 문제(위치가 수천만 pt인 개체). 32비트 부호 있는 값으로 읽는다.
{
  const f = `${out}/hwp.js`, src = readFileSync(f, "utf8");
  const bad = /(\w)\.verticalOffset=(\w)\.readUInt32\(\),\1\.horizontalOffset=\2\.readUInt32\(\)/;
  if (!bad.test(src)) throw new Error("hwp.js 고칠 곳을 찾지 못했습니다(라이브러리 판이 바뀐 듯)");
  writeFileSync(f, src.replace(bad, "$1.verticalOffset=$2.readUInt32()|0,$1.horizontalOffset=$2.readUInt32()|0"));
}
console.log("vendor 복사 완료");
