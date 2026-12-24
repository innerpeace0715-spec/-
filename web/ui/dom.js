export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const k in props || {}) {
    const v = props[k]; if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'css') for (const p in v) el.style.setProperty(p, v[p]);
    else if (k === 'class') el.className += ' ' + v;
    else if (k in el && k !== 'list' && !k.includes('-') && k !== 'role') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids); return el;
}
const add = (el, kids) => { for (const k of kids) if (Array.isArray(k)) add(el, k); else if (k != null && k !== false) el.append(k); };
export const fill = (el, ...kids) => { el.replaceChildren(); add(el, kids); return el; };
export const $ = (s, r = document) => r.querySelector(s);

const P = {
  menu: 'M4 7h16M4 12h16M4 17h10', left: 'M14.5 6 8.5 12l6 6', right: 'M9.5 6l6 6-6 6', down: 'M6 9.5l6 6 6-6', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6 6 18',
  search: 'M10.8 4.5a6.3 6.3 0 1 0 0 12.6 6.3 6.3 0 0 0 0-12.6zM15.6 15.6 20 20', check: 'M5.5 12.5l4.3 4.3 8.7-9.3', bell: 'M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5zM10 20.5h4',
  repeat: 'M5 11V9.5A3.5 3.5 0 0 1 8.5 6H18m-3-3 3 3-3 3M19 13v1.5a3.5 3.5 0 0 1-3.5 3.5H6m3 3-3-3 3-3', pin: 'M12 21s6.5-5.8 6.5-11a6.5 6.5 0 0 0-13 0C5.5 15.2 12 21 12 21zM12 12.2a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z',
  note: 'M6 5h12M6 10h12M6 15h7', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.5l3 1.8', sound: 'M5 10v4h3l4 3.5v-11L8 10zM15.5 9.3a4 4 0 0 1 0 5.4M18 7a7.2 7.2 0 0 1 0 10', gear: 'M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6zM10.4 3.5h3.2l.5 2.3 1.6.9 2.2-.7 1.6 2.8-1.7 1.6v1.8l1.7 1.6-1.6 2.8-2.2-.7-1.6.9-.5 2.3h-3.2l-.5-2.3-1.6-.9-2.2.7-1.6-2.8 1.7-1.6v-1.8L4.500 8.800l1.600-2.800 2.200.700 1.600-.900z',
  cloud: 'M7 18.5a4 4 0 0 1-.4-8 5.500 5.500 0 0 1 10.600-.900A4.500 4.500 0 0 1 16.800 18.500z', trash: 'M5 7h14M9.500 7V4.500h5V7M7 7l.8 12.500h8.400L17 7M10.300 10.500v5.500M13.700 10.500v5.500', star: 'M12 4.200l2.400 4.900 5.400.8-3.900 3.800.900 5.400-4.800-2.500-4.800 2.500.900-5.400L4.200 9.900l5.400-.8z',
  lock: 'M7 11V8.500a5 5 0 0 1 10 0V11M5.500 11h13v9h-13z', cap: 'M3 9.500 12 5l9 4.500-9 4.500zM7 12v4c1.500 1.300 3.200 2 5 2s3.500-.7 5-2v-4', palette: 'M12 4a8 8 0 1 0 0 16c1.500 0 1.800-1 1.300-2-.6-1.300.2-2.500 1.700-2.500h2A3 3 0 0 0 20 12.500C20 7.800 16.400 4 12 4zM8 12h.01M10 8.500h.01M14.500 8.500h.01',
  link: 'M10 14l4-4M8.500 11 6.700 12.800a3.200 3.200 0 0 0 4.500 4.500L13 15.500M11 8.500l1.800-1.800a3.200 3.200 0 0 1 4.500 4.500L15.500 13', widget: 'M4.500 4.500h6.500V11H4.500zM13 4.500h6.500V11H13zM4.500 13H11v6.500H4.500zM13 13h6.500v6.500H13z', today: 'M5 6.500h14V19H5zM5 10h14M9 4v4M15 4v4',
};
export function icon(n) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i i-' + n); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', P[n]); s.append(p); return s;
}
export const ibtn = (n, label, onclick, cls = '') => h('button.ib', { type: 'button', 'aria-label': label, title: label, onclick, class: cls }, icon(n));

// ── 겹쳐 뜨는 화면(시트·대화상자). 뒤로가기/Esc 는 맨 위 것부터 닫는다 ──
const stack = [];
export const topLayer = () => stack[stack.length - 1];
export function layer(cls, content, { onclose, label, guard } = {}) {
  const prev = document.activeElement;
  const box = h('div.box', { role: 'dialog', 'aria-modal': 'true', 'aria-label': label || '', tabIndex: -1 }, content);
  const el = h('div.layer', { class: cls }, box);
  let done = false;
  const self = { el, box, close(force) {
    if (done) return; if (!force && guard && !guard()) return; done = true;
    stack.splice(stack.indexOf(self), 1); el.classList.remove('in'); el.classList.add('out');
    setTimeout(() => el.remove(), 240); prev?.isConnected && prev.focus({ preventScroll: true }); onclose?.();
  } };
  // 바깥에서 눌러 바깥에서 뗀 경우에만 닫는다 (글자 선택하다 놓쳐서 닫히는 일 방지)
  let down = false; el.addEventListener('pointerdown', e => { down = e.target === el; }); el.addEventListener('click', e => { if (down && e.target === el) self.close(); });
  el.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const f = [...box.querySelectorAll('button,input,textarea,select,[tabindex="0"]')].filter(x => !x.disabled && x.offsetParent);
    if (!f.length) return; const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === a || document.activeElement === box)) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); }
  });
  document.body.append(el); stack.push(self); void el.offsetWidth; el.classList.add('in'); box.focus({ preventScroll: true });
  return self;
}
export function back() { const t = topLayer(); if (!t) return false; t.close(); return true; }

export function ask(title, buttons, text) {
  return new Promise(res => {
    let v = null;
    const l = layer('dialog', [h('h3', null, title), text && h('p', null, text), h('div.btns', { class: buttons.length > 2 ? 'stack' : '' },
      buttons.map(([label, val, cls]) => h('button.tb', { type: 'button', class: cls || '', onclick: () => { v = val; l.close(true); } }, label)))], { label: title, onclose: () => res(v) });
  });
}
export function choose(title, options, current) {
  return new Promise(res => {
    let v; const l = layer('dialog', [h('h3', null, title), h('div.opts', { role: 'radiogroup' }, options.map(([val, label]) =>
      h('button.opt', { type: 'button', role: 'radio', 'aria-checked': String(val === current), onclick: () => { v = val; l.close(true); } }, h('span.radio'), label))),
      h('div.btns', null, h('button.tb', { type: 'button', onclick: () => l.close(true) }, '취소'))], { label: title, onclose: () => res(v) });
  });
}
let tEl, tTimer;
export function toast(msg, action, fn) {
  tEl?.remove(); clearTimeout(tTimer);
  const el = tEl = h('div.toast', { role: 'status' }, h('span', null, msg), action && h('button', { type: 'button', onclick: () => { el.remove(); fn(); } }, action));
  document.body.append(el); tTimer = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 250); }, action ? 6000 : 2800);
}
export const toggleSwitch = (on, label, fn) => { const b = h('button.sw', { type: 'button', role: 'switch', 'aria-checked': String(!!on), 'aria-label': label, onclick: e => { e.stopPropagation(); const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v); fn(v); } }); return b; };
export const seg = (opts, cur, fn, label) => { const el = h('div.seg', { role: 'radiogroup', 'aria-label': label }, opts.map(([v, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === cur), onclick: e => { for (const b of el.children) b.setAttribute('aria-checked', b === e.currentTarget); fn(v); } }, t))); return el; };
