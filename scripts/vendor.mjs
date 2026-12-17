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

// 한글(HWP) 뷰어: 원본을 고쳐 쓴 뒤(아래), node용 fs 참조를 빈 모듈로 바꿔 브라우저용으로 묶는다.
// 고친 곳
//  1) 그림·표 위치(세로·가로 어긋남)는 부호 있는 값인데 부호 없이 읽어, 음수가 약 42억이 되어 문서가 끝없이 길어졌다.
//  2) 표의 캡션(제목 글)도 표 칸으로 읽다가 자료 끝을 넘어 문서 전체를 못 열었다(한글 2005 등 옛 문서). 칸 정보가 없으면 칸으로 넣지 않는다.
//  3) 자료 끝을 넘어 읽으면 오류로 멈추는 대신 0을 돌려준다(옛 판 문서에서 일부 칸이 짧은 경우).
{
  const dir = `${nm}/hwp.js/build`;
  let src = readFileSync(`${dir}/esm.js`, "utf8");
  const fix = (from, to, what) => { if (!src.includes(from)) throw new Error(`hwp.js 고칠 곳을 찾지 못했습니다: ${what}(라이브러리 판이 바뀐 듯)`); src = src.split(from).join(to); };
  fix("control.verticalOffset = reader.readUInt32();", "control.verticalOffset = reader.readUInt32() | 0;", "세로 위치");
  fix("control.horizontalOffset = reader.readUInt32();", "control.horizontalOffset = reader.readUInt32() | 0;", "가로 위치");
  fix("        if (isTable(control)) {\n          var options = this.visitCellListHeader(byteReader);",
      "        if (isTable(control) && record.size - byteReader.offsetByte >= 24) {\n          var options = this.visitCellListHeader(byteReader);", "표 캡션");
  for (const [get, n] of [["getUint32", 4], ["getInt32", 4], ["getUint16", 2], ["getInt8", 1], ["getUint8", 1]]) {
    const a = n > 1 ? `this.view.${get}(this.offsetByte, true)` : `this.view.${get}(this.offsetByte)`;
    fix(a, `(this.offsetByte + ${n} <= this.view.byteLength ? ${a} : 0)`, `읽기 ${get}`);
  }
  writeFileSync(`${dir}/esm.patched.js`, src);
}
mkdirSync("node_modules/.stub", { recursive: true });
writeFileSync("node_modules/.stub/fs.js", "export default {}; export const readFileSync = () => { throw new Error('fs 없음'); };");
await build({
  entryPoints: [`${nm}/hwp.js/build/esm.patched.js`], bundle: true, format: "esm", minify: true, platform: "browser",
  alias: { fs: "./node_modules/.stub/fs.js" }, outfile: `${out}/hwp.js`, logLevel: "error",
  define: { global: "globalThis", "process.env.NODE_ENV": '"production"' },
});
console.log("vendor 복사 완료");
