package kr.haru.core

import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.UUID
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit

/** JSON 파일. 임시 파일에 쓴 뒤 바꿔치기하고 직전본을 .bak 으로 남긴다 */
class JsonFile(private val f: File) {
    @Synchronized fun read(): JSONObject? { for (x in listOf(f, File(f.path + ".bak"))) try { if (x.exists()) return JSONObject(x.readText()) } catch (_: Exception) {}; return null }
    @Synchronized fun write(s: String) {
        val tmp = File(f.path + ".tmp"); f.parentFile?.mkdirs()
        tmp.outputStream().use { it.write(s.toByteArray()); it.fd.sync() }
        if (f.exists()) { val b = File(f.path + ".bak"); b.delete(); f.renameTo(b) }
        if (!tmp.renameTo(f)) throw java.io.IOException("rename")
    }
}

class Remote(val id: String, val rec: Rec?, val rev: Long, val srv: Long)
class Sent(val id: String, val rec: Rec, val rev: Long)

/** web/core/store.js 와 같은 로컬 우선 저장소. 모든 함수는 여러 스레드에서 불러도 된다 */
class Store(private val file: JsonFile, private val seed: JSONArray) {
    private var recs = LinkedHashMap<String, Rec>(); private val revs = HashMap<String, Long>(); private val dirty = LinkedHashSet<String>()
    var cursor = 0L; private set
    var fullAt = 0L; private set
    var uid: String? = null; private set
    private var clock = Clock(UUID.randomUUID().toString().substring(0, 8))
    val listeners = CopyOnWriteArrayList<(List<Rec>, Boolean) -> Unit>()

    init {
        val s = file.read(); reset()
        if (s != null && s.optJSONArray("recs") != null) {
            clock = Clock(s.getString("node")); s.str("hlc")?.let(clock::recv)
            for (j in s.getJSONArray("recs").objects()) Rec.of(j)?.let { recs[it.id] = it }
            s.obj("revs")?.let { r -> for (k in r.keys()) revs[k] = r.getLong(k) }
            s.optJSONArray("dirty")?.let { d -> for (i in 0 until d.length()) if (d.getString(i) in recs) dirty.add(d.getString(i)) }
            cursor = s.optLong("cursor"); fullAt = s.optLong("fullAt"); uid = s.str("uid")
        }
    }
    /** 로그아웃 전에 보낸 요청의 응답이 뒤늦게 섞이지 않게 구분한다 */
    @Volatile var epoch = 0; private set
    private fun reset() { epoch++; recs = LinkedHashMap(); for (j in seed.objects()) Rec.of(JSONObject(j.toString()))?.let { recs[it.id] = it }; revs.clear(); dirty.clear(); cursor = 0; fullAt = 0; uid = null }

    @Synchronized fun snapshot(): Map<String, Rec> = HashMap(recs)
    @Synchronized fun get(id: String) = recs[id]
    @Synchronized fun pending() = if (uid == null) 0 else dirty.size
    @Synchronized fun dirtyIds(n: Int) = dirty.take(n)
    @Synchronized fun isDirty(id: String) = id in dirty
    @Synchronized fun body(id: String): Sent = Sent(id, recs.getValue(id), (revs[id] ?: 0) + 1)

    private fun dump(): String = synchronized(this) {
        JSONObject().put("v", 1).put("node", clock.node).put("hlc", clock.str()).put("recs", JSONArray(recs.values.map { it.json() })).put("revs", JSONObject(revs as Map<*, *>)).put("dirty", JSONArray(dirty)).put("cursor", cursor).put("fullAt", fullAt).put("uid", uid)
    }.toString()
    private var job: ScheduledFuture<*>? = null
    private fun save() { synchronized(io) { if (job == null || job!!.isDone) job = io.schedule({ flush() }, 120, TimeUnit.MILLISECONDS) } }
    /** 프로세스가 곧 끝날 수 있는 곳(리시버·위젯)에서는 직접 불러 바로 기록한다 */
    fun flush() { synchronized(file) { try { file.write(dump()) } catch (e: Exception) { System.err.println("저장 실패: $e") } } }

    fun commit(ops: List<JSONObject>): List<Rec> {
        val changed = ArrayList<Rec>()
        synchronized(this) {
            for (op in ops) {
                val id = op.getString("id"); val old = recs[id]; val f = old?.f?.copy() ?: JSONObject(); val c = old?.c?.copy() ?: JSONObject(); val nf = op.getJSONObject("f"); var any = false
                for (k in nf.keys()) { val v = nf.get(k); if (c.has(k) && same(f.opt(k), v)) continue; f.put(k, v); c.put(k, clock.now()); any = true }
                if (!any) continue
                val r = Rec(id, old?.t ?: op.getString("t"), f, c); recs[id] = r; dirty.add(id); changed.add(r)
            }
        }
        if (changed.isNotEmpty()) { save(); listeners.forEach { it(changed, true) } }
        return changed
    }
    private fun same(a: Any?, b: Any?) = (a ?: JSONObject.NULL).toString() == (b ?: JSONObject.NULL).toString()

    fun mergeRemote(list: List<Remote>, ep: Int = epoch) {
        if (list.isEmpty()) return; val changed = ArrayList<Rec>()
        synchronized(this) {
            if (ep != epoch) return
            for (x in list) {
                if (x.rev >= (revs[x.id] ?: 0)) revs[x.id] = x.rev
                if (x.srv > cursor) cursor = x.srv
                val rec = x.rec ?: continue; if (rec.id != x.id) continue
                for (k in rec.c.keys()) { val h = rec.c.getString(k); if (h.length > 9) clock.recv(h) }
                val m = merge(recs[x.id], rec); if (m.fromB) { recs[x.id] = m.rec; changed.add(m.rec) }
                if (m.ahead) dirty.add(x.id) else dirty.remove(x.id)
            }
        }
        save(); if (changed.isNotEmpty()) listeners.forEach { it(changed, false) }
    }
    fun pushed(l: List<Sent>) { synchronized(this) { for (s in l) { if (s.rev > (revs[s.id] ?: 0)) revs[s.id] = s.rev; if (recs[s.id] === s.rec) dirty.remove(s.id) } }; save() }
    /** 서버에서 방금 읽은 rev 를 그대로 믿는다. 서버가 초기화되어 작아진 경우에도 다시 올릴 수 있다 */
    @Synchronized fun setRev(id: String, rev: Long?, ep: Int) { if (ep == epoch) if (rev != null) revs[id] = rev else revs.remove(id) }
    fun heal(have: Set<String>, ep: Int = epoch) { synchronized(this) { if (ep != epoch) return; for (id in revs.keys.toList()) if (id !in have) { revs.remove(id); if (id in recs) dirty.add(id) }; fullAt = System.currentTimeMillis() }; save() }
    fun bind(u: String) { synchronized(this) { if (uid == u) return; uid = u; revs.clear(); cursor = 0; fullAt = 0; dirty.clear(); for (r in recs.values) if (r.c.keys().asSequence().any { r.c.getString(it).length > 9 }) dirty.add(r.id) }; save() }
    fun wipe() { synchronized(this) { reset() }; flush(); onWipe() }
    var onWipe: () -> Unit = {}

    companion object { private val io = Executors.newSingleThreadScheduledExecutor { Thread(it, "haru-save").apply { isDaemon = true } } }
}
