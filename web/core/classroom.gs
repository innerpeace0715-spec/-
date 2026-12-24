/**
 * 하루캘린더 × Google 클래스룸
 * 학교 계정의 Apps Script 에서 실행됩니다. 과제 기한과 제출 여부만 읽어 하루캘린더에 등록합니다.
 *
 * 설치: ① 이 코드를 붙여넣기 → ② 왼쪽 '서비스 +' 에서 Google Classroom API 추가
 *       ③ 위쪽 함수 목록에서 install 선택 후 실행 → 권한 허용
 * 해제: uninstall 실행
 */
var CONFIG = /*CONFIG*/{}/*END*/;

function install() {
  uninstall();
  PropertiesService.getScriptProperties().deleteAllProperties();
  syncClassroom();
  ScriptApp.newTrigger('syncClassroom').timeBased().everyMinutes(15).create();
  Logger.log('설치 완료: 15분마다 과제를 확인합니다.');
}

function uninstall() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'syncClassroom') ScriptApp.deleteTrigger(t); });
}

function syncClassroom() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try { run_(); } finally { lock.releaseLock(); }
}

function run_() {
  var props = PropertiesService.getScriptProperties(), seen = props.getProperties(), token = signIn_(), found = {}, okCourses = {}, count = 0;
  if (!seen['gc-cal']) {
    upsert_(token, 'gc-cal', 'cal', { name: '클래스룸', color: '#1e9e58', ord: 5 }, null);
    props.setProperty('gc-cal', '1');
  }
  pages_(function (p) { return Classroom.Courses.list({ studentId: 'me', courseStates: ['ACTIVE'], pageSize: 100, pageToken: p }); }, 'courses').forEach(function (course) {
    var works, subs = {};
    try {
      works = pages_(function (p) { return Classroom.Courses.CourseWork.list(course.id, { pageSize: 100, pageToken: p }); }, 'courseWork');
      pages_(function (p) { return Classroom.Courses.CourseWork.StudentSubmissions.list(course.id, '-', { userId: 'me', pageSize: 100, pageToken: p }); }, 'studentSubmissions')
        .forEach(function (s) { subs[s.courseWorkId] = s.state; });
    } catch (e) { Logger.log(course.name + ' 건너뜀: ' + e); return; }
    okCourses[course.id] = true;
    works.forEach(function (w) {
      var due = due_(w), id = 'gc-' + w.id;
      if (!due) return; // 기한이 없어졌으면 아래에서 정리한다
      found[id] = true;
      var src = { course: course.id, name: course.name, title: w.title, due: due.text, url: w.alternateLink || '', done: subs[w.id] === 'TURNED_IN' || subs[w.id] === 'RETURNED' };
      var now = JSON.stringify(src), was = null, f = {}, skip = '~' + now;
      if (seen[id] === now) return;
      if (seen[id] && seen[id].charAt(0) !== '~') was = JSON.parse(seen[id]);
      else if (seen[id] === skip && (src.done || due.ms < Date.now())) return;
      else {
        // 처음 보는 과제. 다시 설치했거나 한번 지워졌던 과제라면 서버에 남은 기록과 비교해, 앱에서 고친 내용을 되돌리지 않는다
        var old = get_(token, id);
        if (old && old.f.src) { was = JSON.parse(old.f.src); if (old.f.del === true && /-classrm$/.test(old.c.del)) f.del = null; }
      }
      if (!was && (src.done || due.ms < Date.now())) { props.setProperty(id, skip); return; } // 이미 끝난 과제는 새로 만들지 않는다
      if (!was || was.title !== src.title) f.title = src.title;
      if (!was || was.due !== src.due) f.w = { s: src.due, r: null };
      if (!was || was.name !== src.name) f.loc = src.name;
      if (!was || was.url !== src.url) f.url = src.url;
      if (!was || was.done !== src.done) f.done = src.done ? new Date().toISOString() : null;
      f.src = now;
      upsert_(token, id, 'task', f, { cal: 'gc-cal', al: CONFIG.alarms, notes: '', del: null });
      props.setProperty(id, now); count++;
    });
  });
  // 선생님이 지웠거나 기한을 없앤 과제
  Object.keys(seen).forEach(function (id) {
    if (id === 'gc-cal' || found[id]) return;
    if (seen[id].charAt(0) === '~') { props.deleteProperty(id); return; }
    var was = JSON.parse(seen[id]);
    if (!okCourses[was.course]) return;
    upsert_(token, id, 'task', { del: true }, null);
    props.deleteProperty(id); count++;
  });
  Logger.log('확인 완료: 변경 ' + count + '건');
}

function pages_(fetch, key) {
  var out = [], token;
  do { var r = fetch(token); out = out.concat(r[key] || []); token = r.nextPageToken; } while (token);
  return out;
}

/** 클래스룸의 기한은 UTC. 값이 0 인 항목은 응답에서 빠지므로 dueTime 이 {} 이면 00:00 UTC, 곧 한국 오전 9시다 */
function due_(w) {
  var d = w.dueDate, t = w.dueTime;
  if (!d || !d.year) return null;
  if (!t) {
    var s = d.year + '-' + ('0' + d.month).slice(-2) + '-' + ('0' + d.day).slice(-2) + 'T23:59';
    return { text: s, ms: Date.parse(s + ':00+09:00') };
  }
  var ms = Date.UTC(d.year, d.month - 1, d.day, t.hours || 0, t.minutes || 0);
  return { text: Utilities.formatDate(new Date(ms), 'Asia/Seoul', "yyyy-MM-dd'T'HH:mm"), ms: ms };
}

function itemUrl_(token, id) { return CONFIG.dbUrl + '/users/' + CONFIG.owner + '/items/' + id + '.json?' + (CONFIG.ns ? 'ns=' + CONFIG.ns + '&' : '') + 'auth=' + token; }
function get_(token, id) { var v = JSON.parse(http_(itemUrl_(token, id), { method: 'get' }).getContentText()); return v ? JSON.parse(v.d) : null; }

/** 앱의 필드별 병합 규칙에 맞춰 쓴다. 앱에서 고친 알림·메모는 건드리지 않는다 */
function upsert_(token, id, type, fields, onCreate) {
  var url = itemUrl_(token, id);
  for (var n = 0; n < 5; n++) {
    var cur = JSON.parse(http_(url, { method: 'get' }).getContentText());
    var rec = cur ? JSON.parse(cur.d) : { id: id, t: type, f: {}, c: {} }, ms = Date.now(), cnt = 0;
    for (var k in rec.c) if (rec.c[k].length > 9) ms = Math.max(ms, parseInt(rec.c[k].slice(0, 9), 36) + 1);
    var put = function (f, onlyNew) {
      for (var k in f) if (!onlyNew || !(k in rec.c)) {
        rec.f[k] = f[k];
        rec.c[k] = ('000000000' + ms.toString(36)).slice(-9) + '-' + ('0000' + (cnt++).toString(36)).slice(-4) + '-classrm';
      }
    };
    put(fields, false);
    if (onCreate) put(onCreate, true);
    var res = http_(url, { method: 'put', contentType: 'application/json', payload: JSON.stringify({ d: JSON.stringify(rec), rev: cur ? cur.rev + 1 : 1, srv: { '.sv': 'timestamp' } }) }, true);
    if (res.getResponseCode() === 200) return;
    Utilities.sleep(300);
  }
  throw new Error('저장하지 못했습니다. 앱에서 클래스룸 연결이 유지되고 있는지 확인해 주세요.');
}

function signIn_() {
  var r = http_((CONFIG.authUrl || 'https://identitytoolkit.googleapis.com') + '/v1/accounts:signInWithPassword?key=' + CONFIG.apiKey, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ email: CONFIG.email, password: CONFIG.password, returnSecureToken: true })
  });
  return JSON.parse(r.getContentText()).idToken;
}

function http_(url, opt, soft) {
  opt.muteHttpExceptions = true;
  var r = UrlFetchApp.fetch(url, opt);
  if (!soft && r.getResponseCode() !== 200) throw new Error('서버 응답 ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
  return r;
}
