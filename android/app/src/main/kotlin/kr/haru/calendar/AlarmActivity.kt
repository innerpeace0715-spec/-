package kr.haru.calendar

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.content.res.ColorStateList
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.view.Gravity
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import java.time.LocalDateTime
import kotlin.math.hypot
import kotlin.math.min

/** 잠금 화면과 홈 화면 전체를 덮는 알림 */
class AlarmActivity : Activity() {
    private val main = Handler(Looper.getMainLooper()); private var snooze = 5
    private val d get() = resources.displayMetrics.density
    private fun dp(v: Int) = (v * d).toInt()
    private lateinit var date: TextView; private lateinit var ap: TextView; private lateinit var clock: TextView
    private val tick = object : Runnable { override fun run() { now(); main.postDelayed(this, 1000) } }

    override fun onCreate(b: Bundle?) {
        super.onCreate(b); setShowWhenLocked(true); setTurnScreenOn(true)
        // 상태 표시줄까지 숨기면 시스템이 '전체 화면 보기' 안내창으로 알람을 가리므로, 숨기지 않고 그 아래까지 그린다
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT < 35) @Suppress("DEPRECATION") { window.statusBarColor = Color.TRANSPARENT; window.navigationBarColor = Color.TRANSPARENT }
        if (Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false
        snooze = Haru.settings.optInt("snoozeMin", 5)
        if (AlarmService.list.isEmpty()) { finishAndRemoveTask(); return }
        shown = this; draw()
        if (Build.VERSION.SDK_INT >= 33) onBackInvokedDispatcher.registerOnBackInvokedCallback(0) {} // 뒤로가기로 실수로 꺼지지 않게
    }
    override fun onResume() { super.onResume(); main.post(tick) }
    override fun onPause() { main.removeCallbacks(tick); super.onPause() }
    override fun onDestroy() { if (shown === this) shown = null; super.onDestroy() }
    override fun onConfigurationChanged(c: android.content.res.Configuration) { super.onConfigurationChanged(c); draw() }
    @Deprecated("") override fun onBackPressed() {}
    /** 음량 버튼을 누르면 소리만 멈춘다 */
    override fun onKeyDown(k: Int, e: KeyEvent): Boolean { if (k == KeyEvent.KEYCODE_VOLUME_DOWN || k == KeyEvent.KEYCODE_VOLUME_UP) { AlarmService.me?.hush(); return true }; return super.onKeyDown(k, e) }

    private fun text(s: String, size: Float, bold: Boolean = false, alpha: Float = 1f) = TextView(this).apply { text = s; textSize = size; setTextColor(Color.WHITE); this.alpha = alpha; gravity = Gravity.CENTER; includeFontPadding = false; if (bold) setTypeface(typeface, Typeface.BOLD) }
    private fun pill() = RippleDrawable(ColorStateList.valueOf(0x33FFFFFF), GradientDrawable().apply { cornerRadius = dp(30).toFloat(); setColor(0x26FFFFFF) }, null)
    private fun col(vararg v: View) = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER; v.forEach { addView(it) } }
    private fun rowOf(vararg v: View) = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; v.forEach { addView(it) } }
    private fun now() { val t = LocalDateTime.now(); date.text = "${t.monthValue}월 ${t.dayOfMonth}일 ${"일월화수목금토"[t.dayOfWeek.value % 7]}요일"; ap.text = if (t.hour < 12) "오전" else "오후"; clock.text = "${if (t.hour % 12 == 0) 12 else t.hour % 12}:${t.minute.toString().padStart(2, '0')}" }

    fun draw() {
        val l = AlarmService.list; if (l.isEmpty()) return; val a = l.first(); val short = resources.configuration.screenHeightDp < 620
        date = text("", 18f, alpha = .85f); ap = text("", 24f, alpha = .9f).apply { setPadding(0, 0, dp(12), dp(10)) }; clock = text("", if (short) 72f else 104f).apply { typeface = Typeface.create("sans-serif-light", Typeface.NORMAL) }; now()
        val title = text(a.title.ifEmpty { "(제목 없음)" }, if (short) 28f else 38f, true).apply { maxLines = 3; ellipsize = TextUtils.TruncateAt.END }
        val mid = col(title, text(describe(a), 18f, alpha = .9f).apply { setPadding(0, dp(10), 0, 0) }); l.drop(1).take(4).forEach { mid.addView(text("${it.title}  ${startText(it)}", 16f, alpha = .8f).apply { setPadding(0, dp(8), 0, 0) }) }; if (l.size > 5) mid.addView(text("외 ${l.size - 5}건", 15f, alpha = .7f))
        val go = text("${snooze}분 뒤 다시 울림", 16f, true); fun adj(n: Int) { snooze = (snooze + n * if (snooze + n > 5 || snooze + n == 5 && n < 0 && snooze > 5) 5 else 1).coerceIn(1, 120); go.text = "${snooze}분 뒤 다시 울림" }
        fun btn(v: TextView, w: Int, f: () -> Unit) = v.apply { minWidth = dp(w); height = dp(58); setOnClickListener { f() } }
        val snz = rowOf(btn(text("−", 22f), 56) { adj(-1) }.apply { contentDescription = "줄이기" }, btn(go, 130) { AlarmService.act(this, "snooze", snooze) }, btn(text("+", 22f), 56) { adj(1) }.apply { contentDescription = "늘리기" }).apply { background = pill() }
        val acts = rowOf(snz); if (l.size == 1 && a.t == "task" && a.id != null) acts.addView(btn(text("✓  완료", 16f, true), 110) { AlarmService.act(this, "done") }.apply { background = pill() }, LinearLayout.LayoutParams(-2, dp(58)).apply { marginStart = dp(12) })
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; setBackgroundResource(R.drawable.alarm_bg) }
        // 태블릿의 작업 표시줄이 버튼을 가리지 않게 한다
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, i -> val s = i.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()); v.setPadding(dp(24) + s.left, dp(if (short) 8 else 36) + s.top, dp(24) + s.right, dp(if (short) 12 else 32) + s.bottom); i }
        fun gap(w: Float) = root.addView(View(this), LinearLayout.LayoutParams(1, 0, w))
        root.addView(date); root.addView(rowOf(ap, clock).apply { gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL }); gap(1f); root.addView(mid, LinearLayout.LayoutParams(-1, -2)); gap(1.4f)
        val k = dp(if (short) 150 else 210); root.addView(Knob(this) { AlarmService.act(this, "dismiss") }, LinearLayout.LayoutParams(k, k)); root.addView(text("밀어서 끄기", 14f, alpha = .75f)); root.addView(acts, LinearLayout.LayoutParams(-2, -2).apply { topMargin = dp(if (short) 6 else 22) }); setContentView(root)
    }
    companion object { var shown: AlarmActivity? = null; private set }
}

/** 바깥으로 밀어서 끄는 원. 접근성 도구의 클릭으로도 꺼진다 */
@SuppressLint("ViewConstructor")
private class Knob(c: Context, private val off: () -> Unit) : View(c) {
    private val p = Paint(Paint.ANTI_ALIAS_FLAG); private val d = resources.displayMetrics.density; private var x0 = 0f; private var y0 = 0f; private var pull = 0f; private var held = false; private val t0 = System.currentTimeMillis()
    init { contentDescription = "알림 끄기. 밖으로 밀거나 두 번 누르세요"; isClickable = true; isFocusable = true }
    override fun onDraw(g: Canvas) {
        val cx = width / 2f; val cy = height / 2f; val r = min(cx, cy) * .42f; val ph = ((System.currentTimeMillis() - t0) % 2000) / 2000f
        p.style = Paint.Style.FILL; if (!held) for (o in floatArrayOf(ph, (ph + .5f) % 1)) { p.color = Color.WHITE; p.alpha = ((1 - o) * 55).toInt(); g.drawCircle(cx, cy, r * (1 + o * 1.3f), p) } else { p.color = Color.WHITE; p.alpha = 45; g.drawCircle(cx, cy, r * (1 + pull * 1.35f), p) }
        p.color = Color.WHITE; p.alpha = 255; g.drawCircle(cx, cy, r, p); p.color = 0xFF22335A.toInt(); p.style = Paint.Style.STROKE; p.strokeWidth = 3 * d; p.strokeCap = Paint.Cap.ROUND; val s = r * .3f; g.drawLine(cx - s, cy - s, cx + s, cy + s, p); g.drawLine(cx + s, cy - s, cx - s, cy + s, p); postInvalidateOnAnimation()
    }
    override fun onTouchEvent(e: MotionEvent): Boolean {
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> { x0 = e.x; y0 = e.y; held = true; pull = 0f; parent.requestDisallowInterceptTouchEvent(true) }
            MotionEvent.ACTION_MOVE -> if (held) { pull = (hypot(e.x - x0, e.y - y0) / (90 * d)).coerceAtMost(1f); if (pull >= 1f) { held = false; performClick() } }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> held = false
        }
        return true
    }
    override fun performClick(): Boolean { super.performClick(); off(); return true }
}
