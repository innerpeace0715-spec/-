package kr.haru.calendar

import android.app.KeyguardManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
import android.util.Log
import kr.haru.core.Alarm
import kr.haru.core.str

fun vibrator(c: Context): Vibrator = if (Build.VERSION.SDK_INT >= 31) c.getSystemService(VibratorManager::class.java).defaultVibrator else @Suppress("DEPRECATION") (c.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator)

/** 소리 재생기. 고른 소리를 못 쓰면(파일 삭제 등) 기본음으로 대신한다 */
class Tone(private val c: Context) {
    private var p: MediaPlayer? = null
    val playing get() = try { p?.isPlaying == true } catch (_: IllegalStateException) { false }
    fun play(key: String?, volume: Int, loop: Boolean) {
        stop(); if (key == "none") return
        for (u in listOfNotNull(soundUri(c, key), soundUri(c, "morning")).distinct()) if (start(u, volume, loop)) return
    }
    private fun start(u: Uri, volume: Int, loop: Boolean): Boolean {
        val m = MediaPlayer()
        return try {
            m.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            m.setWakeMode(c, PowerManager.PARTIAL_WAKE_LOCK); m.setDataSource(c, u); m.isLooping = loop; val v = (volume / 100f).let { it * it }; m.setVolume(v, v); m.prepare(); m.start(); p = m; true
        } catch (e: Exception) { Log.w("haru", "소리 재생 실패 $u", e); m.release(); false }
    }
    fun stop() { p?.let { try { it.stop() } catch (_: Exception) {}; it.release() }; p = null }
}

/** 울리는 동안 살아 있는 서비스: 소리·진동·전체 화면을 맡는다 */
class AlarmService : Service() {
    private val tone by lazy { Tone(this) }
    private val main = Handler(Looper.getMainLooper())
    private val timeout = Runnable { val l = list.filter { it.id != null }; finish(); Notif.missed(this, l) }
    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, flags: Int, startId: Int): Int {
        val add = Alarm.list(i?.getStringExtra("list")); list = (list + add).distinctBy { it.key }
        if (list.isEmpty()) { stopSelf(); return START_NOT_STICKY }
        me = this; val overlay = Settings.canDrawOverlays(this)
        val direct = overlay && getSystemService(PowerManager::class.java).isInteractive && !getSystemService(KeyguardManager::class.java).isKeyguardLocked
        val n = Notif.ring(this, list, direct); val s = Haru.settings
        try { startForeground(1, n, if (Build.VERSION.SDK_INT >= 34 && AlarmScheduler.exact(this)) ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED else if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK else 0) }
        catch (e: Exception) { Log.w("haru", "포그라운드 전환 실패", e); Notif.nm(this).notify(1, n) }
        tone.play(list.first().sound ?: s.str("sound"), s.optInt("volume", 100), true)
        if (s.optBoolean("vibrate", true)) vibrator(this).vibrate(VibrationEffect.createWaveform(vibration(s.str("vib")), 0), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
        main.removeCallbacks(timeout); main.postDelayed(timeout, s.optInt("ringMin", 3) * 60_000L)
        // '다른 앱 위에 표시' 권한이 있으면 화면을 쓰는 중에도 전체 화면으로 띄운다. 없으면 시스템이 상단 알림으로 보여 준다
        if (AlarmActivity.shown != null) AlarmActivity.shown!!.draw()
        else if (overlay) try { startActivity(Intent(this, AlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)) } catch (e: Exception) { Log.w("haru", "전체 화면 표시 실패", e) }
        if (direct) main.postDelayed(fallback, 2000)
        return START_NOT_STICKY
    }
    /** 직접 띄운 화면이 뜨지 않았으면 시스템의 전체 화면 알림으로 다시 시도한다 */
    private val fallback = Runnable { if (me === this && list.isNotEmpty() && AlarmActivity.shown == null) Notif.nm(this).notify(1, Notif.ring(this, list, false)) }
    private fun finish() { main.removeCallbacks(timeout); main.removeCallbacks(fallback); tone.stop(); vibrator(this).cancel(); list = emptyList(); me = null; stopForeground(STOP_FOREGROUND_REMOVE); Notif.nm(this).cancel(1); stopSelf(); AlarmActivity.shown?.finishAndRemoveTask() }
    override fun onDestroy() { tone.stop(); vibrator(this).cancel(); main.removeCallbacks(timeout); if (me === this) { me = null; list = emptyList() }; super.onDestroy() }
    val sounding get() = tone.playing
    fun hush() { tone.stop(); vibrator(this).cancel() }

    companion object {
        @Volatile var list: List<Alarm> = emptyList(); private set
        var me: AlarmService? = null; private set
        /** 끄기 / 다시 울림 / 완료 */
        fun act(c: Context, what: String, min: Int = Haru.settings.optInt("snoozeMin", 5)) {
            val l = list; me?.finish(); if (l.isEmpty()) return
            if (what == "snooze") Haru.snooze(l, min) else if (what == "done") l.first().let { a -> a.id?.let { Haru.complete(it, a.occ) } }
        }
    }
}
