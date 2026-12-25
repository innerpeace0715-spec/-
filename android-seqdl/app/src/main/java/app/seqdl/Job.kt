package app.seqdl

/** 다운로드 작업 설정. Worker 의 inputData 로 넘긴다. */
data class Job(
    val template: String,
    val chapters: String,
    val exts: String,
    val treeUri: String,
    val pageStart: Int,
    val maxPages: Int,
    val missLimit: Int,
    val delayMs: Long,
    val referer: String,
    val minBytes: Int,
) {
    companion object {
        const val KEY_TEMPLATE = "template"
        const val KEY_CHAPTERS = "chapters"
        const val KEY_EXTS = "exts"
        const val KEY_TREE = "tree"
        const val KEY_PAGE_START = "pageStart"
        const val KEY_MAX_PAGES = "maxPages"
        const val KEY_MISS_LIMIT = "missLimit"
        const val KEY_DELAY = "delayMs"
        const val KEY_REFERER = "referer"
        const val KEY_MIN_BYTES = "minBytes"

        // 진행 상황 보고용 키
        const val P_CHAPTER = "pChapter"
        const val P_PAGE = "pPage"
        const val P_DONE = "pDone"
        const val P_BYTES = "pBytes"
        const val P_MESSAGE = "pMessage"
    }
}
