// Firebase Realtime Database 동기화 (REST + SSE, SDK 없음).
//
// 서버 레코드: /users/{uid}/items/{id} = { d: JSON 문자열, rev: 정수, srv: 서버시각 }
//  - 쓰기는 보안 규칙이 rev == 기존 rev + 1 일 때만 받아 준다. 뒤늦은 쓰기가 최신 내용을 덮는 일이
//    서버에서 막히고, 거절되면 최신본을 받아 필드 단위로 병합한 뒤 다시 올린다.
//  - 읽기는 srv 커서 이후의 변경만 스트리밍으로 받는다. 끊기면 커서부터 이어받는다.

export const CHUNK = 40;
const REWIND = 10_000, FULL_EVERY = 864e5, DEAD_AFTER = 75_000;
const sleep = (ms, signal) => new Promise(r => {
  const t = setTimeout(r, ms); signal?.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true });
});

export class SyncError extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }

const AUTH_MSG = {
  EMAIL_NOT_FOUND: '가입되지 않은 이메일입니다.', INVALID_PASSWORD: '비밀번호가 맞지 않습니다.',
  INVALID_LOGIN_CREDENTIALS: '이메일 또는 비밀번호가 맞지 않습니다.', EMAIL_EXISTS: '이미 가입된 이메일입니다. 로그인해 주세요.',
  WEAK_PASSWORD: '비밀번호는 6자 이상이어야 합니다.', INVALID_EMAIL: '이메일 형식이 올바르지 않습니다.', MISSING_PASSWORD: '비밀번호를 입력해 주세요.',
  TOO_MANY_ATTEMPTS_TRY_LATER: '시도가 너무 많습니다. 잠시 후 다시 해 주세요.', OPERATION_NOT_ALLOWED: 'Firebase 콘솔에서 이메일/비밀번호 로그인을 켜 주세요.',
  CONFIGURATION_NOT_FOUND: 'Firebase 콘솔에서 Authentication 을 시작해 주세요.', USER_DISABLED: '사용이 중지된 계정입니다.',
  ADMIN_ONLY_OPERATION: '새 가입이 막혀 있습니다. 기존 계정으로 로그인해 주세요.',
};
export function authMessage(raw) {
  const code = String(raw || '').split(/[ :]/)[0];
  return AUTH_MSG[code] || (/api key/i.test(raw) ? 'API 키가 올바르지 않습니다.' : '로그인하지 못했습니다. (' + raw + ')');
}

/** "연결 코드" 또는 { apiKey, dbUrl } → 정규화한 설정 */
export function parseConfig(input) {
  let c = input;
  if (typeof input === 'string') {
    const s = input.trim();
    if (s.startsWith('haru1.')) c = JSON.parse(atob(s.slice(6)));
    else c = { apiKey: /apiKey["']?\s*:\s*["']([^"']+)/.exec(s)?.[1], dbUrl: /databaseURL["']?\s*:\s*["']([^"']+)/.exec(s)?.[1] };
  }
  const apiKey = String(c?.apiKey || '').trim(), dbUrl = String(c?.dbUrl || '').trim().replace(/\/+$/, '');
  if (!apiKey || !dbUrl) throw new SyncError('config', 'API 키와 데이터베이스 주소가 모두 필요합니다.');
  let u; try { u = new URL(dbUrl); } catch { throw new SyncError('config', '데이터베이스 주소가 올바르지 않습니다.'); }
  const local = u.hostname === '127.0.0.1' || u.hostname === 'localhost';
  if (!local && !(u.protocol === 'https:' && /\.(firebaseio\.com|firebasedatabase\.app)$/.test(u.hostname)))
    throw new SyncError('config', '데이터베이스 주소는 https://….firebasedatabase.app 형태여야 합니다.');
  return { apiKey, dbUrl: u.origin, ...(local ? { ns: u.searchParams.get("ns") || c.ns, authUrl: c.authUrl } : {}) };
}
export const configCode = c => 'haru1.' + btoa(JSON.stringify({ apiKey: c.apiKey, dbUrl: c.dbUrl }));

export class Sync {
  /** authIO: { get():object|null, set(object|null) } — { cfg, email, uid, refresh } */
  constructor({ store, authIO, fetch, onStatus }) {
    this.store = store; this.io = authIO; this.fetch = fetch; this.onStatus = onStatus || (() => {});
    this.state = 'off'; this.msg = ''; this.last = 0; this.token = null; this.tokenExp = 0; this.pushing = null;
    store.on((_, local) => { if (local) { this.report(); this.kick(); } });
  }
  get auth() { return this.io.get(); }
  status() {
    const a = this.auth;
    return { state: this.state, msg: this.msg, last: this.last, pending: this.store.uid ? this.store.dirty.size : 0, email: a?.uid ? a.email : null, configured: !!a?.cfg, code: a?.cfg ? configCode(a.cfg) : null };
  }
  report(state, msg = '') { if (state) { this.state = state; this.msg = msg; } this.onStatus(this.status()); }

  async post(url, body, form) {
    let r;
    try {
      r = await this.fetch(url, { method: 'POST', headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? new URLSearchParams(body).toString() : JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
    } catch { throw new SyncError('net', '인터넷에 연결할 수 없습니다.'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new SyncError(r.status >= 500 || r.status === 429 ? 'net' : 'auth', authMessage(j.error?.message || j.error || r.status));
    return j;
  }
  host(cfg, name) { return cfg.authUrl ? `${cfg.authUrl}/${name}` : `https://${name}`; }

  configure(input) { const cfg = parseConfig(input); this.stop(); this.token = null; this.io.set({ cfg }); this.report('off'); return cfg; }

  async signIn(email, password, create) {
    const cfg = this.auth?.cfg; if (!cfg) throw new SyncError('config', '먼저 서버 연결 정보를 입력해 주세요.');
    const j = await this.post(`${this.host(cfg, 'identitytoolkit.googleapis.com')}/v1/accounts:${create ? 'signUp' : 'signInWithPassword'}?key=${encodeURIComponent(cfg.apiKey)}`, { email: email.trim(), password, returnSecureToken: true });
    this.stop();
    if (this.store.uid && this.store.uid !== j.localId) this.store.wipe();
    this.io.set({ cfg, email: j.email, uid: j.localId, refresh: j.refreshToken });
    this.token = j.idToken; this.tokenExp = Date.now() + (+j.expiresIn - 300) * 1000;
    this.store.bind(j.localId);
    this.start();
  }
  async resetPassword(email) {
    const cfg = this.auth?.cfg; if (!cfg) throw new SyncError('config', '먼저 서버 연결 정보를 입력해 주세요.');
    await this.post(`${this.host(cfg, 'identitytoolkit.googleapis.com')}/v1/accounts:sendOobCode?key=${encodeURIComponent(cfg.apiKey)}`, { requestType: 'PASSWORD_RESET', email: email.trim() });
  }
  signOut() { const cfg = this.auth?.cfg; this.stop(); this.token = null; this.io.set(cfg ? { cfg } : null); this.store.wipe(); this.last = 0; this.report('off'); }

  async idToken(force) {
    if (!force && this.token && Date.now() < this.tokenExp) return this.token;
    const a = this.auth; if (!a?.refresh) throw new SyncError('auth', '다시 로그인해 주세요.');
    const j = await this.post(`${this.host(a.cfg, 'securetoken.googleapis.com')}/v1/token?key=${encodeURIComponent(a.cfg.apiKey)}`, { grant_type: 'refresh_token', refresh_token: a.refresh }, true);
    this.token = j.id_token; this.tokenExp = Date.now() + (+j.expires_in - 300) * 1000;
    if (j.refresh_token && j.refresh_token !== a.refresh) this.io.set({ ...a, refresh: j.refresh_token });
    return this.token;
  }
  async url(path, q = {}, force) {
    const { cfg, uid } = this.auth;
    const p = new URLSearchParams({ ...(cfg.ns ? { ns: cfg.ns } : {}), ...q, auth: await this.idToken(force) });
    return `${cfg.dbUrl}/users/${uid}/items${path}.json?${p}`;
  }
  /** 토큰 만료면 한 번 갱신해 재시도. 규칙 위반은 denied 로 구분한다 */
  async db(method, path, q, body) {
    for (let i = 0; ; i++) {
      let r;
      try {
        r = await this.fetch(await this.url(path, q, i > 0), { method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
      } catch (e) { if (e instanceof SyncError) throw e; throw new SyncError('net', '인터넷에 연결할 수 없습니다.'); }
      const j = await r.json().catch(() => null);
      if (r.ok) return j;
      const m = String(j?.error || r.status);
      if (i === 0 && r.status === 401 && !/permission/i.test(m)) continue;
      if (/permission/i.test(m)) throw new SyncError('denied', m);
      throw new SyncError(r.status >= 500 || r.status === 429 ? 'net' : 'server', '서버 오류: ' + m);
    }
  }

  decode(id, v) {
    if (!v || typeof v.d !== 'string') return null;
    try { return { id, rec: JSON.parse(v.d), rev: v.rev || 0, srv: typeof v.srv === 'number' ? v.srv : 0 }; } catch { return null; }
  }
  take(obj, epoch) { this.store.mergeRemote(Object.entries(obj || {}).map(([id, v]) => this.decode(id, v)).filter(Boolean), epoch); }
  /** 전체를 받았는데 서버에 없는 레코드가 있으면(DB 초기화 등) 다시 올린다 */
  heal(all) {
    for (const id of Object.keys(this.store.revs)) if (!all?.[id]) { delete this.store.revs[id]; if (this.store.recs.has(id)) this.store.dirty.add(id); }
  }
  body(id) {
    const rec = this.store.recs.get(id), rev = (this.store.revs[id] || 0) + 1;
    return { id, rec, rev, v: { d: JSON.stringify(rec), rev, srv: { '.sv': 'timestamp' } } };
  }
  since() {
    const full = Date.now() - this.store.fullAt > FULL_EVERY || Date.now() < this.store.fullAt;
    return { full, q: full ? {} : { orderBy: '"srv"', startAt: String(Math.max(0, this.store.cursor - REWIND)) } };
  }

  /** 밀린 변경을 올린다. 동시에 한 번만 돈다 */
  push() {
    if (this.pushing) return this.pushing;
    const p = this.pushAll().finally(() => { if (this.pushing === p) this.pushing = null; });
    return (this.pushing = p);
  }
  async pushAll() {
    const bad = new Set(); let err; // 한 항목이 거절돼도 나머지는 계속 올린다
    for (;;) {
      const sent = [...this.store.dirty].filter(id => !bad.has(id)).slice(0, CHUNK).map(id => this.body(id));
      if (!sent.length) break;
      try {
        await this.db('PATCH', '', {}, Object.fromEntries(sent.map(s => [s.id, s.v])));
        this.store.pushed(sent);
      } catch (e) {
        if (e.code !== 'denied' && e.code !== 'server') throw e;
        for (const s of sent) try { await this.pushOne(s.id); } catch (x) { if (x.code !== 'server') throw x; bad.add(s.id); err = x; }
      }
      this.report();
    }
    if (err) throw err;
  }
  async pushOne(id) {
    for (let n = 0, ep = this.store.epoch; n < 6; n++) {
      const cur = this.decode(id, await this.db('GET', '/' + id, {}));
      if (ep !== this.store.epoch) return;
      if (cur) this.store.mergeRemote([{ ...cur, srv: 0 }]); this.store.setRev(id, cur?.rev);
      if (!this.store.dirty.has(id)) return;
      const s = this.body(id);
      try { await this.db('PUT', '/' + id, {}, s.v); this.store.pushed([s]); return; }
      catch (e) { if (e.code !== 'denied') throw e; await sleep(100 + Math.random() * 400); }
    }
    throw new SyncError('server', '서버가 변경을 받지 않습니다. 데이터베이스 규칙을 확인해 주세요.');
  }
  async pull() {
    const { full, q } = this.since(), ep = this.store.epoch;
    const v = await this.db('GET', '', q); if (ep !== this.store.epoch) return;
    this.take(v);
    if (full) { this.heal(v); this.store.fullAt = Date.now(); this.store.save(); }
    this.last = Date.now();
  }

  // ── 연결 유지 ───────────────────────────────────────────
  start() { if (this.ctl || !this.auth?.uid) return; this.ctl = new AbortController(); this.loop(this.ctl.signal); }
  stop() { this.ctl?.abort(); this.ctl = null; this.wake = null; clearTimeout(this.timer); }
  /** 네트워크 복귀·절전 해제·수동 동기화: 기다리지 말고 지금 다시 연결 */
  restart() { this.stop(); this.start(); }

  /** 로컬 변경 → 잠깐 모아서 업로드. 실패하면 연결 루프가 재시도한다 */
  kick() {
    if (!this.ctl || this.state !== 'online') return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push().then(() => { this.last = Date.now(); this.report(); }).catch(() => this.wake?.()), 150);
  }

  async loop(signal) {
    let fail = 0;
    while (!signal.aborted) {
      const conn = new AbortController(), kill = () => conn.abort();
      signal.addEventListener('abort', kill);
      let failed = null;
      try {
        if (this.state !== 'online') this.report('connecting');
        await this.stream(conn, () => {
          if (signal.aborted) return;
          this.last = Date.now(); this.report('online');
          this.wake = kill;
          this.push().then(() => { fail = 0; this.last = Date.now(); this.report(); }).catch(e => { failed = e; kill(); });
        });
      } catch (e) { failed ||= e; }
      signal.removeEventListener('abort', kill); kill();
      if (signal.aborted) return;
      if (failed?.code === 'auth') { this.report('auth', failed.message); this.ctl = null; return; }
      if (failed?.code === 'denied') this.report('error', '서버 권한 오류입니다. 데이터베이스 규칙을 게시했는지 확인해 주세요.');
      else if (failed?.code === 'server') this.report('error', failed.message);
      else if (failed) this.report('offline');
      await sleep(failed ? Math.min(60_000, 1000 * 2 ** fail++) * (0.7 + Math.random() * 0.6) : 200, signal);
    }
  }

  /** SSE 한 번 연결. 첫 데이터가 병합되면 ready() */
  async stream(conn, ready) {
    const { full, q } = this.since(), ep = this.store.epoch;
    let dog; const pet = () => { clearTimeout(dog); dog = setTimeout(() => conn.abort(), DEAD_AFTER); };
    pet();
    try {
      let r;
      for (let i = 0; ; i++) {
        r = await this.fetch(await this.url('', q, i > 0), { headers: { Accept: 'text/event-stream' }, signal: conn.signal, cache: 'no-store' });
        if (r.ok) break;
        const m = await r.text();
        if (i === 0 && r.status === 401 && !/permission/i.test(m)) continue;
        throw new SyncError(/permission/i.test(m) ? 'denied' : r.status >= 500 || r.status === 429 ? 'net' : 'server', m);
      }
      const rd = r.body.getReader(), dec = new TextDecoder();
      let buf = '', first = true;
      for (;;) {
        const { value, done } = await rd.read();
        if (done) return;
        pet(); buf += dec.decode(value, { stream: true });
        for (let i; (i = buf.indexOf('\n\n')) >= 0; buf = buf.slice(i + 2)) {
          const ev = /^event: ?(.*)$/m.exec(buf.slice(0, i))?.[1], data = /^data: ?(.*)$/m.exec(buf.slice(0, i))?.[1];
          if (ep !== this.store.epoch) return;
          if (ev === 'put' || ev === 'patch') {
            const { path, data: v } = JSON.parse(data), key = path.slice(1);
            if (!key) { this.take(v); if (first && full) this.heal(v); }
            else if (!key.includes('/')) { if (v) this.take({ [key]: v }); }
            else { const id = key.split('/')[0]; const cur = await this.db('GET', '/' + id, {}); if (cur) this.take({ [id]: cur }, ep); }
            if (first) { first = false; if (full) { this.store.fullAt = Date.now(); this.store.save(); } ready(); }
            else { this.last = Date.now(); this.report(); if (this.store.dirty.size) this.kick(); }
          } else if (ev === 'auth_revoked') { this.token = null; return; }
          else if (ev === 'cancel') throw new SyncError('denied', 'cancel');
        }
      }
    } catch (e) {
      if (e instanceof SyncError) throw e;
      throw new SyncError('net', '연결이 끊겼습니다.');
    } finally { clearTimeout(dog); }
  }
}
