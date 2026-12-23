package kr.haru.calendar

import android.app.Application
import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.os.Handler
import android.os.Looper
import androidx.core.content.edit
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import kr.haru.core.*
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.CopyOnWriteArraySet
import java.util.concurrent.TimeUnit

class App : Application() {
    override fun onCreate() {
        super.onCreate(); Haru.init(this)
        val net = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
        WorkManager.getInstance(this).enqueueUniquePeriodicWork("sync", ExistingPeriodicWorkPolicy.KEEP, PeriodicWorkRequestBuilder<SyncWorker>(15, TimeUnit.MINUTES).setConstraints(net).build())
        getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
            private var cur: Network? = null
            override fun onAvailable(n: Network) { val moved = cur != null && cur != n || cur == null && Haru.sync.state == "offline"; cur = n; if (moved && Haru.live) Haru.sync.restart() }
            override fun onLost(n: Network) { if (cur == n) cur = null }
        })
        LiveService.apply(this)
    }
}

/** 15분마다: 서버와 맞추고 알람과 위젯을 다시 계산한다 */
class SyncWorker(c: Context, p: WorkerParameters) : Worker(c, p) {
    override fun doWork(): Result { val ok = Haru.sync.once(); Haru.store.flush(); AlarmScheduler.check(applicationContext); Widgets.refresh(applicationContext); return if (ok || runAttemptCount > 3) Result.success() else Result.retry() }
}

/** 앱 전체가 공유하는 본체. 화면(WebView)·위젯·알람이 모두 이 한 곳의 데이터를 쓴다 */
object Haru {
    lateinit var app: Context; private set
    lateinit var store: Store; private set
    lateinit var sync: Sync; private set
    private lateinit var book: AlarmBook
    private lateinit var alarmFile: JsonFile
    private val prefs by lazy { app.getSharedPreferences("haru", Context.MODE_PRIVATE) }
    private val main = Handler(Looper.getMainLooper())
    val ui = CopyOnWriteArraySet<(String, Any) -> Unit>()
    @Volatile var settings = JSONObject(); private set

    fun init(c: Context) {
        if (::store.isInitialized) return
        app = c.applicationContext; val dir = File(app.filesDir, "haru")
        settings = defaults().also { d -> prefs.getString("settings", null)?.let { s -> val j = JSONObject(s); for (k in j.keys()) d.put(k, j.get(k)) } }
        store = Store(JsonFile(File(dir, "data.json")), JSONArray(app.assets.open("web/core/seed.json").use { it.readBytes().decodeToString() }))
        alarmFile = JsonFile(File(dir, "alarm.json")); val a = alarmFile.read(); book = AlarmBook(a); if (a == null) saveBook()
        sync = Sync(store, { prefs.getString("auth", null)?.let(::JSONObject) }, { v -> prefs.edit(commit = true) { if (v == null) remove("auth") else putString("auth", v.toString()) } }, { emit("sync", it) })
        store.listeners.add { recs, local -> emit("recs", JSONArray(recs.map { it.json() })); touched(); if (local && !live) push() }
        store.onWipe = { emit("reset", JSONArray(store.snapshot().values.map { it.json() })); touched() }
        touched()
    }
    private fun defaults() = JSONObject("""{"theme":"system","weekStart":0,"view":"month","alarmOn":true,"style":"full","sound":"morning","volume":80,"vibrate":true,"vib":"basic","ringMin":3,"snoozeMin":5,"defAlarm":10,"defAllDay":-540,"widgetOpacity":88,"live":false,"asked":false}""")
    fun emit(t: String, d: Any) { for (cb in ui) cb(t, d) }

    @Synchronized fun set(p: JSONObject) {
        val s = settings.copy(); for (k in p.keys()) s.put(k, p.get(k)); settings = s; prefs.edit { putString("settings", s.toString()) }
        emit("settings", s); if (p.has("live")) LiveService.apply(app); if (p.has("widgetOpacity") || p.has("weekStart")) touched(); if (p.has("alarmOn")) AlarmScheduler.plan(app)
    }

    // ── 실시간 연결: 앱 화면이 떠 있거나 '실시간 유지'가 켜진 동안 ──
    private val holders = HashSet<String>()
    val live get() = synchronized(holders) { holders.isNotEmpty() }
    fun hold(who: String, on: Boolean) { val (a, b) = synchronized(holders) { val x = holders.isNotEmpty(); if (on) holders.add(who) else holders.remove(who); x to holders.isNotEmpty() }; if (a != b) if (b) sync.start() else { sync.stop(); store.flush(); if (store.pending() > 0) push() } }
    /** 화면 없이 바뀐 내용(위젯에서 완료 등)은 네트워크가 되는 즉시 올린다 */
    private fun push() { WorkManager.getInstance(app).enqueueUniqueWork("push", ExistingWorkPolicy.APPEND_OR_REPLACE, OneTimeWorkRequestBuilder<SyncWorker>().setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()) }

    /** 데이터가 바뀌면 알람과 위젯을 다시 맞춘다. 연달아 바뀌면 한 번으로 모은다 */
    private val refresh = Runnable { Thread { AlarmScheduler.check(app); Widgets.refresh(app) }.start() }
    private fun touched() { main.removeCallbacks(refresh); main.postDelayed(refresh, 150) }

    // ── 알람 장부 ──
    @Synchronized private fun saveBook() = try { alarmFile.write(book.json().toString()) } catch (_: Exception) {}
    @Synchronized fun due(now: Long): AlarmBook.Due = book.take(store.snapshot(), now).also { if (it.changed) saveBook() }
    @Synchronized fun next(now: Long) = book.next(store.snapshot(), now)
    @Synchronized fun snooze(l: List<Alarm>, min: Int) { book.snooze(l, min); saveBook(); AlarmScheduler.plan(app) }
    @Synchronized private fun resetBook() { book.since = System.currentTimeMillis(); saveBook() }
    fun complete(id: String, occ: String?, on: Boolean = true) { val r = store.get(id) ?: return; if (r.t == "task" && r.alive) { store.commit(listOf(JSONObject().put("id", id).put("t", "task").put("f", doneFields(r, occ, on)))); store.flush() } }

    fun signIn(mail: String, pw: String, create: Boolean) { val fresh = store.uid == null; sync.signIn(mail, pw, create); if (fresh) resetBook(); if (live) sync.start() else push() }
    fun auth(): JSONObject? = prefs.getString("auth", null)?.let(::JSONObject)
    fun signOut() { sync.signOut(); synchronized(this) { book.snoozed = emptyList(); saveBook() }; }
}
