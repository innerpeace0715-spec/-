package app.seqdl

/**
 * URL 템플릿과 회차 범위를 다루는 순수 함수 모음.
 * 안드로이드 의존성이 없으므로 단위 테스트가 쉽다.
 */
object Template {

    private val PLACEHOLDER = Regex("""\{(ch|p|chapter|page)(?::0(\d+)d)?}""")

    /**
     * "{ch:03d}/{p:03d}.jpg" 같은 템플릿을 실제 주소로 바꾼다.
     * 파이썬의 format 문법 중 제로패딩만 지원한다.
     */
    fun build(template: String, ch: Int, p: Int): String =
        PLACEHOLDER.replace(template) { m ->
            val value = when (m.groupValues[1]) {
                "ch", "chapter" -> ch
                else -> p
            }
            val pad = m.groupValues[2].toIntOrNull() ?: 0
            if (pad > 0) value.toString().padStart(pad, '0') else value.toString()
        }

    /** 템플릿에 쪽 번호 자리가 있는지 확인한다. 없으면 무한 루프가 된다. */
    fun hasPagePlaceholder(template: String): Boolean =
        PLACEHOLDER.findAll(template).any {
            it.groupValues[1] == "p" || it.groupValues[1] == "page"
        }

    fun hasChapterPlaceholder(template: String): Boolean =
        PLACEHOLDER.findAll(template).any {
            it.groupValues[1] == "ch" || it.groupValues[1] == "chapter"
        }

    /** "1,3,5-8,12" -> [1,3,5,6,7,8,12]. 역순("10-7")도 허용한다. */
    fun parseRanges(spec: String): List<Int> {
        val out = LinkedHashSet<Int>()
        for (raw in spec.split(",")) {
            val part = raw.trim()
            if (part.isEmpty()) continue
            val dash = part.indexOf('-', startIndex = if (part.startsWith("-")) 1 else 0)
            if (dash > 0) {
                val a = part.substring(0, dash).trim().toIntOrNull() ?: continue
                val b = part.substring(dash + 1).trim().toIntOrNull() ?: continue
                if (b >= a) (a..b).forEach { out.add(it) }
                else (a downTo b).forEach { out.add(it) }
            } else {
                part.toIntOrNull()?.let { out.add(it) }
            }
        }
        return out.toList()
    }

    /**
     * 내려받은 바이트의 실제 이미지 포맷을 알아낸다.
     * 주소는 .jpg 인데 내용이 PNG/WebP인 경우가 흔하다.
     */
    fun sniffExtension(data: ByteArray, fallback: String): String {
        fun at(vararg bytes: Int, offset: Int = 0): Boolean {
            if (data.size < offset + bytes.size) return false
            return bytes.withIndex().all { (i, b) ->
                (data[offset + i].toInt() and 0xFF) == b
            }
        }
        return when {
            at(0xFF, 0xD8, 0xFF) -> "jpg"
            at(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A) -> "png"
            at(0x47, 0x49, 0x46, 0x38) -> "gif"
            at(0x42, 0x4D) -> "bmp"
            at(0x52, 0x49, 0x46, 0x46) && at(0x57, 0x45, 0x42, 0x50, offset = 8) -> "webp"
            at(0x66, 0x74, 0x79, 0x70, offset = 4) -> "avif"
            else -> fallback
        }
    }

    /** 템플릿 끝의 확장자를 다른 것으로 바꾼다. */
    fun swapExtension(url: String, ext: String): String =
        url.replace(Regex("""\.(jpe?g|png|webp|gif|avif|bmp)(?=$|\?)""",
            RegexOption.IGNORE_CASE), ".$ext")

    fun humanBytes(n: Long): String {
        var v = n.toDouble()
        for (u in listOf("B", "KB", "MB", "GB")) {
            if (v < 1024) return String.format("%.1f%s", v, u)
            v /= 1024
        }
        return String.format("%.1fTB", v)
    }
}
