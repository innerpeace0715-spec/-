package kr.haru.calendar

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.net.Uri
import kr.haru.core.Alarm
import kr.haru.core.str
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

val SOUNDS = setOf("morning", "bell", "marimba", "musicbox", "gentle", "drop", "digital", "classic")
fun soundUri(c: Context, key: String?): Uri? = when { key == "none" -> null; key?.startsWith("uri:") == true -> Uri.parse(key.substring(4)); else -> Uri.parse("android.resource://${c.packageName}/raw/${if (key in SOUNDS) key else "morning"}") }
fun vibration(key: String?): LongArray = when (key) { "strong" -> longArrayOf(0, 900, 250, 900, 700); "heart" -> longArrayOf(0, 180, 130, 180, 900); else -> longArrayOf(0, 500, 500) }
fun time(min: Int): String { val h = min / 60 % 24; return "${if (h < 12) "오전" else "오후"} ${if (h % 12 == 0) 12 else h % 12}:${(min % 60).toString().padStart(2, '0')}" }
fun startText(a: Alarm): String { if (a.all) return if (a.t == "task") "기한" else "하루 종일"; val t = Instant.ofEpochMilli(a.start).atZone(ZoneId.systemDefault()); val d = t.toLocalDate(); val s = time(t.hour * 60 + t.minute); return (if (d == LocalDate.now()) "" else if (d == LocalDate.now().plusDays(1)) "내일 " else "${d.monthValue}월 ${d.dayOfMonth}일 ") + s + if (a.t == "task") "까지" else "" }
fun describe(a: Alarm) = listOf(startText(a), a.loc).filter { it.isNotEmpty() }.joinToString(" · ")

object Notif {
    fun nm(c: Context): NotificationManager = c.getSystemService(NotificationManager::class.java)
    private fun channel(c: Context, id: String, name: String, imp: Int, f: NotificationChannel.() -> Unit = {}) = id.also { nm(c).createNotificationChannel(NotificationChannel(id, name, imp).apply { setSound(null, null); f() }) }
    fun ringing(c: Context) = channel(c, "ring", "전체 화면 알림", NotificationManager.IMPORTANCE_HIGH) { lockscreenVisibility = Notification.VISIBILITY_PUBLIC; setBypassDnd(true) }
    fun quiet(c: Context) = channel(c, "live", "실시간 연결", NotificationManager.IMPORTANCE_MIN) { setShowBadge(false) }
    private fun ringingQuiet(c: Context) = channel(c, "ring_quiet", "전체 화면 알림(화면을 직접 띄울 때)", NotificationManager.IMPORTANCE_LOW) { lockscreenVisibility = Notification.VISIBILITY_PUBLIC }
    private fun late(c: Context) = channel(c, "missed", "놓친 알림", NotificationManager.IMPORTANCE_DEFAULT)

    /** 채널의 소리는 만든 뒤 바꿀 수 없어서, 소리·진동 조합마다 채널을 새로 만들고 안 쓰는 것은 지운다 */
    private fun popupChannel(c: Context, sound: String?): String {
        val s = Haru.settings; val vib = if (s.optBoolean("vibrate", true)) s.str("vib") ?: "basic" else "off"; val id = "pop_" + Integer.toHexString("$sound|$vib".hashCode())
        val keep = "pop_" + Integer.toHexString("${s.str("sound")}|$vib".hashCode())
        for (x in nm(c).notificationChannels) if (x.id.startsWith("pop_") && x.id != id && x.id != keep && nm(c).activeNotifications.none { it.notification.channelId == x.id }) nm(c).deleteNotificationChannel(x.id)
        return channel(c, id, "일정 알림", NotificationManager.IMPORTANCE_HIGH) {
            setSound(soundUri(c, sound), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            enableVibration(vib != "off"); if (vib != "off") vibrationPattern = vibration(vib); lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
    }
    fun open(c: Context, a: Alarm?): PendingIntent = PendingIntent.getActivity(c, a?.key.hashCode(), Intent(c, MainActivity::class.java).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK).apply { if (a?.id != null) putExtra("id", a.id).putExtra("occ", a.occ).putExtra("day", a.occ) }, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    private fun act(c: Context, action: String, l: List<Alarm>) = PendingIntent.getBroadcast(c, l.first().key.hashCode(), Intent(c, AlarmReceiver::class.java).setAction(action).putExtra("list", Alarm.pack(l)), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    private fun button(label: String, pi: PendingIntent) = Notification.Action.Builder(null, label, pi).build()

    fun popup(c: Context, a: Alarm) {
        val b = Notification.Builder(c, popupChannel(c, a.sound ?: Haru.settings.str("sound"))).setSmallIcon(R.drawable.ic_stat).setColor(c.getColor(R.color.pri)).setContentTitle(a.title.ifEmpty { "(제목 없음)" }).setContentText(describe(a)).setCategory(Notification.CATEGORY_EVENT).setAutoCancel(true).setWhen(a.start).setShowWhen(!a.all).setContentIntent(open(c, a))
            .addAction(button("${Haru.settings.optInt("snoozeMin", 5)}분 뒤 다시", act(c, "snooze", listOf(a))))
        if (a.t == "task" && a.id != null) b.addAction(button("완료", act(c, "done", listOf(a))))
        nm(c).notify(a.key, 10, b.build())
    }
    fun cancel(c: Context, a: Alarm) = nm(c).cancel(a.key, 10)
    fun missed(c: Context, l: List<Alarm>) { for (a in l) nm(c).notify(a.key, 11, Notification.Builder(c, late(c)).setSmallIcon(R.drawable.ic_stat).setColor(c.getColor(R.color.pri)).setContentTitle("놓친 알림 · ${a.title}").setContentText(describe(a)).setAutoCancel(true).setContentIntent(open(c, a)).build()) }
    /** quiet: 알람 화면을 직접 띄우므로 상단 팝업이 그 위를 가리지 않게 한다 */
    fun ring(c: Context, l: List<Alarm>, quiet: Boolean): Notification {
        val a = l.first(); val full = PendingIntent.getActivity(c, 4, Intent(c, AlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        fun pi(x: String, n: Int) = PendingIntent.getBroadcast(c, n, Intent(c, AlarmReceiver::class.java).setAction(x), PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(c, if (quiet) ringingQuiet(c) else ringing(c)).setSmallIcon(R.drawable.ic_stat).setColor(c.getColor(R.color.pri)).setContentTitle(a.title.ifEmpty { "(제목 없음)" } + if (l.size > 1) " 외 ${l.size - 1}건" else "").setContentText(describe(a)).setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC).setOngoing(true).setContentIntent(full).apply { if (!quiet) setFullScreenIntent(full, true) }
            .addAction(button("끄기", pi("stop", 5))).addAction(button("${Haru.settings.optInt("snoozeMin", 5)}분 뒤 다시", pi("snoozeRing", 6))).build()
    }
}
