package kr.haru.core

import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL
import java.net.URLEncoder
import java.util.Base64
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.withLock
import kotlin.random.Random

class SyncError(val code: String, msg: String) : Exception(msg)

/** web/core/sync.js 와 같은 규약의 Firebase REST + SSE 동기화 */
class Sync(private val store: Store, private val authGet: () -> JSONObject?, private val authSet: (JSONObject?) -> Unit, private val onStatus: (JSONObject) -> Unit) {
    @Volatile var state = "off"; private set
    @Volatile private var msg = ""; @Volatile private var last = 0L
    @Volatile private var token: String? = null; @Volatile private var tokenExp = 0L
    private val pushLock = ReentrantLock(); private val authLock = Any()
    private var loop: Loop? = null

    init { store.listeners.add { _, local -> if (local) { report(); kick() } } }

    fun status(): JSONObject { val a = authGet(); val cfg = a?.obj("cfg"); return JSONObject().put("state", state).put("msg", msg).put("last", last).put("pending", store.pending()).put("email", if (a?.str("uid") != null) a.str("email") else JSONObject.NULL).put("configured", cfg != null).put("code", cfg?.let(::configCode) ?: JSONObject.NULL) }
    private fun report(s: String? = null, m: String = "") { if (s != null) { state = s; msg = m }; onStatus(status()) }

    // ── HTTP ──
    private fun open(url: String, method: String, body: String?, type: String = "application/json", read: Int = 30_000): HttpURLConnection {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 15_000; c.readTimeout = read; c.useCaches = false
        // HttpURLConnection 은 PATCH 를 못 보내는 환경이 있어 Firebase 가 지원하는 우회 헤더를 쓴다
        if (method == "PATCH") { c.requestMethod = "POST"; c.setRequestProperty("X-HTTP-Method-Override", "PATCH") } else c.requestMethod = method
        if (body != null) { c.doOutput = true; c.setRequestProperty("Content-Type", type); c.outputStream.use { it.write(body.toByteArray()) } }
        return c
    }
    private fun text(c: HttpURLConnection) = (if (c.responseCode < 400) c.inputStream else c.errorStream)?.use { it.readBytes().decodeToString() } ?: ""
    private fun post(url: String, body: String, type: String = "application/json"): JSONObject {
        val (code, s) = try { val c = open(url, "POST", body, type, 20_000); try { c.responseCode to text(c) } finally { c.disconnect() } } catch (e: IOException) { throw SyncError("net", "인터넷에 연결할 수 없습니다.") }
        val j = try { JSONObject(s) } catch (_: Exception) { JSONObject() }
        if (code !in 200..299) throw SyncError(if (code >= 500 || code == 429) "net" else "auth", authMessage(j.obj("error")?.str("message") ?: j.str("error") ?: "$code"))
        return j
    }
    private fun host(cfg: JSONObject, name: String) = cfg.str("authUrl")?.let { "$it/$name" } ?: "https://$name"

    fun configure(input: Any) { val cfg = parseConfig(input); stop(); token = null; authSet(JSONObject().put("cfg", cfg)); report("off") }
    private fun cfg() = authGet()?.obj("cfg") ?: throw SyncError("config", "먼저 서버 연결 정보를 입력해 주세요.")

    fun signIn(email: String, pw: String, create: Boolean) {
        val cfg = cfg(); val j = post("${host(cfg, "identitytoolkit.googleapis.com")}/v1/accounts:${if (create) "signUp" else "signInWithPassword"}?key=${enc(cfg.getString("apiKey"))}", JSONObject().put("email", email.trim()).put("password", pw).put("returnSecureToken", true).toString())
        stop(); val uid = j.getString("localId"); if (store.uid != null && store.uid != uid) store.wipe()
        authSet(JSONObject().put("cfg", cfg).put("email", j.str("email")).put("uid", uid).put("refresh", j.getString("refreshToken")))
        token = j.getString("idToken"); tokenExp = System.currentTimeMillis() + (j.getString("expiresIn").toLong() - 300) * 1000; store.bind(uid)
    }
    fun resetPassword(email: String) { val cfg = cfg(); post("${host(cfg, "identitytoolkit.googleapis.com")}/v1/accounts:sendOobCode?key=${enc(cfg.getString("apiKey"))}", JSONObject().put("requestType", "PASSWORD_RESET").put("email", email.trim()).toString()) }
    fun signOut() { val cfg = authGet()?.obj("cfg"); stop(); token = null; authSet(cfg?.let { JSONObject().put("cfg", it) }); store.wipe(); last = 0; report("off") }

    fun idToken(force: Boolean = false): String = synchronized(authLock) {
        token?.let { if (!force && System.currentTimeMillis() < tokenExp) return it }
        val a = authGet(); val refresh = a?.str("refresh") ?: throw SyncError("auth", "다시 로그인해 주세요."); val cfg = a.getJSONObject("cfg")
        val j = post("${host(cfg, "securetoken.googleapis.com")}/v1/token?key=${enc(cfg.getString("apiKey"))}", "grant_type=refresh_token&refresh_token=${enc(refresh)}", "application/x-www-form-urlencoded")
        tokenExp = System.currentTimeMillis() + (j.getString("expires_in").toLong() - 300) * 1000
        j.str("refresh_token")?.let { if (it != refresh) authSet(a.copy().put("refresh", it)) }
        j.getString("id_token").also { token = it }
    }
    private fun url(path: String, q: Map<String, String>, force: Boolean): String {
        val a = authGet() ?: throw SyncError("auth", "다시 로그인해 주세요."); val cfg = a.getJSONObject("cfg"); val p = LinkedHashMap(q); cfg.str("ns")?.let { p["ns"] = it }; p["auth"] = idToken(force)
        return "${cfg.getString("dbUrl")}/users/${a.getString("uid")}/items$path.json?" + p.entries.joinToString("&") { "${it.key}=${enc(it.value)}" }
    }
    private fun db(method: String, path: String, q: Map<String, String> = emptyMap(), body: String? = null): String {
        var i = 0
        while (true) {
            val (code, s) = try { val c = open(url(path, q, i > 0), method, body); try { c.responseCode to text(c) } finally { c.disconnect() } } catch (e: IOException) { throw SyncError("net", "인터넷에 연결할 수 없습니다.") }
            if (code in 200..299) return s
            val denied = s.contains("permission", true); if (i++ == 0 && code == 401 && !denied) continue
            throw SyncError(if (denied) "denied" else if (code >= 500 || code == 429) "net" else "server", "서버 오류: ${s.take(120).ifEmpty { "$code" }}")
        }
    }

    // ── 데이터 ──
    private fun decode(id: String, v: JSONObject?): Remote? = try { v?.str("d")?.let { Remote(id, Rec.of(JSONObject(it)), v.optLong("rev"), v.optLong("srv")) } } catch (_: Exception) { null }
    private fun parse(s: String): JSONObject? = if (s.isBlank() || s.trim() == "null") null else JSONObject(s)
    private fun take(o: JSONObject?, ep: Int) { if (o != null) store.mergeRemote(o.keys().asSequence().mapNotNull { decode(it, o.obj(it)) }.toList(), ep) }
    private fun wire(s: Sent) = JSONObject().put("d", s.rec.json().toString()).put("rev", s.rev).put("srv", JSONObject().put(".sv", "timestamp"))
    private class Since(val full: Boolean, val q: Map<String, String>)
    private fun since(): Since { val now = System.currentTimeMillis(); val full = now - store.fullAt > DAY || now < store.fullAt; return Since(full, if (full) emptyMap() else mapOf("orderBy" to "\"srv\"", "startAt" to "${maxOf(0, store.cursor - 10_000)}")) }

    fun push() = pushLock.withLock {
        val bad = HashSet<String>(); var err: SyncError? = null // 한 항목이 거절돼도 나머지는 계속 올린다
        while (true) {
            val ids = store.dirtyIds(40 + bad.size).filter { it !in bad }.take(40); if (ids.isEmpty()) break; val sent = ids.map(store::body)
            try { db("PATCH", "", body = JSONObject().also { o -> sent.forEach { o.put(it.id, wire(it)) } }.toString()); store.pushed(sent) }
            catch (e: SyncError) { if (e.code != "denied" && e.code != "server") throw e; for (id in ids) try { pushOne(id) } catch (x: SyncError) { if (x.code != "server") throw x; bad.add(id); err = x } }
            report()
        }
        err?.let { throw it }
    }
    private fun pushOne(id: String) {
        val ep = store.epoch
        repeat(6) {
            val cur = decode(id, parse(db("GET", "/$id"))); if (ep != store.epoch) return; if (cur != null) store.mergeRemote(listOf(Remote(id, cur.rec, cur.rev, 0)), ep); store.setRev(id, cur?.rev, ep)
            if (!store.isDirty(id)) return; val s = store.body(id)
            try { db("PUT", "/$id", body = wire(s).toString()); store.pushed(listOf(s)); return } catch (e: SyncError) { if (e.code != "denied") throw e; Thread.sleep(100 + Random.nextLong(400)) }
        }
        throw SyncError("server", "서버가 변경을 받지 않습니다. 데이터베이스 규칙을 확인해 주세요.")
    }
    fun pull() { val ep = store.epoch; val s = since(); val o = parse(db("GET", "", s.q)); take(o, ep); if (s.full) store.heal(o?.keys()?.asSequence()?.toSet() ?: emptySet(), ep) }

    /** 백그라운드용 1회 동기화. 실시간 연결이 살아 있으면 할 일이 없다 */
    fun once(): Boolean {
        if (authGet()?.str("uid") == null) return true
        return try { if (state != "online") pull(); push(); last = System.currentTimeMillis(); if (loop == null) report("offline") else report(); true }
        catch (e: SyncError) { if (e.code == "auth") report("auth", e.message!!) else if (e.code != "net") report("error", e.message!!); e.code != "net" }
    }

    // ── 실시간 연결 ──
    @Synchronized fun start() { if (loop != null || authGet()?.str("uid") == null) return; loop = Loop().also { it.start() } }
    @Synchronized fun stop() { loop?.quit(); loop = null; if (state == "online" || state == "connecting") state = "offline" }
    fun restart() { stop(); start() }
    private fun kick() { loop?.kick() }

    private inner class Loop : Thread("haru-sync") {
        @Volatile private var dead = false; @Volatile private var conn: HttpURLConnection? = null
        private val pusher = java.util.concurrent.Executors.newSingleThreadScheduledExecutor { Thread(it, "haru-push").apply { isDaemon = true } }
        @Volatile private var failed: Exception? = null; @Volatile private var fail = 0
        init { isDaemon = true }
        fun quit() { dead = true; interrupt(); pusher.shutdown(); val c = conn; Thread { try { c?.disconnect() } catch (_: Exception) {} }.start() }
        fun kick() { if (this@Sync.state == "online" && !dead) up(150) }
        private fun up(delay: Long) { try { pusher.schedule({ try { push(); fail = 0; last = System.currentTimeMillis(); if (!dead) report() } catch (e: Exception) { failed = e; try { conn?.disconnect() } catch (_: Exception) {} } }, delay, java.util.concurrent.TimeUnit.MILLISECONDS) } catch (_: java.util.concurrent.RejectedExecutionException) {} }

        override fun run() {
            while (!dead) {
                failed = null; var err: Exception? = null
                try { if (this@Sync.state != "online") report("connecting"); stream { last = System.currentTimeMillis(); report("online"); up(0) } } catch (e: Exception) { err = e }
                if (dead) return; val e = failed ?: err
                when ((e as? SyncError)?.code ?: if (e != null) "net" else "") {
                    "auth" -> { synchronized(this@Sync) { if (loop === this) loop = null }; report("auth", e!!.message!!); return }
                    "denied" -> report("error", "서버 권한 오류입니다. 데이터베이스 규칙을 게시했는지 확인해 주세요."); "server" -> report("error", e!!.message!!); "net" -> report("offline")
                }
                try { sleep(if (e != null) (minOf(60_000, 1000L shl minOf(fail++, 6)) * (0.7 + Random.nextDouble() * 0.6)).toLong() else 200) } catch (_: InterruptedException) {}
            }
        }
        private fun stream(ready: () -> Unit) {
            val ep = store.epoch; val s = since(); var i = 0; var c: HttpURLConnection
            while (true) {
                c = open(url("", s.q, i > 0), "GET", null, read = 75_000); c.setRequestProperty("Accept", "text/event-stream"); conn = c
                if (dead) { c.disconnect(); return }
                val code = c.responseCode; if (code == 200) break
                val t = text(c); val denied = t.contains("permission", true); if (i++ == 0 && code == 401 && !denied) continue
                throw SyncError(if (denied) "denied" else if (code >= 500 || code == 429) "net" else "server", t.take(200))
            }
            try {
                c.inputStream.bufferedReader().use { rd ->
                    var ev = ""; var first = true
                    while (!dead) {
                        val line = rd.readLine() ?: return
                        if (line.startsWith("event:")) { ev = line.substring(6).trim(); if (ev == "auth_revoked") { token = null; return }; if (ev == "cancel") throw SyncError("denied", "cancel") }
                        else if (line.startsWith("data:") && (ev == "put" || ev == "patch")) {
                            val j = JSONObject(line.substring(5)); val key = j.getString("path").trimStart('/'); val v = j.obj("data")
                            if (key.isEmpty()) { take(v, ep); if (first && s.full) store.heal(v?.keys()?.asSequence()?.toSet() ?: emptySet(), ep) }
                            else if (!key.contains('/')) { if (v != null) take(JSONObject().put(key, v), ep) } else { val id = key.substringBefore('/'); parse(db("GET", "/$id"))?.let { take(JSONObject().put(id, it), ep) } }
                            if (first) { first = false; ready() } else { last = System.currentTimeMillis(); report(); if (store.pending() > 0) up(150) }
                        }
                    }
                }
            } finally { c.disconnect() }
        }
    }

    companion object {
        private fun enc(s: String) = URLEncoder.encode(s, "UTF-8")
        private val AUTH = mapOf("EMAIL_NOT_FOUND" to "가입되지 않은 이메일입니다.", "INVALID_PASSWORD" to "비밀번호가 맞지 않습니다.", "INVALID_LOGIN_CREDENTIALS" to "이메일 또는 비밀번호가 맞지 않습니다.", "EMAIL_EXISTS" to "이미 가입된 이메일입니다. 로그인해 주세요.",
            "WEAK_PASSWORD" to "비밀번호는 6자 이상이어야 합니다.", "INVALID_EMAIL" to "이메일 형식이 올바르지 않습니다.", "MISSING_PASSWORD" to "비밀번호를 입력해 주세요.", "TOO_MANY_ATTEMPTS_TRY_LATER" to "시도가 너무 많습니다. 잠시 후 다시 해 주세요.",
            "OPERATION_NOT_ALLOWED" to "Firebase 콘솔에서 이메일/비밀번호 로그인을 켜 주세요.", "CONFIGURATION_NOT_FOUND" to "Firebase 콘솔에서 Authentication 을 시작해 주세요.", "USER_DISABLED" to "사용이 중지된 계정입니다.", "ADMIN_ONLY_OPERATION" to "새 가입이 막혀 있습니다. 기존 계정으로 로그인해 주세요.")
        fun authMessage(raw: String) = AUTH[raw.split(' ', ':')[0]] ?: if (raw.contains("api key", true)) "API 키가 올바르지 않습니다." else "로그인하지 못했습니다. ($raw)"
        fun configCode(c: JSONObject) = "haru1." + Base64.getEncoder().encodeToString(JSONObject().put("apiKey", c.str("apiKey")).put("dbUrl", c.str("dbUrl")).toString().toByteArray())
        fun parseConfig(input: Any): JSONObject {
            val c = if (input is JSONObject) input else { val s = input.toString().trim()
                if (s.startsWith("haru1.")) try { JSONObject(String(Base64.getMimeDecoder().decode(s.substring(6)))) } catch (_: Exception) { throw SyncError("config", "연결 코드가 올바르지 않습니다.") }
                else JSONObject().put("apiKey", Regex("apiKey[\"']?\\s*:\\s*[\"']([^\"']+)").find(s)?.groupValues?.get(1)).put("dbUrl", Regex("databaseURL[\"']?\\s*:\\s*[\"']([^\"']+)").find(s)?.groupValues?.get(1)) }
            val key = c.str("apiKey")?.trim().orEmpty(); val db = c.str("dbUrl")?.trim().orEmpty().trimEnd('/')
            if (key.isEmpty() || db.isEmpty()) throw SyncError("config", "API 키와 데이터베이스 주소가 모두 필요합니다.")
            val u = try { URI(db) } catch (_: Exception) { null }; val h = u?.host ?: throw SyncError("config", "데이터베이스 주소가 올바르지 않습니다."); val local = h == "127.0.0.1" || h == "localhost" || h == "10.0.2.2"
            if (!local && !(u.scheme == "https" && (h.endsWith(".firebaseio.com") || h.endsWith(".firebasedatabase.app")))) throw SyncError("config", "데이터베이스 주소는 https://….firebasedatabase.app 형태여야 합니다.")
            val out = JSONObject().put("apiKey", key).put("dbUrl", "${u.scheme}://$h${if (u.port > 0) ":${u.port}" else ""}")
            if (local) { out.put("ns", u.query?.substringAfter("ns=") ?: c.str("ns")); out.put("authUrl", c.str("authUrl")) }
            return out
        }
    }
}
