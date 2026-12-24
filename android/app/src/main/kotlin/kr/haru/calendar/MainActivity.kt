package kr.haru.calendar

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import kr.haru.core.*
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.Executors

private const val HOME = "https://appassets.androidplatform.net/web/ui/index.html"

@SuppressLint("SetJavaScriptEnabled")
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView; private lateinit var root: FrameLayout
    private val io = Executors.newCachedThreadPool(); private val tone by lazy { Tone(this) }
    private var link: JSONObject? = null; private var pick: ((JSONObject?) -> Unit)? = null; private var ready = false
    private val askNoti = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> if (!ok && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) go(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)); platform() }
    private val ringtone = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val u = if (Build.VERSION.SDK_INT >= 33) r.data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI, Uri::class.java) else @Suppress("DEPRECATION") r.data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
        pick?.invoke(if (r.resultCode == RESULT_OK && u != null) JSONObject().put("key", "uri:$u").put("name", try { RingtoneManager.getRingtone(this, u)?.getTitle(this) } catch (_: Exception) { null } ?: "갤럭시 벨소리") else null); pick = null
    }
    private val events: (String, Any) -> Unit = { t, d -> if (ready) js("window.__haruEv&&__haruEv(${JSONObject.quote(t)},$d)") }

    override fun onCreate(b: Bundle?) {
        super.onCreate(b); WindowCompat.setDecorFitsSystemWindows(window, false); take(intent)
        val loader = WebViewAssetLoader.Builder().addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web = WebView(this).apply {
            settings.javaScriptEnabled = true; settings.domStorageEnabled = true; settings.textZoom = 100; settings.allowFileAccess = false; settings.allowContentAccess = false; settings.mediaPlaybackRequiresUserGesture = false; overScrollMode = WebView.OVER_SCROLL_NEVER; isVerticalScrollBarEnabled = false
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest) = loader.shouldInterceptRequest(r.url)
                override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = true // 앱 밖 주소로는 이동하지 않는다
                override fun onRenderProcessGone(v: WebView, d: android.webkit.RenderProcessGoneDetail): Boolean { recreate(); return true }
            }
            addJavascriptInterface(Bridge(), "HaruNative")
        }
        root = FrameLayout(this).apply { addView(web, ViewGroup.LayoutParams(-1, -1)) }; setContentView(root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, i -> val s = i.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime()); v.setPadding(s.left, s.top, s.right, s.bottom); WindowInsetsCompat.CONSUMED }
        look(); web.loadUrl(HOME)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) { override fun handleOnBackPressed() { web.evaluateJavascript("!!(window.__haruBack&&__haruBack())") { if (it != "true") moveTaskToBack(true) } } })
        Haru.ui.add(events)
    }
    override fun onStart() { super.onStart(); Haru.hold("ui", true); if (ready) { js("document.dispatchEvent(new Event('visibilitychange'))"); platform() } }
    override fun onStop() { Haru.hold("ui", false); tone.stop(); super.onStop() }
    override fun onResume() {
        super.onResume(); if (ready) platform()
        // 알림 권한이 없어 알람 화면이 못 뜬 경우에도 앱을 열면 끌 수 있다
        if (AlarmService.list.isNotEmpty() && AlarmActivity.shown == null) startActivity(Intent(this, AlarmActivity::class.java))
    }
    override fun onDestroy() { Haru.ui.remove(events); io.shutdown(); web.destroy(); super.onDestroy() }
    override fun onNewIntent(i: Intent) { super.onNewIntent(i); take(i); if (ready) link?.let { js("__haruEv('link',$it)"); link = null } }
    override fun onConfigurationChanged(c: Configuration) { super.onConfigurationChanged(c); look() }

    private fun take(i: Intent?) { val x = JSONObject(); for (k in listOf("id", "occ", "day", "add", "view")) i?.getStringExtra(k)?.let { x.put(k, it) }; if (x.length() > 0) link = x }
    private fun js(s: String) = runOnUiThread { web.evaluateJavascript(s, null) }
    private fun look() {
        val t = Haru.settings.str("theme"); val dark = t == "dark" || t != "light" && (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        val bg = if (dark) Color.BLACK else 0xFFF2F3F7.toInt(); root.setBackgroundColor(bg); web.setBackgroundColor(bg); WindowCompat.getInsetsController(window, root).apply { isAppearanceLightStatusBars = !dark; isAppearanceLightNavigationBars = !dark }
        if (Build.VERSION.SDK_INT < 35) @Suppress("DEPRECATION") { window.statusBarColor = Color.TRANSPARENT; window.navigationBarColor = Color.TRANSPARENT }
    }
    private fun go(i: Intent) { try { startActivity(i) } catch (_: ActivityNotFoundException) { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))) } }
    private fun platform() = Haru.emit("platform", info())

    private fun info(): JSONObject {
        fun p(id: String, label: String, why: String, ok: Boolean) = JSONObject().put("id", id).put("label", label).put("why", why).put("ok", ok)
        val l = JSONArray()
        l.put(p("noti", "알림", "일정 알림을 표시합니다", getSystemService(NotificationManager::class.java).areNotificationsEnabled()))
        if (Build.VERSION.SDK_INT in 31..32) l.put(p("exact", "정확한 알람", "정한 시각에 정확히 울립니다", getSystemService(AlarmManager::class.java).canScheduleExactAlarms()))
        l.put(p("overlay", "다른 앱 위에 표시", "태블릿을 쓰는 중에도 화면 전체에 알림을 띄웁니다", Settings.canDrawOverlays(this@MainActivity)))
        if (Build.VERSION.SDK_INT >= 34) l.put(p("fsi", "전체 화면 알림", "잠금 화면에서 전체 화면으로 울립니다", getSystemService(NotificationManager::class.java).canUseFullScreenIntent()))
        l.put(p("battery", "배터리 사용 제한 없음", "꺼 두면 절전 때 동기화가 늦어집니다", getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)))
        return JSONObject().put("perms", l).put("vibrator", vibrator(this).hasVibrator()).put("version", packageManager.getPackageInfo(packageName, 0).versionName)
    }
    @SuppressLint("BatteryLife", "InlinedApi") private fun permit(id: String) {
        val pkg = Uri.parse("package:$packageName")
        when (id) {
            "noti" -> if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) askNoti.launch(Manifest.permission.POST_NOTIFICATIONS) else go(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))
            "exact" -> go(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkg)); "overlay" -> go(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, pkg))
            "fsi" -> go(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, pkg)); "battery" -> go(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkg))
        }
    }

    /** web/core/api.js 와 같은 이름의 기능 표 */
    private inner class Bridge {
        @JavascriptInterface fun call(id: Int, name: String, args: String) {
            val a = JSONArray(args); fun reply(ok: Boolean, v: Any?) = js("window.__haruCb($id,$ok,${when (v) { null -> "null"; is String -> JSONObject.quote(v); else -> v.toString() }})")
            if (name == "pickSound") { pick = { reply(true, it) }; runOnUiThread { try { ringtone.launch(Intent(RingtoneManager.ACTION_RINGTONE_PICKER).putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALL).putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false).putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, false).putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "알림음")) } catch (_: ActivityNotFoundException) { pick = null; reply(false, "이 기기에는 벨소리 선택기가 없습니다.") } }; return }
            // 데이터 변경은 순서가 중요하므로 부른 순서대로 바로 처리한다
            if (name == "commit") { try { Haru.store.commit(a.getJSONArray(0).objects()); reply(true, null) } catch (e: Exception) { reply(false, e.message ?: "$e") }; return }
            io.execute { try { reply(true, run(name, a)) } catch (e: Exception) { reply(false, e.message ?: "$e") } }
        }
        private fun run(name: String, a: JSONArray): Any? {
            when (name) {
                "snapshot" -> return JSONObject().put("recs", JSONArray(Haru.store.snapshot().values.map { it.json() })).put("settings", Haru.settings).put("sync", Haru.sync.status())
                "platform" -> return info()
                "ready" -> { ready = true; return link.also { link = null } }
                "set" -> { Haru.set(a.getJSONObject(0)); if (a.getJSONObject(0).has("theme")) runOnUiThread { look() } }
                "configure" -> Haru.sync.configure(a.get(0)); "signIn" -> Haru.signIn(a.getString(0), a.getString(1), a.optBoolean(2)); "signOut" -> Haru.signOut(); "resetPassword" -> Haru.sync.resetPassword(a.getString(0)); "syncNow" -> Haru.sync.restart()
                "authInfo" -> { val u = Haru.auth() ?: throw IllegalStateException("먼저 로그인해 주세요."); return JSONObject().put("cfg", u.getJSONObject("cfg")).put("uid", u.getString("uid")).put("token", Haru.sync.idToken()) }
                "preview" -> { val k = a.str(0); runOnUiThread { tone.play(k, Haru.settings.optInt("volume", 100), false) } }; "stopPreview" -> runOnUiThread { tone.stop() }
                "test" -> { val x = Alarm("test${System.currentTimeMillis()}", System.currentTimeMillis(), null, "event", "", System.currentTimeMillis(), false, "알림 테스트", "", a.str(0), null); runOnUiThread { AlarmScheduler.ring(this@MainActivity, listOf(x)) } }
                "permit" -> runOnUiThread { permit(a.getString(0)) }
                "pin" -> { val m = AppWidgetManager.getInstance(this@MainActivity); if (!m.isRequestPinAppWidgetSupported) throw IllegalStateException("홈 화면을 길게 눌러 ‘위젯’에서 추가해 주세요."); m.requestPinAppWidget(ComponentName(this@MainActivity, if (a.getString(0) == "month") MonthWidget::class.java else AgendaWidget::class.java), null, null as PendingIntent?) }
                "copy" -> runOnUiThread { getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("하루캘린더", a.getString(0))) }
                "openUrl" -> { val u = Uri.parse(a.getString(0)); if (u.scheme == "https") runOnUiThread { try { startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (_: ActivityNotFoundException) {} } }
                else -> throw IllegalArgumentException("알 수 없는 요청: $name")
            }
            return null
        }
        private fun JSONArray.str(i: Int): String? = if (isNull(i)) null else optString(i)
    }
}
