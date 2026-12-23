/** 화면이 부를 수 있는 기능 표. 브라우저는 직접, Electron 은 IPC 로 부른다 (Android 는 Bridge.kt 가 같은 이름으로 구현) */
export const api = e => ({
  snapshot: () => e.snapshot(),
  commit: ops => { e.store.commit(ops); },
  set: patch => e.set(patch),
  configure: input => { e.sync.configure(input); },
  signIn: (mail, pw, create) => e.signIn(mail, pw, create),
  signOut: () => e.signOut(),
  resetPassword: mail => e.sync.resetPassword(mail),
  syncNow: () => e.sync.restart(),
  authInfo: async () => ({ cfg: e.authCache.cfg, uid: e.authCache.uid, token: await e.sync.idToken() }),
});
