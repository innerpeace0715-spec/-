export const SOUNDS = [['morning', '아침 하프'], ['bell', '맑은 종'], ['marimba', '마림바'], ['musicbox', '오르골'], ['gentle', '잔잔한 화음'], ['drop', '물방울'], ['digital', '디지털'], ['classic', '자명종']];
const NAMES = Object.fromEntries(SOUNDS);
export const soundName = (k, custom) => (!k ? '기기 기본' : k === 'none' ? '소리 없음' : k.startsWith('uri:') || k.startsWith('file:') ? custom || '직접 고른 소리' : NAMES[k] || NAMES.morning);
export const soundUrl = k => (k?.startsWith('file:') ? '/user-sound/' + encodeURIComponent(k.slice(5)) : `../sounds/${NAMES[k] ? k : 'morning'}.ogg`);
let cur;
export function play(k, volume = 80, loop = false) {
  stop(); if (k === 'none') return;
  const a = cur = new Audio(soundUrl(k)); a.volume = Math.min(1, volume / 100); a.loop = loop;
  a.addEventListener('error', () => { if (cur === a && k !== 'morning') play('morning', volume, loop); });
  a.play().catch(() => {});
}
export function stop() { cur?.pause(); cur = null; }
export const isPlaying = () => !!cur && !cur.paused && cur.currentTime > 0;
