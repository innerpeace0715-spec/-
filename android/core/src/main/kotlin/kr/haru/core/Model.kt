package kr.haru.core

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.temporal.TemporalAdjusters
import java.time.DayOfWeek

// web/core/*.js 와 같은 규칙의 Kotlin 구현. tests/vectors.json 으로 두 구현을 함께 검증한다.

fun JSONObject.str(k: String): String? = if (isNull(k)) null else opt(k)?.toString()
fun JSONObject.obj(k: String): JSONObject? = opt(k) as? JSONObject
fun JSONObject.bool(k: String): Boolean = when (val v = opt(k)) { null, JSONObject.NULL, false, "", 0 -> false; else -> true }
fun JSONObject.copy() = JSONObject().also { n -> for (k in keys()) n.put(k, get(k)) }
fun JSONArray.objects(): List<JSONObject> = (0 until length()).mapNotNull { opt(it) as? JSONObject }

/** 레코드. f(필드 값)와 c(필드별 HLC)는 만든 뒤 고치지 않는다 */
class Rec(val id: String, val t: String, val f: JSONObject, val c: JSONObject) {
    fun json() = JSONObject().put("id", id).put("t", t).put("f", f).put("c", c)
    val alive get() = !f.bool("del")
    val title get() = f.str("title") ?: ""
    val rule get() = f.obj("w")?.obj("r")

    companion object {
        fun of(j: JSONObject?): Rec? {
            val id = j?.opt("id") as? String ?: return null
            val t = j.opt("t") as? String ?: return null
            if (t != "event" && t != "task" && t != "cal") return null
            return Rec(id, t, j.obj("f") ?: return null, j.obj("c") ?: return null)
        }
    }
}

fun hlcMs(h: String?): Long = if (h != null && h.length > 9) h.substring(0, 9).toLongOrNull(36) ?: 0 else 0

class Clock(val node: String) {
    private var ms = 0L
    private var n = 0
    @Synchronized fun now(wall: Long = System.currentTimeMillis()): String { if (wall > ms) { ms = wall; n = 0 } else n++; return str() }
    @Synchronized fun str() = ms.toString(36).padStart(9, '0') + "-" + n.toString(36).padStart(4, '0') + "-" + node
    @Synchronized fun recv(h: String) {
        val m = hlcMs(h); val k = if (h.length >= 14) h.substring(10, 14).toIntOrNull(36) ?: 0 else 0
        if (m > ms) { ms = m; n = k } else if (m == ms && k > n) n = k
    }
}

class Merged(val rec: Rec, val fromB: Boolean, val ahead: Boolean)

fun merge(a: Rec?, b: Rec): Merged {
    if (a == null) return Merged(b, fromB = true, ahead = false)
    val f = a.f.copy(); val c = a.c.copy(); var fromB = false; var ahead = false
    for (k in b.c.keys()) {
        val bc = b.c.getString(k); val ac = if (a.c.has(k)) a.c.getString(k) else null
        if (ac == null || bc > ac) { c.put(k, bc); f.put(k, b.f.opt(k) ?: JSONObject.NULL); fromB = true } else if (bc < ac) ahead = true
    }
    for (k in a.c.keys()) if (!b.c.has(k)) ahead = true
    return Merged(Rec(a.id, a.t, f, c), fromB, ahead)
}

// ── 날짜 ──
fun parseDay(s: String): LocalDate = LocalDate.of(s.substring(0, 4).toInt(), s.substring(5, 7).toInt(), s.substring(8, 10).toInt())
fun parseMin(s: String) = s.substring(0, 2).toInt() * 60 + s.substring(3, 5).toInt()
val LocalDate.sun get() = dayOfWeek.value % 7 // 0=일
fun toMs(d: LocalDate, min: Int, z: ZoneId = ZoneId.systemDefault()) = LocalDateTime.of(d, java.time.LocalTime.MIDNIGHT).plusMinutes(min.toLong()).atZone(z).toInstant().toEpochMilli()
fun msDay(ms: Long, z: ZoneId = ZoneId.systemDefault()): LocalDate = Instant.ofEpochMilli(ms).atZone(z).toLocalDate()

private fun nthDay(y: Int, m: Int, n: Int, wd: Int): LocalDate {
    val dow = DayOfWeek.of(if (wd == 0) 7 else wd); val first = LocalDate.of(y, m, 1)
    return if (n > 0) first.with(TemporalAdjusters.firstInMonth(dow)).plusWeeks((n - 1).toLong()) else first.with(TemporalAdjusters.lastInMonth(dow))
}

fun expand(start: LocalDate, r: JSONObject?, from0: LocalDate, to0: LocalDate): List<LocalDate> {
    if (r == null) return if (start < from0 || start > to0) emptyList() else listOf(start)
    val out = ArrayList<LocalDate>(); val i = maxOf(1, r.optInt("i", 1)).toLong()
    val s0 = start.toEpochDay(); var to = to0.toEpochDay(); r.str("u")?.let { to = minOf(to, parseDay(it).toEpochDay()) }
    val from = maxOf(from0.toEpochDay(), s0); if (from > to) return out
    fun push(d: LocalDate) { val e = d.toEpochDay(); if (e in from..to) out.add(d) }
    val a = LocalDate.ofEpochDay(from)
    when (r.str("f")) {
        "D" -> { var d = s0 + (from - s0 + i - 1) / i * i; while (d <= to) { out.add(LocalDate.ofEpochDay(d)); d += i } }
        "W" -> {
            val arr = r.optJSONArray("d"); val days = (if (arr != null && arr.length() > 0) (0 until arr.length()).map { arr.getInt(it) } else listOf(start.sun)).distinct().sorted()
            val w0 = s0 - start.sun; val step = 7 * i; var w = w0 + maxOf(0, (from - w0) / step) * step
            while (w <= to) { for (x in days) push(LocalDate.ofEpochDay(w + x)); w += step }
        }
        "M" -> {
            val base = start.year * 12L + start.monthValue - 1; var t = base + maxOf(0, (a.year * 12L + a.monthValue - 1 - base) / i) * i; val n = r.optInt("n", 0)
            while (true) {
                val first = LocalDate.of((t / 12).toInt(), (t % 12).toInt() + 1, 1); if (first.toEpochDay() > to) break
                if (n != 0) push(nthDay(first.year, first.monthValue, n, start.sun)) else if (start.dayOfMonth <= first.lengthOfMonth()) push(first.withDayOfMonth(start.dayOfMonth))
                t += i
            }
        }
        "Y" -> {
            var y = start.year + maxOf(0, (a.year - start.year) / i) * i
            while (true) {
                val m = LocalDate.of(y.toInt(), start.monthValue, 1); if (LocalDate.of(y.toInt(), 1, 1).toEpochDay() > to) break
                if (start.dayOfMonth <= m.lengthOfMonth()) push(m.withDayOfMonth(start.dayOfMonth)); y += i
            }
        }
    }
    return out
}

/** 화면에 놓이는 한 회차. occ 는 예외·완료 기록의 열쇠인 원래 날짜 */
class Inst(val rec: Rec, val occ: String?, val s: LocalDate?, val e: LocalDate?, val sm: Int, val em: Int, val all: Boolean, val done: Boolean)

fun instances(rec: Rec, from: LocalDate, to: LocalDate): List<Inst> {
    val w = rec.f.obj("w") ?: return emptyList(); val ws = w.str("s") ?: return emptyList(); if (!rec.alive) return emptyList()
    val s = parseDay(ws); val timed = ws.length > 10 && !w.bool("a"); val task = rec.t == "task"; val we = if (task) null else w.str("e"); val r = w.obj("r")
    val span = if (we == null) 0L else maxOf(0, parseDay(we).toEpochDay() - s.toEpochDay())
    val sm = if (timed) parseMin(ws.substring(11)) else 0
    val em = if (timed) (if (we == null || we.length < 16) sm else parseMin(we.substring(11))) else 1440
    return expand(s, r, from.minusDays(span), to).mapNotNull { d ->
        val occ = d.toString()
        if (r != null && rec.f.opt("x/$occ") == true) null
        else Inst(rec, occ, d, d.plusDays(span), sm, em, !timed, task && (if (r != null) rec.f.opt("dn/$occ") == true else rec.f.bool("done")))
    }
}

// ── 알림 ──
class Alarm(val key: String, val at: Long, val id: String?, val t: String, val occ: String, val start: Long, val all: Boolean, val title: String, val loc: String, val style: String?, val sound: String?, val wake: Long = 0) {
    fun json(): JSONObject = JSONObject().put("key", key).put("at", at).put("id", id).put("t", t).put("occ", occ).put("start", start).put("all", all).put("title", title).put("loc", loc).put("as", style).put("snd", sound).put("wake", wake)
    fun waking(ms: Long) = Alarm(key, at, id, t, occ, start, all, title, loc, style, sound, ms)
    companion object {
        fun of(j: JSONObject) = Alarm(j.getString("key"), j.optLong("at"), j.str("id"), j.str("t") ?: "event", j.str("occ") ?: "", j.optLong("start"), j.optBoolean("all"), j.str("title") ?: "", j.str("loc") ?: "", j.str("as"), j.str("snd"), j.optLong("wake"))
        fun list(s: String?): List<Alarm> = if (s == null) emptyList() else JSONArray(s).objects().map(::of)
        fun pack(l: List<Alarm>) = JSONArray(l.map { it.json() }).toString()
    }
}

/** (from, to] 에 울릴 알림. 알림 시각이 지난 뒤 만들거나 고친 일정은 제외한다 */
fun alarmsBetween(recs: Collection<Rec>, from: Long, to: Long, ignoreEdit: Boolean = false, z: ZoneId = ZoneId.systemDefault()): List<Alarm> {
    val out = ArrayList<Alarm>()
    for (r in recs) {
        if (r.t != "event" && r.t != "task") continue
        val al = r.f.optJSONArray("al") ?: continue; if (al.length() == 0 || !r.alive || r.f.obj("w") == null) continue
        val ms = (0 until al.length()).map { al.getLong(it) }.distinct()
        val a = msDay(from + minOf(0, ms.min()) * 60_000, z).minusDays(1); val b = msDay(to + maxOf(0, ms.max()) * 60_000, z).plusDays(1)
        val edited = (if (ignoreEdit) 0 else maxOf(hlcMs(r.c.str("w")), hlcMs(r.c.str("al")))).let { if (it > to) 0 else it } // 시계가 빠른 기기가 남긴 미래 시각은 믿지 않는다
        for (o in instances(r, a, b)) {
            if (o.done) continue; val start = toMs(o.s!!, o.sm, z)
            for (m in ms) { val at = start - m * 60_000; if (at > from && at <= to && at > edited) out.add(Alarm("${r.id}|${o.occ}|$m|$at", at, r.id, r.t, o.occ!!, start, o.all, r.title, r.f.str("loc") ?: "", r.f.str("as"), r.f.str("snd"))) }
        }
    }
    return out.sortedWith(compareBy({ it.at }, { it.key }))
}

const val DAY = 86_400_000L
const val LATE = 5 * 60_000L

/** 무엇을 이미 울렸는지, 무엇이 다시 울릴 차례인지 기억한다 (web/core/engine.js 의 tick 과 같은 규칙) */
class AlarmBook(j: JSONObject?) {
    val fired = HashMap<String, Long>().also { m -> j?.obj("fired")?.let { f -> for (k in f.keys()) m[k] = f.getLong(k) } }
    var snoozed: List<Alarm> = j?.optJSONArray("snoozed")?.objects()?.map(Alarm::of) ?: emptyList()
    var since: Long = j?.optLong("since") ?: System.currentTimeMillis()
    fun json(): JSONObject = JSONObject().put("fired", JSONObject(fired as Map<*, *>)).put("snoozed", JSONArray(snoozed.map { it.json() })).put("since", since)

    private var seen = 0L
    /** 기기 시계를 미래로 돌렸다가 되돌린 경우: 그 사이 '울렸다'고 적은 앞날의 알림을 되살린다 */
    private fun rewind(now: Long): Boolean {
        val ahead = fired.values.any { it > now }; val back = now < seen - 60_000; seen = now
        if (!ahead && !back && since <= now) return false
        fired.values.removeAll { it > now }; since = now; snoozed = snoozed.map { if (it.wake > now + 3 * 3_600_000L) it.waking(now) else it }; return true
    }
    class Due(val ring: List<Alarm>, val missed: List<Alarm>, val changed: Boolean)
    fun take(recs: Map<String, Rec>, now: Long): Due {
        val moved = rewind(now)
        val due = alarmsBetween(recs.values, maxOf(since, now - DAY), now).filter { it.key !in fired }; val woke = snoozed.filter { it.wake <= now }
        if (due.isEmpty() && woke.isEmpty()) return Due(emptyList(), emptyList(), moved)
        for (a in due) fired[a.key] = a.at
        fired.entries.removeAll { it.value < now - 2 * DAY }; snoozed = snoozed.filter { it.wake > now }
        val ok = woke.filter { valid(recs, it) }
        return Due(due.filter { now - it.at <= LATE } + ok.filter { now - it.wake <= LATE }, due.filter { now - it.at > LATE } + ok.filter { now - it.wake > LATE }, true)
    }
    private fun valid(recs: Map<String, Rec>, a: Alarm): Boolean { val r = recs[a.id ?: return true] ?: return false; return alarmsBetween(listOf(r), a.at - 1, a.at, true).any { it.key == a.key } }
    fun next(recs: Map<String, Rec>, now: Long): Long? = listOfNotNull(alarmsBetween(recs.values, now, now + 40 * DAY, true).firstOrNull { it.key !in fired }?.at, snoozed.minOfOrNull { it.wake }).minOrNull()
    fun snooze(l: List<Alarm>, min: Int, now: Long = System.currentTimeMillis()) { snoozed = snoozed + l.map { it.waking(now + min * 60_000L) } }
}

/** 할 일 완료 표시를 바꾸는 필드 */
fun doneFields(rec: Rec, occ: String?, on: Boolean): JSONObject =
    if (rec.rule != null && occ != null) JSONObject().put("dn/$occ", if (on) true else JSONObject.NULL) else JSONObject().put("done", if (on) Instant.now().toString() else JSONObject.NULL)
