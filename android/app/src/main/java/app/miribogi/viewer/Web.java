package app.miribogi.viewer;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;

/** 화면에 파일을 내어 줄 때 쓰는 셈: 파일 종류, 일부분(Range) 요청. 안드로이드 없이도 돌려 볼 수 있게 따로 둔다. */
final class Web {
    private Web() { }

    /** 경로의 확장자로 본 종류. 모듈 스크립트와 wasm은 종류가 맞아야 화면이 받아 준다. */
    static String type(String path) {
        int dot = path.lastIndexOf('.');
        String ext = dot < 0 || path.indexOf('/', dot) >= 0 ? "" : path.substring(dot + 1).toLowerCase(Locale.ROOT);
        switch (ext) {
            case "html": case "htm": return "text/html";
            case "js": case "mjs": return "text/javascript";
            case "css": return "text/css";
            case "json": case "map": case "webmanifest": return "application/json";
            case "wasm": return "application/wasm";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "gif": return "image/gif";
            case "webp": return "image/webp";
            case "ico": return "image/x-icon";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            case "ttf": return "font/ttf";
            case "otf": return "font/otf";
            case "txt": return "text/plain";
            case "pdf": return "application/pdf";
            case "mp4": case "m4v": return "video/mp4";
            case "webm": return "video/webm";
            case "mkv": return "video/x-matroska";
            case "mov": return "video/quicktime";
            case "3gp": return "video/3gpp";
            case "ogv": return "video/ogg";
            case "mp3": return "audio/mpeg";
            case "m4a": case "m4b": case "aac": return "audio/mp4";
            case "wav": return "audio/wav";
            case "ogg": case "oga": case "opus": return "audio/ogg";
            case "flac": return "audio/flac";
            case "weba": return "audio/webm";
            default: return "application/octet-stream";
        }
    }

    static boolean text(String type) {
        return type.startsWith("text/") || type.equals("application/json") || type.equals("image/svg+xml");
    }

    /**
     * Range 머리말("bytes=a-b", "bytes=a-", "bytes=-n")을 읽는다. size: 파일 크기.
     * 돌려주는 것: 일부분 요청이 아니면 null, 맞지 않는 범위면 {-1, -1}, 아니면 {처음, 끝}(끝 포함).
     */
    static long[] range(String header, long size) {
        if (header == null) return null;
        String h = header.trim().toLowerCase(Locale.ROOT);
        if (!h.startsWith("bytes=") || h.indexOf(',') >= 0) return null;
        String spec = h.substring(6).trim();
        int dash = spec.indexOf('-');
        if (dash < 0) return null;
        String a = spec.substring(0, dash).trim(), b = spec.substring(dash + 1).trim();
        try {
            long from, to;
            if (a.isEmpty()) {
                if (b.isEmpty()) return null;
                long n = Long.parseLong(b);
                if (n <= 0 || size <= 0) return new long[] { -1, -1 };
                from = Math.max(0, size - n);
                to = size - 1;
            } else {
                from = Long.parseLong(a);
                to = b.isEmpty() ? size - 1 : Math.min(Long.parseLong(b), size - 1);
            }
            if (from >= size || to < from) return new long[] { -1, -1 };
            return new long[] { from, to };
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /** n바이트를 건너뛴다(skip이 덜 건너뛰어도 끝까지). */
    static void skip(InputStream in, long n) throws IOException {
        byte[] buf = null;
        while (n > 0) {
            long s = in.skip(n);
            if (s <= 0) {
                if (buf == null) buf = new byte[8192];
                int r = in.read(buf, 0, (int) Math.min(buf.length, n));
                if (r < 0) throw new IOException("끝을 넘어섬");
                s = r;
            }
            n -= s;
        }
    }

    /** 앞에서부터 정해진 길이만 내어 주는 흐름. */
    static final class Part extends FilterInputStream {
        private long left;

        Part(InputStream in, long length) { super(in); left = length; }

        @Override public int read() throws IOException {
            if (left <= 0) return -1;
            int b = super.read();
            if (b >= 0) left--;
            return b;
        }

        @Override public int read(byte[] b, int off, int len) throws IOException {
            if (left <= 0) return -1;
            int r = super.read(b, off, (int) Math.min(len, left));
            if (r > 0) left -= r;
            return r;
        }

        @Override public long skip(long n) throws IOException {
            long s = super.skip(Math.min(n, left));
            if (s > 0) left -= s;
            return s;
        }

        @Override public int available() throws IOException { return (int) Math.min(super.available(), left); }
    }
}
