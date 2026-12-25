package app.seqdl

import android.content.Context

/** 입력값을 다음 실행 때도 유지한다. */
class Prefs(context: Context) {
    private val sp = context.getSharedPreferences("seqdl", Context.MODE_PRIVATE)

    var template: String
        get() = sp.getString("template", "") ?: ""
        set(v) = sp.edit().putString("template", v).apply()

    var chapters: String
        get() = sp.getString("chapters", "1") ?: "1"
        set(v) = sp.edit().putString("chapters", v).apply()

    var exts: String
        get() = sp.getString("exts", "jpg,png,webp") ?: "jpg,png,webp"
        set(v) = sp.edit().putString("exts", v).apply()

    var treeUri: String
        get() = sp.getString("treeUri", "") ?: ""
        set(v) = sp.edit().putString("treeUri", v).apply()

    var treeLabel: String
        get() = sp.getString("treeLabel", "") ?: ""
        set(v) = sp.edit().putString("treeLabel", v).apply()

    var pageStart: Int
        get() = sp.getInt("pageStart", 1)
        set(v) = sp.edit().putInt("pageStart", v).apply()

    var maxPages: Int
        get() = sp.getInt("maxPages", 300)
        set(v) = sp.edit().putInt("maxPages", v).apply()

    var missLimit: Int
        get() = sp.getInt("missLimit", 3)
        set(v) = sp.edit().putInt("missLimit", v).apply()

    var delayMs: Int
        get() = sp.getInt("delayMs", 400)
        set(v) = sp.edit().putInt("delayMs", v).apply()

    var referer: String
        get() = sp.getString("referer", "") ?: ""
        set(v) = sp.edit().putString("referer", v).apply()

    var minBytes: Int
        get() = sp.getInt("minBytes", 1024)
        set(v) = sp.edit().putInt("minBytes", v).apply()
}
