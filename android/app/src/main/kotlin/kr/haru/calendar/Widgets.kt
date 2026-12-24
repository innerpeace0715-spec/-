package kr.haru.calendar

import android.app.Activity
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import androidx.core.content.edit
import kr.haru.core.*
import org.json.JSONObject
import java.time.LocalDate
import java.time.YearMonth
import java.time.temporal.ChronoUnit

private const val WD = "일월화수목금토"

/** 위젯이 그릴 내용 (web/core/query.js 와 같은 기준) */
class Board(recs: Map<String, Rec>) {
    private val cals = recs.values.filter { it.t == "cal" && it.alive }.associateBy { it.id }
    private val items = recs.values.filter { it.t != "cal" && it.alive && cals[it.f.str("cal")]?.f?.bool("hide") != true }
    fun color(r: Rec) = try { Color.parseColor(cals[r.f.str("cal")]?.f?.str("color") ?: "#3e82f7") } catch (_: Exception) { 0xFF3E82F7.toInt() }
    fun between(a: LocalDate, b: LocalDate): List<Inst> = items.flatMap { instances(it, a, b) }.sortedWith(compareBy<Inst> { it.s == it.e }.thenBy { it.rec.t == "task" }.thenBy { it.s }.thenBy { !it.all }.thenBy { it.sm }.thenBy { it.rec.title })

    /** 구역 제목(String) 또는 회차(Inst) */
    fun agenda(t: LocalDate, now: Int): List<Any> {
        val out = ArrayList<Any>(); fun sec(name: String, l: List<Inst>) { if (l.isNotEmpty()) { out.add(name); out.addAll(l) } }
        fun ev(d: LocalDate) = between(d, d).filter { it.rec.t == "event" }.sortedWith(compareBy({ !it.all }, { it.sm }))
        sec("오늘 일정", ev(t).filter { it.all || it.e!! > t || it.em >= now }); sec("내일 일정", ev(t.plusDays(1)))
        val late = ArrayList<Inst>(); val today = ArrayList<Inst>(); val soon = ArrayList<Inst>(); val none = ArrayList<Inst>()
        for (r in items) {
            if (r.t != "task") continue
            val o = if (r.f.obj("w") == null) Inst(r, null, null, null, 0, 0, true, r.f.bool("done")) else if (r.rule != null) instances(r, t, t.plusDays(7)).firstOrNull { !it.done } ?: continue else instances(r, LocalDate.of(1970, 1, 1), LocalDate.of(2200, 1, 1)).firstOrNull() ?: continue
            if (o.done) continue; val s = o.s; if (s == null) none.add(o) else if (s < t) late.add(o) else if (s == t) today.add(o) else if (s < t.plusDays(7)) soon.add(o)
        }
        val by = compareBy<Inst> { it.s }.thenBy { !it.rec.f.bool("star") }.thenBy { it.all }.thenBy { it.sm }
        sec("기한 지남", late.sortedWith(by)); sec("오늘 할 일", today.sortedWith(by)); sec("다가오는 할 일", soon.sortedWith(by)); sec("날짜 없는 할 일", none.sortedWith(compareBy({ !it.rec.f.bool("star") }, { it.rec.title })))
        return out
    }
}

object Widgets {
    fun refresh(c: Context) {
        val m = AppWidgetManager.getInstance(c)
        m.getAppWidgetIds(ComponentName(c, AgendaWidget::class.java)).takeIf { it.isNotEmpty() }?.let { ids -> ids.forEach { AgendaWidget.draw(c, m, it) }; @Suppress("DEPRECATION") m.notifyAppWidgetViewDataChanged(ids, R.id.list) }
        m.getAppWidgetIds(ComponentName(c, MonthWidget::class.java)).forEach { MonthWidget.draw(c, m, it) }
    }
    fun open(c: Context, code: Int, vararg x: Pair<String, String>): PendingIntent = PendingIntent.getActivity(c, code, Intent(c, MainActivity::class.java).setAction("w$code").setFlags(Intent.FLAG_ACTIVITY_NEW_TASK).apply { x.forEach { putExtra(it.first, it.second) } }, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    fun back(v: RemoteViews) = v.setInt(R.id.bg, "setImageAlpha", Haru.settings.optInt("widgetOpacity", 88) * 255 / 100)
}

/** 위젯 목록의 누르기를 받는 보이지 않는 화면. 체크는 여기서 바로 처리하고 끝낸다 */
class WidgetClick : Activity() {
    override fun onCreate(b: Bundle?) {
        super.onCreate(b); val id = intent.getStringExtra("id"); val occ = intent.getStringExtra("occ")
        if (intent.getStringExtra("do") == "done" && id != null) { Haru.complete(id, occ); Widgets.refresh(this) }
        else startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).apply { for (k in listOf("id", "occ", "day", "view")) intent.getStringExtra(k)?.let { putExtra(k, it) } })
        finish()
    }
}

class AgendaWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = ids.forEach { draw(c, m, it) }
    companion object {
        fun draw(c: Context, m: AppWidgetManager, id: Int) {
            val t = LocalDate.now(); val v = RemoteViews(c.packageName, R.layout.w_agenda); Widgets.back(v)
            v.setTextViewText(R.id.date, "${t.monthValue}월 ${t.dayOfMonth}일 (${WD[t.sun]})"); v.setOnClickPendingIntent(R.id.date, Widgets.open(c, 100, "day" to "$t", "view" to "month")); v.setOnClickPendingIntent(R.id.add, Widgets.open(c, 101, "add" to "task", "day" to "$t"))
            @Suppress("DEPRECATION") v.setRemoteAdapter(R.id.list, Intent(c, AgendaService::class.java).setData(Uri.parse("haru://w/$id"))); v.setEmptyView(R.id.list, R.id.empty)
            v.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(c, 102, Intent(c, WidgetClick::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION), PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)); m.updateAppWidget(id, v)
        }
    }
}

class AgendaService : RemoteViewsService() {
    override fun onGetViewFactory(i: Intent): RemoteViewsFactory = object : RemoteViewsFactory {
        private var l: List<Any> = emptyList(); private lateinit var b: Board; private var t = LocalDate.now()
        override fun onCreate() {}
        override fun onDataSetChanged() { t = LocalDate.now(); val n = java.time.LocalTime.now(); b = Board(Haru.store.snapshot()); l = b.agenda(t, n.hour * 60 + n.minute) }
        override fun onDestroy() {}
        override fun getCount() = l.size
        override fun getViewAt(p: Int): RemoteViews {
            val x = l.getOrNull(p) ?: return RemoteViews(packageName, R.layout.w_head)
            if (x !is Inst) return RemoteViews(packageName, R.layout.w_head).apply { setTextViewText(R.id.head, x as String); setTextColor(R.id.head, getColor(if (x == "기한 지남") R.color.sun else R.color.sub)) }
            val v = RemoteViews(packageName, R.layout.w_row); val r = x.rec; val task = r.t == "task"; val s = x.s
            v.setViewVisibility(R.id.check, if (task) View.VISIBLE else View.GONE); v.setViewVisibility(R.id.bar, if (task) View.GONE else View.VISIBLE); v.setInt(if (task) R.id.check else R.id.bar, "setColorFilter", b.color(r))
            v.setTextViewText(R.id.title, (if (task && r.f.bool("star")) "★ " else "") + r.title.ifEmpty { "(제목 없음)" })
            val day = if (!task || s == null || s == t) null else if (s == t.plusDays(1)) "내일" else "${s.monthValue}월 ${s.dayOfMonth}일 (${WD[s.sun]})"; val tm = if (x.all) if (task) null else "하루 종일" else if (task || x.sm == x.em && s == x.e) time(x.sm) else "${time(x.sm)} – ${time(x.em)}"
            val sub = listOfNotNull(listOfNotNull(day, tm).joinToString(" ").ifEmpty { null }, r.f.str("loc")?.ifEmpty { null }).joinToString(" · "); v.setTextViewText(R.id.sub, sub); v.setViewVisibility(R.id.sub, if (sub.isEmpty()) View.GONE else View.VISIBLE)
            fun fill(done: Boolean) = Intent().putExtra("id", r.id).putExtra("occ", x.occ).putExtra("day", x.occ ?: "$t").apply { if (done) putExtra("do", "done") else if (s == null) putExtra("view", "tasks") }
            v.setOnClickFillInIntent(R.id.row, fill(false)); if (task) { v.setOnClickFillInIntent(R.id.check, fill(true)); v.setContentDescription(R.id.check, "${r.title} 완료") }
            return v
        }
        override fun getLoadingView(): RemoteViews? = null
        override fun getViewTypeCount() = 2
        override fun getItemId(p: Int): Long { val x = l.getOrNull(p); return (if (x is Inst) x.rec.id + x.occ else "$x").hashCode().toLong() }
        override fun hasStableIds() = true
    }
}

class MonthWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = ids.forEach { draw(c, m, it) }
    override fun onAppWidgetOptionsChanged(c: Context, m: AppWidgetManager, id: Int, o: Bundle) = draw(c, m, id)
    override fun onDeleted(c: Context, ids: IntArray) = pref(c).edit { ids.forEach { remove("$it") } }
    override fun onReceive(c: Context, i: Intent) {
        val id = i.getIntExtra("wid", 0); if (i.action != "move" || id == 0) { super.onReceive(c, i); return }
        val by = i.getIntExtra("by", 0); pref(c).edit(commit = true) { val now = YearMonth.now(); val cur = shown(c, id); putString("$id", (if (by == 0) now else cur.plusMonths(by.toLong())).toString()) }; draw(c, AppWidgetManager.getInstance(c), id)
    }
    companion object {
        private fun pref(c: Context) = c.getSharedPreferences("widget", Context.MODE_PRIVATE)
        private fun shown(c: Context, id: Int): YearMonth = pref(c).getString("$id", null)?.let { YearMonth.parse(it) } ?: YearMonth.now()
        private var hol: JSONObject? = null
        private fun holidays(c: Context) = hol ?: JSONObject(c.assets.open("web/core/holidays.json").use { it.readBytes().decodeToString() }).also { hol = it }
        private fun move(c: Context, id: Int, by: Int) = PendingIntent.getBroadcast(c, id * 4 + by + 1, Intent(c, MonthWidget::class.java).setAction("move").putExtra("wid", id).putExtra("by", by), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

        fun draw(c: Context, m: AppWidgetManager, id: Int) {
            val ym = shown(c, id); val t = LocalDate.now(); val start = Haru.settings.optInt("weekStart"); val first = ym.atDay(1); val g = first.minusDays(((first.sun - start + 7) % 7).toLong()); val weeks = ((ChronoUnit.DAYS.between(g, ym.atEndOfMonth()) + 7) / 7).toInt()
            val o = m.getAppWidgetOptions(id); val h = (if (c.resources.configuration.orientation == 2) o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT) else o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)).takeIf { it > 0 } ?: 320
            val rows = (((h - 76f) / weeks - 22) / 17).toInt().coerceIn(0, 5); val b = Board(Haru.store.snapshot()); val all = b.between(g, g.plusDays(weeks * 7L - 1)); val hd = holidays(c); val p = c.packageName
            fun tint(d: LocalDate) = c.getColor(if (d.sun == 0 || hd.has("$d")) R.color.sun else if (d.sun == 6) R.color.sat else R.color.text)
            val v = RemoteViews(p, R.layout.w_month); Widgets.back(v); v.setTextViewText(R.id.date, if (ym.year == t.year) "${ym.monthValue}월" else "${ym.year}년 ${ym.monthValue}월"); v.setOnClickPendingIntent(R.id.date, move(c, id, 0)); v.setOnClickPendingIntent(R.id.prev, move(c, id, -1)); v.setOnClickPendingIntent(R.id.next, move(c, id, 1)); v.setOnClickPendingIntent(R.id.add, Widgets.open(c, 103, "add" to "event", "day" to "$t"))
            v.removeAllViews(R.id.week); v.removeAllViews(R.id.grid)
            for (i in 0..6) { val d = (i + start) % 7; v.addView(R.id.week, RemoteViews(p, R.layout.w_wd).apply { setTextViewText(R.id.wd, "${WD[d]}"); setTextColor(R.id.wd, c.getColor(if (d == 0) R.color.sun else if (d == 6) R.color.sat else R.color.sub)) }) }
            for (w in 0 until weeks) {
                val line = RemoteViews(p, R.layout.w_line)
                for (i in 0..6) {
                    val d = g.plusDays(w * 7L + i); val out = d.month != ym.month; val cell = RemoteViews(p, R.layout.w_cell); val l = all.filter { it.s!! <= d && it.e!! >= d && !it.done }
                    cell.setTextViewText(R.id.num, "${d.dayOfMonth}"); val col = if (d == t) Color.WHITE else tint(d); cell.setTextColor(R.id.num, if (out) col and 0xFFFFFF or 0x55000000 else col); if (d == t) cell.setInt(R.id.num, "setBackgroundResource", R.drawable.today)
                    cell.setContentDescription(R.id.cell, "${d.monthValue}월 ${d.dayOfMonth}일 일정 ${l.size}개"); cell.setOnClickPendingIntent(R.id.cell, Widgets.open(c, 1000 + d.toEpochDay().toInt() % 100000, "day" to "$d", "view" to "month"))
                    val show = if (l.size > rows) maxOf(0, rows - 1) else l.size
                    for (x in l.take(show)) cell.addView(R.id.cell, RemoteViews(p, R.layout.w_chip).apply { setInt(R.id.chip, "setColorFilter", b.color(x.rec)); setInt(R.id.chip, "setImageAlpha", if (x.rec.t == "task") 0 else if (out) 30 else if (x.all || x.e!! > x.s) 90 else 45); setTextViewText(R.id.t, (if (x.rec.t == "task") "○ " else "") + x.rec.title); if (out) setTextColor(R.id.t, c.getColor(R.color.sub)) })
                    if (l.size > rows && rows > 0) cell.addView(R.id.cell, RemoteViews(p, R.layout.w_chip).apply { setViewVisibility(R.id.chip, View.GONE); setTextViewText(R.id.t, "+${l.size - show}"); setTextColor(R.id.t, c.getColor(R.color.sub)) })
                    line.addView(R.id.line, cell)
                }
                v.addView(R.id.grid, line)
            }
            m.updateAppWidget(id, v)
        }
    }
}
