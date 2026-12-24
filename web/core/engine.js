import { Store } from './store.js';
import { Sync } from './sync.js';
import { alarmsBetween, DAY } from './alarms.js';
import { alive } from './recur.js';

export const DEFAULTS = {
  theme: 'system', weekStart: 0, view: 'month',
  alarmOn: true, style: 'full', sound: 'morning', volume: 80, vibrate: true, vib: 'basic', ringMin: 3, snoozeMin: 5,
  defAlarm: 10, defAllDay: -540,
  widgetOn: true, widgetMode: 'desktop', widgetOpacity: 88, widgetLock: false, widgetShow: 'both', autostart: true, trayHint: false,
};
export const LATE = 5 * 6e4; // 이보다 늦게 발견한 알림은 울리지 않고 '놓친 알림'으로 알려 준다

/** 화면이 없는 본체: 저장 + 동기화 + 알림 판정. Electron 메인 프로세스와 브라우저가 함께 쓴다. */
export class Engine {
  /** kv: { get(key):Promise<any>, set(key, val) }, onRing(list), onMissed(list) */
  constructor({ kv, fetch, seed, onRing, onMissed }) {
    this.kv = kv; this.onRing = onRing; this.onMissed = onMissed; this.subs = new Set();
    this.store = new Store({ load: () => kv.get('data'), save: d => kv.set('data', d) }, seed);
    this.authCache = null;
    this.sync = new Sync({ store: this.store, fetch, authIO: { get: () => this.authCache, set: a => { this.authCache = a; kv.set('auth', a); } }, onStatus: s => this.emit('sync', s) });
    this.store.on((recs, _, reset) => { this.emit(reset ? 'reset' : 'recs', recs); });
  }
  on(cb) { this.subs.add(cb); return () => this.subs.delete(cb); }
  emit(type, data) { for (const cb of this.subs) cb(type, data); }

  async init() {
    this.settings = { ...DEFAULTS, ...(await this.kv.get('settings')) };
    this.authCache = (await this.kv.get('auth')) || null;
    const a = (await this.kv.get('alarm')) || {};
    this.fired = a.fired || {}; this.snoozed = a.snoozed || []; this.since = a.since || Date.now();
    this.saveAlarm();
    await this.store.init();
    this.sync.start();
  }
  snapshot() { return { recs: [...this.store.recs.values()], settings: this.settings, sync: this.sync.status() }; }
  set(patch) { Object.assign(this.settings, patch); this.kv.set('settings', this.settings); this.emit('settings', this.settings); }
  saveAlarm() { this.kv.set('alarm', { fired: this.fired, snoozed: this.snoozed, since: this.since }); }

  async signIn(email, pw, create) {
    const fresh = !this.store.uid;
    await this.sync.signIn(email, pw, create);
    // 새 기기에 처음 내려받은 지난 일정들이 한꺼번에 '놓친 알림'으로 뜨지 않게 한다
    if (fresh) { this.since = Date.now(); this.saveAlarm(); }
  }
  async signOut() { this.sync.signOut(); this.snoozed = []; this.saveAlarm(); }

  /** 지금 처리할 알림을 판정한다. 수 초마다, 그리고 데이터가 바뀔 때 호출한다 */
  tick(now = Date.now()) {
    this.rewind(now);
    const due = alarmsBetween(this.store.recs.values(), Math.max(this.since, now - DAY), now).filter(a => !(a.key in this.fired));
    const woke = this.snoozed.filter(a => a.wake <= now);
    if (!due.length && !woke.length) return;
    for (const a of due) this.fired[a.key] = a.at;
    for (const k in this.fired) if (this.fired[k] < now - 2 * DAY) delete this.fired[k];
    this.snoozed = this.snoozed.filter(a => a.wake > now);
    this.saveAlarm();
    if (!this.settings.alarmOn) return;
    const ok = woke.filter(a => this.valid(a)), ring = [], missed = [];
    for (const a of due) (now - a.at > LATE ? missed : ring).push(a);
    for (const a of ok) (now - a.wake > LATE ? missed : ring).push(a);
    if (ring.length) this.onRing(ring);
    if (missed.length) this.onMissed(missed);
  }
  /** 기기 시계를 미래로 돌렸다가 되돌린 경우: 그 사이 '울렸다'고 적은 앞날의 알림을 되살린다 */
  rewind(now) {
    const ahead = Object.keys(this.fired).filter(k => this.fired[k] > now), back = this.seen && now < this.seen - 6e4; this.seen = now;
    if (!ahead.length && !back && this.since <= now) return;
    for (const k of ahead) delete this.fired[k];
    this.since = now; this.snoozed = this.snoozed.map(a => (a.wake > now + 3 * 36e5 ? { ...a, wake: now } : a)); this.saveAlarm();
  }
  /** 다시 울림 대기 중에 지워지거나 완료되거나 시간이 바뀐 일정은 울리지 않는다 */
  valid(a) {
    if (!a.id) return true;
    const r = this.store.recs.get(a.id);
    return !!r && alarmsBetween([{ ...r, c: {} }], a.at - 1, a.at).some(x => x.key === a.key);
  }
  snooze(list, min) { const wake = Date.now() + min * 6e4; for (const a of list) this.snoozed.push({ ...a, wake }); this.saveAlarm(); }
  /** 알람 화면에서 할 일을 바로 완료 */
  complete(id, occ) {
    const r = this.store.recs.get(id);
    if (r && r.t === 'task' && alive(r)) this.store.commit([{ id, t: 'task', f: r.f.w?.r ? { ['dn/' + occ]: true } : { done: new Date().toISOString() } }]);
  }
}
