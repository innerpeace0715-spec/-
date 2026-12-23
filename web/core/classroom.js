// 클래스룸 연결: 스크립트 전용 계정을 만들고, 그 계정이 'gc-' 과제 항목만 다루도록 서버에 등록한 뒤
// 붙여넣을 Apps Script 코드를 만든다.
import { newId } from './model.js';

/** info: { cfg, uid, token } */
const link = (i, id = '') => `${i.cfg.dbUrl}/users/${i.uid}/link${id && '/' + id}.json?${new URLSearchParams({ ...(i.cfg.ns ? { ns: i.cfg.ns } : {}), auth: i.token })}`;
async function ok(p) {
  let r; try { r = await p; } catch { throw new Error('인터넷에 연결할 수 없습니다.'); }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(/permission/i.test(JSON.stringify(j)) ? '서버 규칙이 예전 버전입니다. 데이터베이스 규칙을 다시 게시해 주세요.'
    : /ADMIN_ONLY/.test(JSON.stringify(j)) ? '새 가입이 막혀 있습니다. Firebase 콘솔에서 사용자 만들기를 잠시 허용해 주세요.' : '서버 오류: ' + (j?.error?.message || j?.error || r.status));
  return j;
}
export const linked = async info => Object.values((await ok(fetch(link(info)))) || {}).length > 0;
export async function unlink(info) {
  for (const id of Object.keys((await ok(fetch(link(info)))) || {})) await ok(fetch(link(info, id), { method: 'DELETE' }));
}
export async function makeScript(info, template, alarms) {
  const { cfg, uid } = info, email = `classroom-${newId()}@haru.invalid`, password = newId() + newId();
  const base = cfg.authUrl ? cfg.authUrl + '/identitytoolkit.googleapis.com' : 'https://identitytoolkit.googleapis.com';
  const j = await ok(fetch(`${base}/v1/accounts:signUp?key=${encodeURIComponent(cfg.apiKey)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) }));
  await unlink(info); // 이전에 복사한 스크립트는 더 이상 쓰지 못한다
  await ok(fetch(link(info, j.localId), { method: 'PUT', body: JSON.stringify(new Date().toISOString()) }));
  const conf = { apiKey: cfg.apiKey, dbUrl: cfg.dbUrl, owner: uid, email, password, alarms, ...(cfg.authUrl ? { authUrl: base, ns: cfg.ns } : {}) };
  return template.replace(/\/\*CONFIG\*\/[\s\S]*?\/\*END\*\//, () => JSON.stringify(conf, null, 2));
}
