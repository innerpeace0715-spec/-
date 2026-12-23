// 어디서 실행되든 같은 모양의 백엔드를 돌려준다: { os, call(name, ...args):Promise, on(cb) }
import { api } from '../core/api.js';

async function web() {
  const { Engine } = await import('../core/engine.js');
  const seed = await (await fetch('../core/seed.json')).json(), K = 'haru:';
  const subs = new Set(), sound = await import('./sound.js');
  const ring = list => subs.forEach(cb => cb('ring', list));
  const e = new Engine({ seed, fetch: (...a) => fetch(...a), onRing: ring, onMissed: l => subs.forEach(cb => cb('missed', l)),
    kv: { get: async k => JSON.parse(localStorage.getItem(K + k)), set: (k, v) => localStorage.setItem(K + k, JSON.stringify(v)) } });
  await e.init(); e.on((t, d) => subs.forEach(cb => cb(t, d)));
  setInterval(() => e.tick(), 5000);
  addEventListener('online', () => e.sync.restart()); addEventListener('offline', () => e.sync.restart());
  const t = { ...api(e), platform: () => ({}), ready: () => null, preview: k => sound.play(k, e.settings.volume), stopPreview: () => sound.stop(),
    test: style => ring([{ key: 'test', id: null, title: '알림 테스트', start: Date.now(), as: style, snd: null }]),
    snooze: (l, m) => e.snooze(l, m), complete: (id, occ) => e.complete(id, occ), openUrl: u => { open(u, '_blank', 'noopener'); }, copy: s => navigator.clipboard.writeText(s) };
  return { os: 'web', engine: e, call: async (n, ...a) => t[n](...a), on: cb => { subs.add(cb); } };
}

function android() {
  const N = window.HaruNative, wait = new Map(), subs = new Set(); let n = 0;
  window.__haruCb = (id, ok, v) => { const w = wait.get(id); wait.delete(id); ok ? w?.[0](v) : w?.[1](new Error(v)); };
  window.__haruEv = (t, d) => subs.forEach(cb => cb(t, d));
  return { os: 'android', on: cb => { subs.add(cb); }, call: (name, ...a) => new Promise((ok, no) => { const id = ++n; wait.set(id, [ok, no]); N.call(id, name, JSON.stringify(a)); }) };
}

export const backend = window.HaruNative ? android() : window.haruDesktop ? { os: 'win', ...window.haruDesktop } : await web();
