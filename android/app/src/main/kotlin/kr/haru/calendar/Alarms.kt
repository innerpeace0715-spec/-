package kr.haru.calendar

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import kr.haru.core.Alarm
import kr.haru.core.str
import java.time.LocalDate
import java.time.ZoneId

object AlarmScheduler {
    private fun fire(c: Context, action: String, code: Int) = PendingIntent.getBroadcast(c, code, Intent(c, AlarmReceiver::class.java).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    fun exact(c: Context) = Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

    /** 가장 이른 알림 하나만 예약해 둔다. 울릴 때, 데이터가 바뀔 때, 15분마다 다시 계산한다 */
    fun plan(c: Context) {
        val am = c.getSystemService(AlarmManager::class.java); val pi = fire(c, "ring", 1); val at = if (Haru.settings.optBoolean("alarmOn", true)) Haru.next(System.currentTimeMillis()) else null
        if (at == null) am.cancel(pi)
        else if (exact(c)) am.setAlarmClock(AlarmManager.AlarmClockInfo(at, PendingIntent.getActivity(c, 2, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)), pi)
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        // 자정에 위젯의 '오늘'을 넘긴다
        am.set(AlarmManager.RTC, LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli() + 1000, fire(c, "midnight", 3))
    }

    /** 지금 울려야 할 것을 울리고 다음을 예약한다 */
    @Synchronized fun check(c: Context) {
        val d = Haru.due(System.currentTimeMillis())
        if (Haru.settings.optBoolean("alarmOn", true)) { ring(c, d.ring); Notif.missed(c, d.missed) }
        plan(c)
    }
    fun ring(c: Context, l: List<Alarm>) {
        val def = Haru.settings.str("style"); val (full, soft) = l.partition { (it.style ?: def) == "full" }
        soft.forEach { Notif.popup(c, it) }; if (full.isEmpty()) return
        try { c.startForegroundService(Intent(c, AlarmService::class.java).putExtra("list", Alarm.pack(full))) }
        catch (e: Exception) { Log.w("haru", "알람 서비스를 시작하지 못해 알림으로 대신한다", e); full.forEach { Notif.popup(c, it) } }
    }
}

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        when (i.action) {
            "ring" -> AlarmScheduler.check(c)
            "midnight" -> { Widgets.refresh(c); AlarmScheduler.plan(c) }
            "stop" -> AlarmService.act(c, "dismiss")
            "snoozeRing" -> AlarmService.act(c, "snooze")
            "snooze" -> { val l = Alarm.list(i.getStringExtra("list")); Haru.snooze(l, Haru.settings.optInt("snoozeMin", 5)); l.forEach { Notif.cancel(c, it) } }
            "done" -> { val l = Alarm.list(i.getStringExtra("list")); l.forEach { a -> a.id?.let { Haru.complete(it, a.occ) }; Notif.cancel(c, a) } }
        }
    }
}

class SystemReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { if (i.action in OK) { AlarmScheduler.check(c); Widgets.refresh(c); LiveService.apply(c) } }
    private companion object { val OK = setOf(Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED, "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED") }
}
