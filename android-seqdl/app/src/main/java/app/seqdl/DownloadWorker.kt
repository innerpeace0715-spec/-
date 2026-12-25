package app.seqdl

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.documentfile.provider.DocumentFile
import androidx.work.CoroutineWorker
import androidx.work.ForegroundInfo
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlinx.coroutines.Dispatchers
import okhttp3.OkHttpClient
import okhttp3.Request
import java.util.concurrent.TimeUnit

/**
 * 회차/쪽 번호를 순회하며 이미지를 내려받는다.
 *
 * WorkManager 를 쓰는 이유:
 *  - 앱을 닫거나 화면이 꺼져도 계속된다
 *  - 시스템이 프로세스를 죽여도 재개된다
 *  - Doze 모드 대응을 직접 하지 않아도 된다
 */
class DownloadWorker(
    private val ctx: Context,
    params: WorkerParameters,
) : CoroutineWorker(ctx, params) {

    companion object {
        const val WORK_NAME = "seqdl_download"
        private const val CHANNEL_ID = "seqdl_progress"
        private const val NOTI_ID = 1001
    }

    private val client = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    override suspend fun getForegroundInfo(): ForegroundInfo = notification("준비 중...")

    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val template = inputData.getString(Job.KEY_TEMPLATE).orEmpty()
        val treeUriStr = inputData.getString(Job.KEY_TREE).orEmpty()
        if (template.isBlank() || treeUriStr.isBlank()) {
            return@withContext Result.failure(
                workDataOf(Job.P_MESSAGE to "설정이 비어 있습니다."))
        }
        if (!Template.hasPagePlaceholder(template)) {
            return@withContext Result.failure(
                workDataOf(Job.P_MESSAGE to "URL 에 쪽 번호 자리 {p} 가 없습니다."))
        }

        val root = DocumentFile.fromTreeUri(ctx, Uri.parse(treeUriStr))
            ?: return@withContext Result.failure(
                workDataOf(Job.P_MESSAGE to "저장 폴더에 접근할 수 없습니다."))

        val exts = inputData.getString(Job.KEY_EXTS).orEmpty()
            .split(",").map { it.trim().removePrefix(".") }.filter { it.isNotEmpty() }
            .ifEmpty { listOf("jpg") }
        val chapters = Template.parseRanges(
            inputData.getString(Job.KEY_CHAPTERS).orEmpty()).ifEmpty { listOf(0) }
        val pageStart = inputData.getInt(Job.KEY_PAGE_START, 1)
        val maxPages = inputData.getInt(Job.KEY_MAX_PAGES, 300)
        val missLimit = inputData.getInt(Job.KEY_MISS_LIMIT, 3)
        val delayMs = inputData.getLong(Job.KEY_DELAY, 400L)
        val referer = inputData.getString(Job.KEY_REFERER).orEmpty()
        val minBytes = inputData.getInt(Job.KEY_MIN_BYTES, 1024)
        val usesChapter = Template.hasChapterPlaceholder(template)

        setForeground(notification("시작하는 중..."))

        var done = 0
        var bytes = 0L
        var lastError: String? = null

        for (ch in chapters) {
            if (isStopped) break

            // 회차 폴더. 템플릿에 회차 자리가 없으면 루트에 바로 저장한다.
            val dir: DocumentFile
            if (usesChapter) {
                val name = ch.toString().padStart(4, '0')
                val made = root.findFile(name)?.takeIf { it.isDirectory }
                    ?: root.createDirectory(name)
                if (made == null) {
                    lastError = "폴더 생성 실패: $name"
                    continue
                }
                dir = made
            } else {
                dir = root
            }

            // 이미 받은 파일 목록을 한 번만 읽는다.
            // 쪽마다 findFile 을 부르면 폴더를 매번 훑어 매우 느려진다.
            val existing = dir.listFiles().mapNotNull { it.name }.toMutableSet()

            var misses = 0
            var firstMiss = -1
            var page = pageStart

            while (page < pageStart + maxPages) {
                if (isStopped) break
                val pad = page.toString().padStart(3, '0')

                if (existing.any { it.startsWith("$pad.") }) {   // 이어받기
                    misses = 0; firstMiss = -1; page++
                    continue
                }

                setProgress(workDataOf(
                    Job.P_CHAPTER to ch, Job.P_PAGE to page,
                    Job.P_DONE to done, Job.P_BYTES to bytes,
                    Job.P_MESSAGE to "회차 $ch · ${pad}쪽 받는 중"))
                setForeground(notification("회차 $ch · ${pad}쪽 · 받은 수 $done"))

                var data: ByteArray? = null
                var fallbackExt = exts.first()
                var err: String? = null

                for (ext in exts) {
                    val url = Template.swapExtension(
                        Template.build(template, ch, page), ext)
                    val res = fetch(url, referer)
                    if (res.first != null) { data = res.first; fallbackExt = ext; break }
                    err = res.second
                    if (res.third) break   // 재시도해도 소용없는 응답
                }

                if (data == null || data.size < minBytes) {
                    if (data != null) err = "파일이 너무 작음 (${data.size}B)"
                    if (firstMiss < 0) firstMiss = page
                    misses++
                    lastError = err
                    if (misses >= missLimit) break
                    page++
                    continue
                }

                val realExt = Template.sniffExtension(data, fallbackExt)
                val fileName = "$pad.$realExt"
                val file = dir.createFile(mimeOf(realExt), fileName)
                if (file == null) {
                    lastError = "파일 생성 실패: $fileName"
                    misses++
                    if (misses >= missLimit) break
                    page++
                    continue
                }
                try {
                    ctx.contentResolver.openOutputStream(file.uri)?.use { it.write(data) }
                        ?: throw IllegalStateException("출력 스트림 없음")
                } catch (e: Exception) {
                    file.delete()          // 반쪽짜리 파일을 남기지 않는다
                    lastError = "쓰기 실패: ${e.message}"
                    misses++
                    if (misses >= missLimit) break
                    page++
                    continue
                }

                existing.add(fileName)
                done++
                bytes += data.size
                misses = 0; firstMiss = -1
                page++
                if (delayMs > 0) delay(delayMs)
            }
        }

        val summary = if (isStopped) "중지됨 · $done 장 (${Template.humanBytes(bytes)})"
        else "완료 · $done 장 (${Template.humanBytes(bytes)})" +
                if (done == 0 && lastError != null) " · $lastError" else ""

        Result.success(workDataOf(
            Job.P_DONE to done, Job.P_BYTES to bytes, Job.P_MESSAGE to summary))
    }

    /** 반환: (본문, 오류, 재시도무의미여부) */
    private fun fetch(url: String, referer: String): Triple<ByteArray?, String?, Boolean> {
        repeat(3) { attempt ->
            try {
                val req = Request.Builder().url(url)
                    .header("User-Agent",
                        "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 " +
                            "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36")
                    .header("Accept", "image/avif,image/webp,image/*,*/*;q=0.8")
                    .apply { if (referer.isNotBlank()) header("Referer", referer) }
                    .build()
                client.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        val fatal = resp.code in listOf(403, 404, 410)
                        return Triple(null, "HTTP ${resp.code}", fatal)
                    }
                    return Triple(resp.body?.bytes(), null, false)
                }
            } catch (e: Exception) {
                if (attempt == 2) return Triple(null, e.message ?: "네트워크 오류", false)
                Thread.sleep(800L * (attempt + 1))
            }
        }
        return Triple(null, "알 수 없는 오류", false)
    }

    private fun mimeOf(ext: String) = when (ext.lowercase()) {
        "png" -> "image/png"
        "webp" -> "image/webp"
        "gif" -> "image/gif"
        "bmp" -> "image/bmp"
        "avif" -> "image/avif"
        else -> "image/jpeg"
    }

    private fun notification(text: String): ForegroundInfo {
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(NotificationChannel(
                CHANNEL_ID, "다운로드 진행", NotificationManager.IMPORTANCE_LOW))
        }
        val cancel: PendingIntent =
            WorkManager.getInstance(ctx).createCancelPendingIntent(id)
        val noti = NotificationCompat.Builder(ctx, CHANNEL_ID)
            .setContentTitle("이미지 다운로드")
            .setContentText(text)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .addAction(android.R.drawable.ic_delete, "중지", cancel)
            .build()
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
            ForegroundInfo(NOTI_ID, noti, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        else ForegroundInfo(NOTI_ID, noti)
    }
}
