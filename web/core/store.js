import { Clock, merge, isRec, newId } from './model.js';

/** 로컬 우선 저장소. 모든 변경은 먼저 여기에 기록되고, 동기화는 뒤에서 dirty 목록을 비운다. */
export class Store {
  /** io: { load():Promise<object|null>, save(object):void } */
  constructor(io, seed) { this.io = io; this.seed = seed; this.subs = new Set(); this.reset(newId().slice(0, 8)); }

  reset(node) {
    this.epoch = (this.epoch || 0) + 1; // 로그아웃 전에 보낸 요청의 응답이 뒤늦게 섞이지 않게 구분한다
    this.recs = new Map(this.seed.map(r => [r.id, structuredClone(r)]));
    this.revs = {}; this.dirty = new Set(); this.cursor = 0; this.fullAt = 0; this.uid = null;
    this.clock = new Clock(node);
  }

  async init() {
    const s = await this.io.load();
    if (!s || !Array.isArray(s.recs)) return;
    this.reset(s.node);
    for (const r of s.recs) if (isRec(r)) this.recs.set(r.id, r);
    this.revs = s.revs || {}; this.dirty = new Set((s.dirty || []).filter(id => this.recs.has(id)));
    this.cursor = s.cursor || 0; this.fullAt = s.fullAt || 0; this.uid = s.uid || null;
    if (s.hlc) this.clock.recv(s.hlc);
  }

  dump() {
    return { v: 1, node: this.clock.node, hlc: this.clock.str(), recs: [...this.recs.values()], revs: this.revs, dirty: [...this.dirty], cursor: this.cursor, fullAt: this.fullAt, uid: this.uid };
  }
  save() { this.io.save(this.dump()); }
  on(cb) { this.subs.add(cb); return () => this.subs.delete(cb); }
  emit(recs, local, reset) { for (const cb of this.subs) cb(recs, local, reset); }

  /** ops: [{ id, t, f:{필드:값} }] — 한 번에 저장되고 한 번만 알린다 */
  commit(ops) {
    const changed = [];
    for (const { id, t, f } of ops) {
      const old = this.recs.get(id);
      const rec = old ? { ...old, f: { ...old.f }, c: { ...old.c } } : { id, t, f: {}, c: {} };
      let any = false;
      for (const k in f) {
        const v = f[k] === undefined ? null : f[k];
        if (k in rec.c && JSON.stringify(rec.f[k]) === JSON.stringify(v)) continue;
        rec.f[k] = v; rec.c[k] = this.clock.now(); any = true;
      }
      if (!any) continue;
      this.recs.set(id, rec); this.dirty.add(id); changed.push(rec);
    }
    if (changed.length) { this.save(); this.emit(changed, true); }
    return changed;
  }

  /** 서버에서 받은 [{ id, rec, rev, srv }] 를 병합한다 */
  mergeRemote(list, epoch = this.epoch) {
    if (epoch !== this.epoch) return;
    const changed = [];
    for (const { id, rec, rev, srv } of list) {
      if (rev >= (this.revs[id] || 0)) this.revs[id] = rev;
      if (srv > this.cursor) this.cursor = srv;
      if (!isRec(rec) || rec.id !== id) continue;
      for (const k in rec.c) if (rec.c[k].length > 9) this.clock.recv(rec.c[k]);
      const m = merge(this.recs.get(id), rec);
      if (m.fromB) { this.recs.set(id, m.rec); changed.push(m.rec); }
      if (m.ahead) this.dirty.add(id); else this.dirty.delete(id);
    }
    if (list.length) this.save();
    if (changed.length) this.emit(changed, false);
  }

  /** 서버에서 방금 읽은 rev 를 그대로 믿는다. 서버가 초기화되어 작아진 경우에도 다시 올릴 수 있다 */
  setRev(id, rev) { if (rev) this.revs[id] = rev; else delete this.revs[id]; }
  /** 업로드 성공. 전송 중에 다시 고쳐진 레코드는 dirty 로 남긴다 */
  pushed(sent) {
    for (const { id, rec, rev } of sent) {
      if (rev > (this.revs[id] || 0)) this.revs[id] = rev;
      if (this.recs.get(id) === rec) this.dirty.delete(id);
    }
    this.save();
  }

  /** 로그인한 계정에 저장소를 묶는다. 로그인 전에 만든 내용은 그 계정으로 올라간다. */
  bind(uid) {
    if (this.uid === uid) return;
    this.uid = uid; this.revs = {}; this.cursor = 0; this.fullAt = 0;
    this.dirty = new Set([...this.recs.values()].filter(r => Object.values(r.c).some(h => h.length > 9)).map(r => r.id));
    this.save();
  }
  wipe() { this.reset(this.clock.node); this.save(); this.emit([...this.recs.values()], false, true); }
}
