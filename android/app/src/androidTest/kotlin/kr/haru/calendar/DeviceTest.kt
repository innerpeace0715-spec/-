package kr.haru.calendar

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Before
import org.junit.FixMethodOrder
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.MethodSorters
import java.io.File
import java.time.LocalDateTime
import java.time.temporal.ChronoUnit

/** 실제 안드로이드에서 화면·전체 화면 알람·위젯을 확인한다 (tools/android-test.sh 로 실행) */
@RunWith(AndroidJUnit4::class) @FixMethodOrder(MethodSorters.NAME_ASCENDING)
class DeviceTest {
    private val inst = InstrumentationRegistry.getInstrumentation(); private val c = inst.targetContext; private val dev = UiDevice.getInstance(inst)
    private fun shot(n: String) { dev.waitForIdle(2000); Thread.sleep(2500); dev.takeScreenshot(File(c.getExternalFilesDir(null), "$n.png")) }
    private fun op(id: String, t: String, f: String) = JSONObject().put("id", id).put("t", t).put("f", JSONObject(f))
    private fun at(m: Long) = LocalDateTime.now().truncatedTo(ChronoUnit.MINUTES).plusMinutes(m).toString()
    private fun day(n: Long) = java.time.LocalDate.now().plusDays(n).toString()
    private fun until(ms: Long, f: () -> Boolean): Boolean { val t = System.currentTimeMillis(); while (System.currentTimeMillis() - t < ms) { if (f()) return true; Thread.sleep(200) }; return false }

    @Before fun seed() {
        val pkg = c.packageName
        for (x in listOf("pm grant $pkg android.permission.POST_NOTIFICATIONS", "appops set $pkg SYSTEM_ALERT_WINDOW allow", "appops set $pkg USE_FULL_SCREEN_INTENT allow", "dumpsys deviceidle whitelist +$pkg")) dev.executeShellCommand(x)
        Haru.set(JSONObject().put("asked", true).put("view", "month"))
        Haru.store.commit(listOf(op("a", "event", """{"title":"수학학원","cal":"cal-3","loc":"3강의실","w":{"s":"${day(0)}T23:00","e":"${day(0)}T23:30","a":false,"r":{"f":"D","i":2}},"al":[10]}"""), op("b", "event", """{"title":"기말고사","cal":"cal-2","w":{"s":"${day(1)}","e":"${day(3)}","a":true,"r":null},"al":[]}"""),
            op("t1", "task", """{"title":"영어 단어 100개","cal":"cal-1","w":{"s":"${day(0)}","r":{"f":"D","i":1}},"al":[]}"""), op("t2", "task", """{"title":"통합과학 보고서","cal":"cal-2","star":true,"loc":"통합과학","w":{"s":"${day(1)}T23:59","r":null},"al":[],"done":null}"""), op("t3", "task", """{"title":"책 반납하기","cal":"cal-4","w":null,"al":[],"done":null}""")))
    }
    private fun launch() { c.startActivity(Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)) }

    @Test fun a_mainScreen() { launch(); assertTrue("화면에 일정이 보임", dev.wait(Until.hasObject(By.textContains("수학학원")), 30_000)); shot("1-main") }
    @Test fun b_editorAndPersist() { launch(); var add: androidx.test.uiautomator.UiObject2? = null; until(20_000) { add = dev.findObject(By.text("새로 만들기")) ?: dev.findObject(By.desc("새로 만들기")); add != null }; assertNotNull("추가 버튼", add); add!!.click(); assertTrue(dev.wait(Until.hasObject(By.text("저장")), 8_000)); shot("2-editor"); dev.pressBack(); dev.wait(Until.gone(By.text("저장")), 4_000); assertEquals("뒤로가기는 창만 닫는다", c.packageName, dev.currentPackageName) }

    @Test fun c_fullScreenAlarmOverHome() {
        dev.pressHome(); Haru.store.commit(listOf(op("al", "event", """{"title":"전체 화면 확인","cal":"cal-2","as":"full","snd":"marimba","w":{"s":"${at(1)}","e":"${at(2)}","a":false,"r":null},"al":[0]}""")))
        Thread.sleep(1500); val next = Haru.next(System.currentTimeMillis()); assertNotNull(next)
        val late = until(80_000) { AlarmActivity.shown != null }.let { System.currentTimeMillis() - next!! }
        assertNotNull("홈 화면 위에 전체 화면으로 뜬다", AlarmActivity.shown); println("알람 지연 ${late}ms"); assertTrue("제때 울린다 ($late ms)", late < 5_000)
        assertTrue("소리", until(4000) { AlarmService.me?.sounding == true }); assertTrue(dev.wait(Until.hasObject(By.text("전체 화면 확인")), 5000)); shot("3-alarm")
        dev.findObject(By.descContains("알림 끄기")).click(); assertTrue("꺼짐", until(5000) { AlarmService.me == null && AlarmActivity.shown == null })
    }
    @Test fun d_alarmOnLockScreen() {
        dev.sleep(); Thread.sleep(1500); inst.runOnMainSync { AlarmScheduler.ring(c, listOf(kr.haru.core.Alarm("k", System.currentTimeMillis(), "t2", "task", day(1), System.currentTimeMillis(), false, "통합과학 보고서", "통합과학", "full", null))) }
        assertTrue("화면이 켜지고 알람이 뜬다", until(15_000) { AlarmActivity.shown != null && dev.isScreenOn }); shot("4-alarm-lock"); inst.runOnMainSync { AlarmService.act(c, "snooze", 5) }; assertTrue(until(4000) { AlarmService.me == null }); assertTrue("다시 울림 예약", Haru.next(System.currentTimeMillis())!! <= System.currentTimeMillis() + 5 * 60_000)
        dev.wakeUp(); dev.executeShellCommand("wm dismiss-keyguard")
    }
    @Test fun e_popup() { dev.pressHome(); inst.runOnMainSync { AlarmScheduler.ring(c, listOf(kr.haru.core.Alarm("p", System.currentTimeMillis(), "t2", "task", day(1), System.currentTimeMillis(), false, "팝업 확인", "통합과학", "noti", "bell"))) }; dev.openNotification(); assertTrue(dev.wait(Until.hasObject(By.textContains("팝업 확인")), 8000)); shot("5-popup"); dev.pressHome() }

    @Test fun f_widgets() {
        val m = AppWidgetManager.getInstance(c)
        for (k in listOf(AgendaWidget::class.java, MonthWidget::class.java)) {
            launch(); Thread.sleep(2500); assertTrue(m.requestPinAppWidget(ComponentName(c, k), null, null)); val b = dev.wait(Until.findObject(By.text(java.util.regex.Pattern.compile("(?i)add automatically|add to home screen|추가|홈 화면에 추가"))), 10_000); shot("6-pin-${k.simpleName}"); assertNotNull("위젯 추가 창", b); b.click(); assertTrue(until(8000) { m.getAppWidgetIds(ComponentName(c, k)).isNotEmpty() })
        }
        dev.pressHome(); Thread.sleep(2500); Widgets.refresh(c); shot("7-home1"); for (i in 1..2) { dev.swipe(dev.displayWidth * 4 / 5, dev.displayHeight * 3 / 5, dev.displayWidth / 5, dev.displayHeight * 3 / 5, 12); shot("7-home${i + 1}") }
        // 목록 위젯에서 바로 완료
        dev.pressHome(); var box = dev.findObject(By.desc("책 반납하기 완료")); for (i in 1..3) { if (box != null) break; dev.swipe(dev.displayWidth * 4 / 5, dev.displayHeight * 3 / 5, dev.displayWidth / 5, dev.displayHeight * 3 / 5, 12); Thread.sleep(1200); box = dev.findObject(By.desc("책 반납하기 완료")) }
        assertNotNull("위젯에 할 일이 보임", box); box.click(); assertTrue("위젯에서 완료", until(6000) { Haru.store.get("t3")!!.f.optString("done").startsWith("20") }); shot("8-widget-done")
    }
}
