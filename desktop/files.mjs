import fs from 'node:fs'; import path from 'node:path';

/** JSON 파일 저장소. 임시 파일에 쓴 뒤 바꿔치기해서 도중에 꺼져도 깨지지 않는다 */
export class Files {
  /** enc: { wrap(str):str, unwrap(str):str } — 로그인 정보 암호화 */
  constructor(dir, enc) { this.dir = dir; this.enc = enc; this.wait = new Map(); fs.mkdirSync(dir, { recursive: true }); }
  path(k) { return path.join(this.dir, k + '.json'); }
  read(f, k) { const s = fs.readFileSync(f, 'utf8'); return JSON.parse(k === 'auth' ? this.enc.unwrap(s) : s); }
  async get(k) {
    for (const f of [this.path(k), this.path(k) + '.bak']) { try { return this.read(f, k); } catch { /* 다음 후보 */ } }
    return null;
  }
  set(k, v) { this.wait.set(k, v); this.timer ||= setTimeout(() => this.flush(), 120); }
  flush() {
    clearTimeout(this.timer); this.timer = null;
    for (const [k, v] of this.wait) {
      const f = this.path(k), s = JSON.stringify(v);
      try {
        fs.writeFileSync(f + '.tmp', k === 'auth' ? this.enc.wrap(s) : s);
        if (k === 'data' && fs.existsSync(f)) fs.copyFileSync(f, f + '.bak');
        fs.renameSync(f + '.tmp', f); this.wait.delete(k);
      } catch (e) { console.error('저장 실패', k, e.message); this.timer ||= setTimeout(() => this.flush(), 2000); }
    }
  }
}
