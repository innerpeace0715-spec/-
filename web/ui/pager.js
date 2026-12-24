// 좌우로 넘기는 3장짜리 화면. 이웃 두 장을 미리 그려 두고 transform 만 움직인다.
export class Pager {
  /** o: { make(key):Element, step(key, dir):key, change(key) } */
  constructor(o) {
    this.o = o; this.el = document.createElement('div'); this.el.className = 'pager';
    this.track = document.createElement('div'); this.track.className = 'track'; this.el.append(this.track);
    this.bind();
  }
  show(key) {
    this.finish(); this.key = key;
    this.track.replaceChildren(...[-1, 0, 1].map(d => this.page(d)));
    this.move(0);
  }
  page(d, later) {
    const p = document.createElement('div'); p.className = 'pg'; p.inert = d !== 0; const key = d ? this.o.step(this.key, d) : this.key;
    const make = () => { if (!p.make) return; p.make = null; p.append(this.o.make(key)); p.after?.(); };
    p.make = make; if (!later) make(); else (window.requestIdleCallback || setTimeout)(make, { timeout: 400 });
    return p;
  }
  /** 미뤄 둔 이웃 장을 지금 그린다 */
  ready() { for (const p of this.track.children) p.make?.(); }
  get cur() { return this.track.children[1]; }
  move(px, anim) {
    this.track.style.transition = anim ? `transform ${anim}ms cubic-bezier(.22,.25,0,1)` : 'none';
    this.track.style.transform = `translate3d(calc(-33.33333% + ${px}px),0,0)`;
  }
  finish() { if (this.pending) { clearTimeout(this.timer); const p = this.pending; this.pending = null; p(); } }
  go(dir, ms = 320) {
    this.finish(); this.ready(); if (!this.el.clientWidth) return;
    const w = this.el.clientWidth;
    this.key = this.o.step(this.key, dir);
    const top = this.cur.querySelector('.scroll')?.scrollTop, next = this.track.children[1 + dir];
    if (top != null) { const s = next.querySelector('.scroll'); if (s) s.scrollTop = top; }
    this.cur.inert = true; next.inert = false;
    void this.track.offsetWidth; this.move(-dir * w, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms);
    this.pending = () => {
      // 지나간 장은 버리고 새 이웃만 그린다. 옮긴 뒤 위치를 되돌리므로 화면은 그대로다
      const fresh = this.page(dir, true);
      if (dir > 0) { this.track.firstChild.remove(); this.track.append(fresh); } else { this.track.lastChild.remove(); this.track.prepend(fresh); }
      this.move(0);
      if (top != null) fresh.after = () => { const s = fresh.querySelector('.scroll'); if (s) s.scrollTop = this.cur.querySelector('.scroll')?.scrollTop ?? top; };
    };
    this.timer = setTimeout(() => this.finish(), ms);
    this.o.change(this.key);
  }
  bind() {
    let s = null; const el = this.el;
    el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || !e.isPrimary) return; s = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, on: false }; });
    el.addEventListener('pointermove', e => {
      if (!s || e.pointerId !== s.id) return; const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!s.on) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { s = null; return; }
        if (Math.abs(dx) < 10) return;
        this.finish(); this.ready(); s.on = true; s.x = e.clientX; el.setPointerCapture(e.pointerId);
      }
      s.dx = e.clientX - s.x; this.move(s.dx);
    });
    const up = e => {
      if (!s || e.pointerId !== s.id) return; const g = s; s = null; if (!g.on) return;
      this.swiped = performance.now();
      const v = (g.dx || 0) / Math.max(1, e.timeStamp - g.t);
      if (e.type === 'pointerup' && (Math.abs(g.dx) > el.clientWidth * .28 || Math.abs(v) > .35 && Math.abs(g.dx) > 24)) this.go(g.dx < 0 ? 1 : -1, 260); else this.move(0, 220);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('click', e => { if (performance.now() - (this.swiped || -1e9) < 80) { e.stopPropagation(); e.preventDefault(); } }, true);
    let acc = 0, last = 0;
    el.addEventListener('wheel', e => {
      const side = Math.abs(e.deltaX) > Math.abs(e.deltaY); if (e.ctrlKey || (!side && !this.o.wheelY)) return;
      e.preventDefault(); const now = e.timeStamp; if (now - last < 260) return;
      acc += side ? e.deltaX : e.deltaY; clearTimeout(this.wt); this.wt = setTimeout(() => { acc = 0; }, 160);
      if (Math.abs(acc) >= 50) { this.go(acc > 0 ? 1 : -1, 260); acc = 0; last = now; }
    }, { passive: false });
  }
}
