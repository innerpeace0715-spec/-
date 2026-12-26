package app.miribogi.viewer;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.UriPermission;
import android.content.res.AssetFileDescriptor;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 미리보기(갤럭시 탭): 앱 안에 담긴 웹 화면(assets/www)을 WebView로 띄우고, 화면이 못 하는 일만 대신 한다.
 * 파일 고르기, 다른 앱이 건넨 파일 읽어 주기, '다운로드/미리보기' 폴더에 저장, 인쇄, 전체 화면, 뒤로 가기.
 * 인터넷 권한이 없다: 화면은 가짜 주소(https://appassets.androidplatform.net/)로 앱 안의 파일만 읽는다.
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    private static final int PICK = 1;

    private FrameLayout root;
    private WebView web;
    private ValueCallback<Uri[]> chooser;                 // 화면의 '파일 고르기'가 기다리는 답
    private final Object gate = new Object();
    private boolean ready;                                // 화면이 파일을 받을 준비가 되었는가
    private String pending = "";                          // 준비 전에 건네받은 파일(JSON)
    private volatile String picked = "";                  // 방금 고른 파일의 자리(JSON)
    private final Map<String, Uri> opened = new ConcurrentHashMap<>();     // 주소 번호 → 파일
    private final Map<String, Saving> saving = new ConcurrentHashMap<>();  // 저장 중인 파일
    private final AtomicInteger seq = new AtomicInteger();
    private View full;                                    // 전체 화면으로 띄운 것
    private WebChromeClient.CustomViewCallback fullDone;

    private static final class Saving {
        final Uri uri; final OutputStream out;
        Saving(Uri uri, OutputStream out) { this.uri = uri; this.out = out; }
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        tint();
        // 상태 표시줄·내비게이션 막대·키보드가 가리는 만큼 안쪽으로 들인다(키보드가 뜨면 화면이 줄어든다).
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, in) -> {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // 메모·설정·최근 항목
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);               // 두 손가락 확대는 화면이 직접 한다
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);                    // 기기의 글자 크기 설정에 도구 막대가 깨지지 않게
        s.setSupportMultipleWindows(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setBackgroundColor(0);
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web.addJavascriptInterface(new Bridge(), "MiribogiAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());

        take(getIntent());
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        take(intent);
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        tint();
    }

    @Override
    protected void onDestroy() {
        for (Saving s : saving.values()) drop(s);
        saving.clear();
        root.removeView(web);
        web.destroy();
        super.onDestroy();
    }

    /** 밝은·어두운 화면에 맞춰 창 바탕과 막대의 글자색을 맞춘다. */
    private void tint() {
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        int base = night ? 0xFF0E1016 : 0xFFEEF1F7;
        getWindow().setBackgroundDrawable(new ColorDrawable(base));
        if (Build.VERSION.SDK_INT < 35) { getWindow().setStatusBarColor(base); getWindow().setNavigationBarColor(base); }
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (c != null) c.setSystemBarsAppearance(night ? 0 : light, light);
        } else {
            int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            View d = getWindow().getDecorView();
            d.setSystemUiVisibility(night ? d.getSystemUiVisibility() & ~light : d.getSystemUiVisibility() | light);
        }
    }

    // ───────── 다른 앱이 건넨 파일 ─────────

    /** '연결 프로그램'이나 '공유'로 받은 파일을 화면에 넘긴다. 화면이 아직 안 떴으면 맡아 둔다. */
    private void take(Intent in) {
        if (in == null) return;
        Uri u = null;
        if (Intent.ACTION_VIEW.equals(in.getAction())) u = in.getData();
        else if (Intent.ACTION_SEND.equals(in.getAction())) u = in.getParcelableExtra(Intent.EXTRA_STREAM);
        if (u == null) return;
        boolean keep = false;   // 다음에도 열 수 있는가(최근 항목에 남길 수 있는가)
        if ((in.getFlags() & Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION) != 0) {
            try { getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); keep = true; } catch (RuntimeException ignored) { }
        }
        String json = describe(u, keep);
        synchronized (gate) {
            if (!ready) { pending = json; return; }
        }
        web.evaluateJavascript("window.__androidOpen&&window.__androidOpen(" + json + ")", null);
    }

    /** 파일의 이름·크기와, 화면이 읽어 갈 주소(/open/번호/이름)를 JSON으로. */
    private String describe(Uri uri, boolean keep) {
        String name = null;
        long size = -1, modified = 0;
        try (Cursor c = getContentResolver().query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (i >= 0) name = c.getString(i);
                i = c.getColumnIndex(OpenableColumns.SIZE);
                if (i >= 0 && !c.isNull(i)) size = c.getLong(i);
                i = c.getColumnIndex("last_modified");
                if (i >= 0 && !c.isNull(i)) modified = c.getLong(i);
            }
        } catch (RuntimeException ignored) { }
        if (name == null || name.isEmpty()) name = uri.getLastPathSegment();
        if (name == null || name.isEmpty()) name = "파일";
        name = name.substring(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
        if (!name.contains(".")) {   // 이름에 확장자가 없으면 종류로 붙인다(무엇으로 열지 이름으로 정한다)
            String ext = null;
            try { ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(getContentResolver().getType(uri)); } catch (RuntimeException ignored) { }
            if (ext != null) name += "." + ext;
        }
        String id = String.valueOf(seq.incrementAndGet());
        opened.put(id, uri);
        try {
            return new JSONObject().put("name", name).put("url", "/open/" + id + "/" + Uri.encode(name)).put("uri", uri.toString())
                    .put("size", size).put("modified", modified).put("keep", keep).toString();
        } catch (org.json.JSONException e) { return "{}"; }
    }

    // ───────── 화면이 부르는 것 ─────────

    private final class Bridge {
        /** 화면이 뜬 직후 한 번: 맡아 둔 파일이 있으면 준다. 이때부터 새 파일은 곧바로 넘긴다. */
        @JavascriptInterface
        public String pending() {
            synchronized (gate) { ready = true; String p = pending; pending = ""; return p; }
        }

        /** 방금 '파일 고르기'로 고른 파일의 자리. 최근 항목에 남기는 데 쓴다. */
        @JavascriptInterface
        public String picked() { String p = picked; picked = ""; return p; }

        /** 최근 항목의 파일을 다시 연다. 사용자가 전에 직접 골라 읽기를 허락한 파일만. */
        @JavascriptInterface
        public String open(String uri) {
            try {
                Uri u = Uri.parse(uri);
                for (UriPermission p : getContentResolver().getPersistedUriPermissions()) if (p.isReadPermission() && p.getUri().equals(u)) return describe(u, true);
            } catch (RuntimeException ignored) { }
            return "{}";
        }

        /** 저장 시작: '다운로드/미리보기'에 새 파일을 만든다(같은 이름이 있으면 번호가 붙는다. 덮어쓰지 않는다). 번호를 돌려준다. */
        @JavascriptInterface
        public String saveBegin(String name) {
            Uri u = null;
            try {
                name = name.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_").trim();
                if (name.isEmpty()) name = "미리보기";
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, typeOf(name));
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/미리보기");
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                OutputStream out = u == null ? null : getContentResolver().openOutputStream(u);
                if (out == null) throw new IOException();
                String id = "s" + seq.incrementAndGet();
                saving.put(id, new Saving(u, out));
                return id;
            } catch (Exception e) {
                if (u != null) try { getContentResolver().delete(u, null, null); } catch (RuntimeException ignored) { }
                return "";
            }
        }

        /** 저장할 내용의 한 조각(base64). */
        @JavascriptInterface
        public boolean saveChunk(String id, String base64) {
            Saving s = saving.get(id);
            if (s == null) return false;
            try { s.out.write(Base64.decode(base64, Base64.DEFAULT)); return true; } catch (Exception e) { return false; }
        }

        /** 저장 끝. ok가 아니면 만들던 파일을 지운다. 저장된 이름을 돌려준다(실패하면 빈 글). */
        @JavascriptInterface
        public String saveEnd(String id, boolean ok) {
            Saving s = saving.remove(id);
            if (s == null) return "";
            if (!ok) { drop(s); return ""; }
            try {
                s.out.flush();
                s.out.close();
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContentResolver().update(s.uri, v, null, null);
                try (Cursor c = getContentResolver().query(s.uri, new String[] { MediaStore.MediaColumns.DISPLAY_NAME }, null, null, null)) {
                    if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
                }
                return "파일";
            } catch (Exception e) { drop(s); return ""; }
        }

        /** 지금 화면(인쇄용으로 차려 둔 쪽 그림들)을 인쇄한다. 끝나면 화면에 afterprint를 알린다. */
        @JavascriptInterface
        public void print(String title) {
            runOnUiThread(() -> {
                String job = title == null || title.isEmpty() ? "미리보기" : title;
                PrintDocumentAdapter inner = web.createPrintDocumentAdapter(job);
                PrintDocumentAdapter outer = new PrintDocumentAdapter() {
                    @Override public void onStart() { inner.onStart(); }
                    @Override public void onLayout(PrintAttributes a, PrintAttributes b, CancellationSignal c, LayoutResultCallback cb, Bundle x) { inner.onLayout(a, b, c, cb, x); }
                    @Override public void onWrite(PageRange[] p, ParcelFileDescriptor d, CancellationSignal c, WriteResultCallback cb) { inner.onWrite(p, d, c, cb); }
                    @Override public void onFinish() { inner.onFinish(); web.evaluateJavascript("window.dispatchEvent(new Event('afterprint'))", null); }
                };
                try { ((PrintManager) getSystemService(Context.PRINT_SERVICE)).print(job, outer, new PrintAttributes.Builder().build()); }
                catch (RuntimeException e) { web.evaluateJavascript("window.dispatchEvent(new Event('afterprint'))", null); }
            });
        }

        @JavascriptInterface
        public boolean copyText(String text) {
            try {
                ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("미리보기", text));
                return true;
            } catch (RuntimeException e) { return false; }
        }
    }

    private void drop(Saving s) {
        try { s.out.close(); } catch (Exception ignored) { }
        try { getContentResolver().delete(s.uri, null, null); } catch (RuntimeException ignored) { }
    }

    // ───────── 화면이 읽는 주소 ─────────

    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String p = u.getPath();
            if (p == null || p.isEmpty() || p.equals("/")) p = "/index.html";
            try {
                if (p.startsWith("/open/")) return file(p, req.getRequestHeaders());
                if (p.contains("..")) return none(404, "Not Found");
                Map<String, String> h = new HashMap<>();
                h.put("Cache-Control", "no-cache");
                String type = Web.type(p);
                // .gz 파일은 이름 끝에 _를 붙여 담았다(app/build.gradle 참고)
                return new WebResourceResponse(type, Web.text(type) ? "utf-8" : null, 200, "OK", h, getAssets().open("www" + (p.endsWith(".gz") ? p + "_" : p)));
            } catch (IOException | RuntimeException e) {
                return none(404, "Not Found");
            }
        }

        /** /open/번호/이름: 다른 앱이 건넨 파일의 내용. 동영상을 건너뛰며 볼 수 있게 일부분(Range) 요청도 받는다. */
        private WebResourceResponse file(String path, Map<String, String> headers) throws IOException {
            String[] part = path.split("/", 4);   // "", "open", 번호, 이름
            Uri uri = part.length > 2 ? opened.get(part[2]) : null;
            if (uri == null) return none(404, "Not Found");
            AssetFileDescriptor fd = getContentResolver().openAssetFileDescriptor(uri, "r");
            if (fd == null) return none(404, "Not Found");
            long size = fd.getLength();
            InputStream in = fd.createInputStream();
            String type = Web.type(path);
            if (type.equals("application/octet-stream")) { try { String t = getContentResolver().getType(uri); if (t != null) type = t; } catch (RuntimeException ignored) { } }
            String range = null;
            if (headers != null) for (Map.Entry<String, String> e : headers.entrySet()) if ("range".equalsIgnoreCase(e.getKey())) range = e.getValue();
            long[] r = size >= 0 ? Web.range(range, size) : null;
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-store");
            if (size >= 0) h.put("Accept-Ranges", "bytes");
            if (r == null) {
                if (size >= 0) h.put("Content-Length", String.valueOf(size));
                return new WebResourceResponse(type, null, 200, "OK", h, in);
            }
            if (r[0] < 0) { in.close(); h.put("Content-Range", "bytes */" + size); return new WebResourceResponse(type, null, 416, "Range Not Satisfiable", h, new ByteArrayInputStream(new byte[0])); }
            Web.skip(in, r[0]);
            h.put("Content-Range", "bytes " + r[0] + "-" + r[1] + "/" + size);
            h.put("Content-Length", String.valueOf(r[1] - r[0] + 1));
            return new WebResourceResponse(type, null, 206, "Partial Content", h, new Web.Part(in, r[1] - r[0] + 1));
        }

        private WebResourceResponse none(int code, String why) {
            return new WebResourceResponse("text/plain", "utf-8", code, why, new HashMap<>(), new ByteArrayInputStream(new byte[0]));
        }

        /** 문서 속 링크·검색은 브라우저로 넘긴다(이 앱은 인터넷에 나가지 않는다). */
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            String scheme = u.getScheme() == null ? "" : u.getScheme().toLowerCase(Locale.ROOT);
            if (HOST.equals(u.getHost()) || scheme.equals("about") || scheme.equals("blob") || scheme.equals("data")) return false;
            if (scheme.equals("http") || scheme.equals("https") || scheme.equals("mailto") || scheme.equals("tel")) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (ActivityNotFoundException ignored) { }
            }
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap icon) {
            synchronized (gate) { ready = false; }
        }

        /** 화면을 그리던 프로세스가 죽으면(메모리 부족 등) 앱이 통째로 꺼지지 않게 화면을 새로 띄운다. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate();
            return true;
        }
    }

    // ───────── 파일 고르기·전체 화면 ─────────

    private final class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
            if (chooser != null) chooser.onReceiveValue(null);
            chooser = cb;
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
            try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { chooser = null; return false; }
            return true;
        }

        @Override
        public void onShowCustomView(View view, CustomViewCallback cb) {
            if (full != null) { cb.onCustomViewHidden(); return; }
            full = view; fullDone = cb;
            root.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            web.setVisibility(View.GONE);
            bars(false);
        }

        @Override
        public void onHideCustomView() {
            if (full == null) return;
            root.removeView(full);
            full = null;
            web.setVisibility(View.VISIBLE);
            if (fullDone != null) fullDone.onCustomViewHidden();
            fullDone = null;
            bars(true);
        }

        /** 동영상이 뜨기 전의 회색 재생 그림을 없앤다. */
        @Override
        public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }
    }

    private void bars(boolean show) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            if (show) c.show(WindowInsets.Type.systemBars());
            else { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
        } else {
            int hide = View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
            View d = getWindow().getDecorView();
            d.setSystemUiVisibility(show ? d.getSystemUiVisibility() & ~hide : d.getSystemUiVisibility() | hide);
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK || chooser == null) return;
        ValueCallback<Uri[]> cb = chooser;
        chooser = null;
        Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        picked = "";
        if (u != null) {
            try {
                getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                JSONObject o = new JSONObject(describe(u, true));
                picked = new JSONObject().put("name", o.optString("name")).put("uri", u.toString()).toString();
            } catch (Exception ignored) { }
        }
        cb.onReceiveValue(u == null ? null : new Uri[] { u });
    }

    /** 뒤로 가기: 화면에 열려 있는 것(대화상자·찾기·문서)부터 닫고, 닫을 것이 없으면 앱을 뒤로 보낸다(끄지 않는다). */
    @Override
    public void onBackPressed() {
        if (full != null) {   // 동영상을 화면 가득 띄운 중: 그것만 닫는다
            web.evaluateJavascript("document.fullscreenElement&&document.exitFullscreen()", null);
            return;
        }
        web.evaluateJavascript("(function(){try{return !!(window.__androidBack&&window.__androidBack())}catch(e){return false}})()",
                v -> { if (!"true".equals(v)) moveTaskToBack(true); });
    }

    private static String typeOf(String name) {
        int dot = name.lastIndexOf('.');
        String t = dot < 0 ? null : MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substring(dot + 1).toLowerCase(Locale.ROOT));
        return t == null ? "application/octet-stream" : t;
    }
}
