package kr.haru.core

import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.time.LocalDate
import kotlin.test.*

class CoreTest {
    private val root = File("../..")
    private val seed get() = JSONArray(File(root, "web/core/seed.json").readText())
    private fun rec(f: String, t: String = "event", c: String = "{}") = Rec("e", t, JSONObject(f), JSONObject(c))
    private fun ms(s: String) = toMs(parseDay(s), parseMin(s.substring(11)))
    private fun tmp() = JsonFile(File.createTempFile("haru", ".json").also { it.delete() })

    @Test fun `반복 규칙이 정답지와 일치`() {
        val v = JSONObject(File(root, "tests/vectors.json").readText()).getJSONArray("recur").objects()
        for (x in v) assertEquals((0 until x.getJSONArray("e").length()).map { x.getJSONArray("e").getString(it) }, expand(parseDay(x.getString("s")), x.getJSONObject("r"), parseDay(x.getString("a")), parseDay(x.getString("b"))).map(LocalDate::toString), x.toString())
        assertEquals(600, v.size)
    }
    @Test fun `알림 시각이 JS 와 같다`() {
        val e = rec("""{"title":"T","w":{"s":"2026-12-24T09:00","e":"2026-12-24T10:00","a":false,"r":{"f":"D","i":1}},"al":[10,0]}""")
        assertEquals(listOf(ms("2026-12-25T09:00"), ms("2026-12-26T08:50")), alarmsBetween(listOf(e), ms("2026-12-25T08:50"), ms("2026-12-26T08:50")).map { it.at })
        val d = rec("""{"w":{"s":"2026-12-24","e":"2026-12-24","a":true,"r":null},"al":[-540,900]}""")
        assertEquals(listOf(ms("2026-12-23T09:00"), ms("2026-12-24T09:00")), alarmsBetween(listOf(d), ms("2026-12-20T00:00"), ms("2026-12-30T00:00")).map { it.at })
        val done = rec("""{"w":{"s":"2026-12-24","r":{"f":"D","i":1}},"al":[0],"dn/2026-12-25":true,"x/2026-12-26":true}""", "task")
        assertEquals(listOf("2026-12-24", "2026-12-27"), alarmsBetween(listOf(done), ms("2026-12-23T12:00"), ms("2026-12-27T12:00")).map { it.occ })
    }
    @Test fun `알림 장부 - 중복 없음, 놓침, 다시 울림`() {
        val s = Store(tmp(), seed); val b = AlarmBook(JSONObject().put("since", ms("2030-01-01T00:00")))
        s.commit(listOf(JSONObject("""{"id":"a","t":"event","f":{"title":"A","w":{"s":"2030-01-01T09:00","e":"2030-01-01T10:00","a":false,"r":null},"al":[0]}}""")))
        assertEquals(ms("2030-01-01T09:00"), b.next(s.snapshot(), ms("2030-01-01T08:00")))
        val r = b.take(s.snapshot(), ms("2030-01-01T09:01")); assertEquals(1, r.ring.size); assertTrue(b.take(s.snapshot(), ms("2030-01-01T09:02")).ring.isEmpty())
        b.snooze(r.ring, 5, ms("2030-01-01T09:02")); val b2 = AlarmBook(JSONObject(b.json().toString())); assertEquals(ms("2030-01-01T09:07"), b2.next(s.snapshot(), ms("2030-01-01T09:02")))
        assertEquals(1, b2.take(s.snapshot(), ms("2030-01-01T09:07")).ring.size)
        assertEquals(1, AlarmBook(JSONObject().put("since", ms("2030-01-01T00:00"))).take(s.snapshot(), ms("2030-01-01T12:00")).missed.size)
        b.snooze(r.ring, 5, ms("2030-01-01T09:10")); s.commit(listOf(JSONObject("""{"id":"a","t":"event","f":{"del":true}}"""))); assertTrue(b.take(s.snapshot(), ms("2030-01-01T09:16")).ring.isEmpty())
    }
    @Test fun `시계를 미래로 돌렸다 되돌려도 알림이 울린다`() {
        val s = Store(tmp(), seed); val b = AlarmBook(JSONObject().put("since", 0)); val now = System.currentTimeMillis() / 60_000 * 60_000 + 3_600_000; val t = java.time.Instant.ofEpochMilli(now).atZone(java.time.ZoneId.systemDefault()).toLocalDateTime().toString().take(16)
        s.commit(listOf(JSONObject("{\"id\":\"a\",\"t\":\"event\",\"f\":{\"title\":\"A\",\"w\":{\"s\":\"$t\",\"e\":\"$t\",\"a\":false,\"r\":null},\"al\":[0]}}")))
        b.take(s.snapshot(), now - 1_000_000); b.take(s.snapshot(), now + 40 * DAY); b.take(s.snapshot(), now - 900_000); assertEquals(now, b.next(s.snapshot(), now - 900_000)); assertEquals(1, b.take(s.snapshot(), now + 1000).ring.size)
    }
    @Test fun `저장 후 복원, 깨진 파일은 직전본으로`() {
        val f = File.createTempFile("haru", ".json"); f.delete(); val s = Store(JsonFile(f), seed)
        s.commit(listOf(JSONObject("""{"id":"a","t":"event","f":{"title":"하나"}}"""))); s.flush(); s.commit(listOf(JSONObject("""{"id":"b","t":"event","f":{"title":"둘"}}"""))); s.flush()
        assertEquals("둘", Store(JsonFile(f), seed).get("b")!!.title); f.writeText("{깨짐"); assertEquals("하나", Store(JsonFile(f), seed).get("a")!!.title)
    }

    // ── 에뮬레이터 (HARU_EMU=1) ──
    private inner class Dev(val file: JsonFile = tmp()) { var auth: JSONObject? = null; val store = Store(file, seed); val sync = Sync(store, { auth }, { auth = it }, {})
        fun set(id: String, f: String) = store.commit(listOf(JSONObject().put("id", id).put("t", "event").put("f", JSONObject(f)))) }
    private fun until(what: String, ms: Long = 8000, f: () -> Boolean) { val t = System.currentTimeMillis(); while (!f()) { if (System.currentTimeMillis() - t > ms) fail("시간 초과: $what"); Thread.sleep(10) } }
    private val cfg = """{"apiKey":"fake","dbUrl":"http://127.0.0.1:9000?ns=demo-haru-default-rtdb","authUrl":"http://127.0.0.1:9099"}"""

    @Test fun `에뮬레이터 동기화 - 실시간, 오프라인 병합, 1회 동기화`() {
        if (System.getenv("HARU_EMU") == null) return
        val a = Dev(); val b = Dev(); val mail = "k${System.nanoTime()}@test.com"
        a.sync.configure(JSONObject(cfg)); b.sync.configure(JSONObject(cfg)); a.set("pre", """{"title":"로그인 전"}""")
        a.sync.signIn(mail, "secret12", true); a.sync.start(); until("연결") { a.sync.state == "online" && a.store.pending() == 0 }
        b.sync.signIn(mail, "secret12", false); b.sync.start(); until("초기 내려받기") { b.store.get("pre") != null }; until("연결") { b.sync.state == "online" }
        val t = System.currentTimeMillis(); a.set("n", """{"title":"원본","loc":"교실"}"""); until("전파") { b.store.get("n") != null }; println("   전파 ${System.currentTimeMillis() - t}ms")
        a.sync.stop(); b.sync.stop(); a.set("n", """{"title":"제목바꿈"}"""); b.set("n", """{"loc":"도서관"}""")
        assertTrue(b.sync.once()); assertTrue(a.sync.once()); assertTrue(b.sync.once())
        for (d in listOf(a, b)) assertEquals("제목바꿈/도서관", d.store.get("n")!!.let { it.title + "/" + it.f.str("loc") })
        a.sync.start(); until("재연결") { a.sync.state == "online" }; repeat(120) { a.set("m${it % 7}", """{"title":"$it"}""") ; if (it % 3 == 0) b.set("m${it % 7}", """{"loc":"$it"}""") }; b.sync.start()
        until("수렴", 15000) { a.store.pending() == 0 && b.store.pending() == 0 && (0..6).all { a.store.get("m$it")?.c?.toString()?.toSortedSet() == b.store.get("m$it")?.c?.toString()?.toSortedSet() && a.store.get("m$it")!!.f.similar(b.store.get("m$it")!!.f) } }
        assertFailsWith<SyncError> { Dev().let { it.sync.configure(JSONObject(cfg)); it.sync.signIn(mail, "wrong-pw", false) } }.also { assertTrue(it.message!!.contains("맞지 않습니다")) }
        a.sync.signOut(); assertEquals(4, a.store.snapshot().size); b.sync.stop()
    }
    @Test fun `연결 코드 해석`() {
        val c = Sync.parseConfig("""const firebaseConfig = { apiKey: "AIzaX", authDomain: "a.firebaseapp.com", databaseURL: "https://p-default-rtdb.asia-southeast1.firebasedatabase.app", projectId: "p" };""")
        assertEquals("https://p-default-rtdb.asia-southeast1.firebasedatabase.app", c.getString("dbUrl")); assertEquals(c.toString(), Sync.parseConfig(Sync.configCode(c)).toString()); assertFailsWith<SyncError> { Sync.parseConfig("""{"apiKey":"a","databaseURL":"https://evil.com"}""") }
    }
}
