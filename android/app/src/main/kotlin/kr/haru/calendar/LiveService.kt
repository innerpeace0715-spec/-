package kr.haru.calendar

import android.app.Notification
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log

/** 설정에서 켠 경우에만: 화면이 꺼져 있어도 다른 기기의 변경을 바로 받는다 */
class LiveService : Service() {
    override fun onBind(i: Intent?): IBinder? = null
    override fun onStartCommand(i: Intent?, f: Int, id: Int): Int {
        val n = Notification.Builder(this, Notif.quiet(this)).setSmallIcon(R.drawable.ic_stat).setContentTitle("실시간으로 동기화하는 중").setContentIntent(Notif.open(this, null)).setOngoing(true).build()
        try { if (Build.VERSION.SDK_INT >= 34) startForeground(2, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE) else startForeground(2, n) } catch (e: Exception) { Log.w("haru", "실시간 서비스 시작 실패", e); stopSelf(); return START_NOT_STICKY }
        Haru.hold("live", true); return START_STICKY
    }
    override fun onDestroy() { Haru.hold("live", false); super.onDestroy() }
    companion object {
        fun apply(c: Context) { val i = Intent(c, LiveService::class.java); if (Haru.settings.optBoolean("live")) try { c.startForegroundService(i) } catch (e: Exception) { Log.w("haru", "지금은 실시간 서비스를 시작할 수 없다", e) } else c.stopService(i) }
    }
}
