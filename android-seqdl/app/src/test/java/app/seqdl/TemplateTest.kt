package app.seqdl

import org.junit.Assert.*
import org.junit.Test

class TemplateTest {

    @Test fun `제로패딩이 적용된다`() {
        assertEquals("https://s/c007/003.jpg",
            Template.build("https://s/c{ch:03d}/{p:03d}.jpg", 7, 3))
    }

    @Test fun `패딩 없는 자리는 그대로 찍힌다`() {
        assertEquals("https://s/7/3.jpg",
            Template.build("https://s/{ch}/{p}.jpg", 7, 3))
    }

    @Test fun `세자리를 넘는 번호는 잘리지 않는다`() {
        assertEquals("https://s/c1234/0567.jpg",
            Template.build("https://s/c{ch:03d}/{p:04d}.jpg", 1234, 567))
    }

    @Test fun `chapter page 별칭도 동작한다`() {
        assertEquals("https://s/12/0003.jpg",
            Template.build("https://s/{chapter}/{page:04d}.jpg", 12, 3))
    }

    @Test fun `쪽 번호 자리 유무를 판별한다`() {
        assertTrue(Template.hasPagePlaceholder("a/{p:03d}.jpg"))
        assertTrue(Template.hasPagePlaceholder("a/{page}.jpg"))
        assertFalse(Template.hasPagePlaceholder("a/{ch:03d}.jpg"))
        assertFalse(Template.hasPagePlaceholder("a/003.jpg"))
    }

    @Test fun `회차 자리 유무를 판별한다`() {
        assertTrue(Template.hasChapterPlaceholder("a/{ch}/{p}.jpg"))
        assertFalse(Template.hasChapterPlaceholder("a/{p}.jpg"))
    }

    @Test fun `회차 범위를 파싱한다`() {
        assertEquals(listOf(1, 3, 5, 6, 7, 8, 12),
            Template.parseRanges("1,3,5-8,12"))
    }

    @Test fun `역순 범위도 파싱한다`() {
        assertEquals(listOf(10, 9, 8, 7), Template.parseRanges("10-7"))
    }

    @Test fun `중복은 제거되고 순서는 유지된다`() {
        assertEquals(listOf(3, 1, 2), Template.parseRanges("3,1,2,3,1"))
    }

    @Test fun `공백과 빈 항목을 견딘다`() {
        assertEquals(listOf(1, 2, 5), Template.parseRanges(" 1 , 2 ,, 5 "))
    }

    @Test fun `잘못된 입력은 무시된다`() {
        assertEquals(listOf(4), Template.parseRanges("abc,4,x-y"))
        assertEquals(emptyList<Int>(), Template.parseRanges(""))
    }

    @Test fun `JPEG 시그니처를 알아본다`() {
        val jpg = byteArrayOf(0xFF.toByte(), 0xD8.toByte(), 0xFF.toByte(), 0x00)
        assertEquals("jpg", Template.sniffExtension(jpg, "png"))
    }

    @Test fun `PNG 시그니처를 알아본다`() {
        val png = byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)
        assertEquals("png", Template.sniffExtension(png, "jpg"))
    }

    @Test fun `WebP 시그니처를 알아본다`() {
        val webp = "RIFF".toByteArray() + ByteArray(4) + "WEBP".toByteArray()
        assertEquals("webp", Template.sniffExtension(webp, "jpg"))
    }

    @Test fun `모르는 포맷은 기본값을 쓴다`() {
        assertEquals("jpg", Template.sniffExtension(byteArrayOf(1, 2, 3, 4), "jpg"))
    }

    @Test fun `짧은 데이터에서 범위를 벗어나지 않는다`() {
        assertEquals("jpg", Template.sniffExtension(byteArrayOf(0x52), "jpg"))
        assertEquals("jpg", Template.sniffExtension(ByteArray(0), "jpg"))
    }

    @Test fun `확장자를 바꾼다`() {
        assertEquals("https://s/c1/003.webp",
            Template.swapExtension("https://s/c1/003.jpg", "webp"))
    }

    @Test fun `쿼리스트링이 있어도 확장자만 바꾼다`() {
        assertEquals("https://s/003.png?v=2",
            Template.swapExtension("https://s/003.jpg?v=2", "png"))
    }

    @Test fun `경로 중간의 비슷한 문자열은 건드리지 않는다`() {
        assertEquals("https://s.jpg.net/003.png",
            Template.swapExtension("https://s.jpg.net/003.jpg", "png"))
    }

    @Test fun `용량 표기가 맞다`() {
        assertEquals("512.0B", Template.humanBytes(512))
        assertEquals("1.0KB", Template.humanBytes(1024))
        assertEquals("1.5MB", Template.humanBytes(1024 * 1536))
    }
}
