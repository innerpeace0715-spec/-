package app.seqdl

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.documentfile.provider.DocumentFile
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.work.*
import java.util.concurrent.TimeUnit

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = if (isSystemInDarkTheme()) darkColorScheme()
                                       else lightColorScheme()) {
                Surface(Modifier.fillMaxSize()) { Screen() }
            }
        }
    }
}

@Composable
private fun isSystemInDarkTheme() =
    androidx.compose.foundation.isSystemInDarkTheme()

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Screen() {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val prefs = remember { Prefs(ctx) }
    val wm = remember { WorkManager.getInstance(ctx) }

    var template by remember { mutableStateOf(prefs.template) }
    var chapters by remember { mutableStateOf(prefs.chapters) }
    var exts by remember { mutableStateOf(prefs.exts) }
    var pageStart by remember { mutableStateOf(prefs.pageStart.toString()) }
    var maxPages by remember { mutableStateOf(prefs.maxPages.toString()) }
    var missLimit by remember { mutableStateOf(prefs.missLimit.toString()) }
    var delayMs by remember { mutableStateOf(prefs.delayMs.toString()) }
    var referer by remember { mutableStateOf(prefs.referer) }
    var treeUri by remember { mutableStateOf(prefs.treeUri) }
    var treeLabel by remember { mutableStateOf(prefs.treeLabel) }
    var advanced by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    // 알림 권한 (Android 13+). 없으면 진행률 알림이 뜨지 않는다.
    val notiPerm = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()) { }
    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            notiPerm.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    // 저장 폴더 선택 (SAF). 영구 권한을 받아 다음 실행에도 쓴다.
    val pickFolder = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocumentTree()) { uri: Uri? ->
        if (uri != null) {
            ctx.contentResolver.takePersistableUriPermission(uri,
                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            treeUri = uri.toString()
            treeLabel = DocumentFile.fromTreeUri(ctx, uri)?.name ?: uri.lastPathSegment ?: "선택됨"
            prefs.treeUri = treeUri
            prefs.treeLabel = treeLabel
        }
    }

    val infos by wm.getWorkInfosForUniqueWorkFlow(DownloadWorker.WORK_NAME)
        .collectAsStateWithLifecycle(initialValue = emptyList())
    val info = infos.firstOrNull()
    val running = info?.state == WorkInfo.State.RUNNING ||
        info?.state == WorkInfo.State.ENQUEUED

    val status: String = when {
        info == null -> "대기 중"
        info.state == WorkInfo.State.RUNNING -> {
            val m = info.progress.getString(Job.P_MESSAGE)
            val d = info.progress.getInt(Job.P_DONE, 0)
            val b = info.progress.getLong(Job.P_BYTES, 0L)
            (m ?: "진행 중") + "  ·  누적 $d 장 (${Template.humanBytes(b)})"
        }
        info.state == WorkInfo.State.SUCCEEDED ->
            info.outputData.getString(Job.P_MESSAGE) ?: "완료"
        info.state == WorkInfo.State.FAILED ->
            "실패 · " + (info.outputData.getString(Job.P_MESSAGE) ?: "알 수 없는 오류")
        info.state == WorkInfo.State.CANCELLED -> "중지됨"
        else -> info.state.name
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text("순차 이미지 다운로더", style = MaterialTheme.typography.headlineSmall)
        Text("주소가 번호 규칙을 따를 때 사용합니다.",
            style = MaterialTheme.typography.bodySmall)

        OutlinedTextField(
            value = template, onValueChange = { template = it },
            label = { Text("URL 템플릿") },
            placeholder = { Text("https://사이트/c{ch:03d}/{p:03d}.jpg") },
            supportingText = { Text("{ch} 회차, {p} 쪽. 제로패딩은 {p:03d}") },
            singleLine = true, modifier = Modifier.fillMaxWidth()
        )

        OutlinedTextField(
            value = chapters, onValueChange = { chapters = it },
            label = { Text("회차") },
            supportingText = { Text("예: 1-20 또는 1,3,5-8") },
            singleLine = true, modifier = Modifier.fillMaxWidth()
        )

        OutlinedTextField(
            value = exts, onValueChange = { exts = it },
            label = { Text("확장자 (순서대로 시도)") },
            singleLine = true, modifier = Modifier.fillMaxWidth()
        )

        Card(Modifier.fillMaxWidth()) {
            Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("저장 폴더", style = MaterialTheme.typography.labelMedium)
                    Text(treeLabel.ifBlank { "선택 안 됨" },
                        style = MaterialTheme.typography.bodyMedium)
                }
                TextButton(onClick = { pickFolder.launch(null) }) { Text("선택") }
            }
        }

        TextButton(onClick = { advanced = !advanced }) {
            Text(if (advanced) "세부 설정 접기" else "세부 설정 펼치기")
        }

        if (advanced) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumField("시작 쪽", pageStart, Modifier.weight(1f)) { pageStart = it }
                NumField("최대 쪽수", maxPages, Modifier.weight(1f)) { maxPages = it }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumField("연속실패 한도", missLimit, Modifier.weight(1f)) { missLimit = it }
                NumField("간격(ms)", delayMs, Modifier.weight(1f)) { delayMs = it }
            }
            OutlinedTextField(
                value = referer, onValueChange = { referer = it },
                label = { Text("Referer (403 차단 시)") },
                singleLine = true, modifier = Modifier.fillMaxWidth()
            )
        }

        error?.let {
            Text(it, color = MaterialTheme.colorScheme.error,
                style = MaterialTheme.typography.bodyMedium)
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(
                enabled = !running,
                onClick = {
                    error = validate(template, treeUri)
                    if (error != null) return@Button
                    prefs.template = template; prefs.chapters = chapters
                    prefs.exts = exts; prefs.referer = referer
                    prefs.pageStart = pageStart.toIntOrNull() ?: 1
                    prefs.maxPages = maxPages.toIntOrNull() ?: 300
                    prefs.missLimit = missLimit.toIntOrNull() ?: 3
                    prefs.delayMs = delayMs.toIntOrNull() ?: 400

                    val req = OneTimeWorkRequestBuilder<DownloadWorker>()
                        .setInputData(workDataOf(
                            Job.KEY_TEMPLATE to template.trim(),
                            Job.KEY_CHAPTERS to chapters.trim(),
                            Job.KEY_EXTS to exts.trim(),
                            Job.KEY_TREE to treeUri,
                            Job.KEY_PAGE_START to (pageStart.toIntOrNull() ?: 1),
                            Job.KEY_MAX_PAGES to (maxPages.toIntOrNull() ?: 300),
                            Job.KEY_MISS_LIMIT to (missLimit.toIntOrNull() ?: 3),
                            Job.KEY_DELAY to (delayMs.toLongOrNull() ?: 400L),
                            Job.KEY_REFERER to referer.trim(),
                            Job.KEY_MIN_BYTES to 1024,
                        ))
                        .setConstraints(Constraints.Builder()
                            .setRequiredNetworkType(NetworkType.CONNECTED).build())
                        .setBackoffCriteria(BackoffPolicy.LINEAR, 30, TimeUnit.SECONDS)
                        .build()
                    wm.enqueueUniqueWork(DownloadWorker.WORK_NAME,
                        ExistingWorkPolicy.REPLACE, req)
                },
                modifier = Modifier.weight(1f)
            ) { Text("시작") }

            OutlinedButton(
                enabled = running,
                onClick = { wm.cancelUniqueWork(DownloadWorker.WORK_NAME) },
                modifier = Modifier.weight(1f)
            ) { Text("중지") }
        }

        if (running) LinearProgressIndicator(Modifier.fillMaxWidth())

        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(12.dp)) {
                Text("상태", style = MaterialTheme.typography.labelMedium)
                Text(status, style = MaterialTheme.typography.bodyMedium)
            }
        }

        Text(
            "같은 설정으로 다시 실행하면 이미 받은 쪽은 건너뜁니다. " +
                "간격을 너무 줄이면 차단될 수 있습니다.",
            style = MaterialTheme.typography.bodySmall
        )
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun NumField(
    label: String, value: String, modifier: Modifier = Modifier,
    onChange: (String) -> Unit,
) = OutlinedTextField(
    value = value,
    onValueChange = { if (it.all { c -> c.isDigit() }) onChange(it) },
    label = { Text(label) },
    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
    singleLine = true, modifier = modifier
)

private fun validate(template: String, treeUri: String): String? = when {
    template.isBlank() -> "URL 템플릿을 입력하세요."
    !Template.hasPagePlaceholder(template) ->
        "URL 에 쪽 번호 자리 {p} 또는 {p:03d} 가 필요합니다."
    treeUri.isBlank() -> "저장 폴더를 선택하세요."
    !template.startsWith("http") -> "URL 은 http 또는 https 로 시작해야 합니다."
    else -> null
}
