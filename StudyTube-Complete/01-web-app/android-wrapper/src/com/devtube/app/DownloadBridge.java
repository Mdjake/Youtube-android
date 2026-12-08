package com.devtube.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Video ko gallery (Movies/StudyTube) mein save karta hai.
 * WebView se aise bulaya jaata hai:
 *   window.StudyTube.download(videoId, url, title)
 * Progress wapas JS mein aata hai:
 *   window.__stDownloadProgress(videoId, pct, status, message)
 */
public class DownloadBridge {

    private final Activity activity;
    private final WebView webView;
    private final ExecutorService pool = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());

    public DownloadBridge(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
    }

    @JavascriptInterface
    public boolean isAvailable() {
        return true;
    }

    @JavascriptInterface
    public void download(final String videoId, final String url, final String title) {
        if (url == null || url.length() == 0) {
            emit(videoId, 0, "error", "Download link nahi mila");
            return;
        }
        pool.execute(new Runnable() {
            @Override
            public void run() {
                save(videoId, url, title);
            }
        });
    }

    // ------------------------------------------------------------------ save

    private void save(String videoId, String url, String title) {
        String fileName = safeName(title, videoId);
        HttpURLConnection conn = null;
        InputStream in = null;
        OutputStream out = null;
        Uri pendingUri = null;

        try {
            conn = (HttpURLConnection) new URL(url).openConnection();
            conn.setConnectTimeout(20000);
            conn.setReadTimeout(60000);
            conn.setRequestProperty("User-Agent", "Mozilla/5.0");
            conn.setInstanceFollowRedirects(true);

            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                emit(videoId, 0, "error", "Server ne " + code + " diya");
                return;
            }

            long total = -1;
            String lenHeader = conn.getHeaderField("Content-Length");
            if (lenHeader != null) {
                try {
                    total = Long.parseLong(lenHeader.trim());
                } catch (NumberFormatException ignored) {
                }
            }

            in = conn.getInputStream();
            emit(videoId, 0, "start", "Download shuru...");

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Video.Media.DISPLAY_NAME, fileName);
                values.put(MediaStore.Video.Media.MIME_TYPE, "video/mp4");
                values.put(MediaStore.Video.Media.RELATIVE_PATH,
                        Environment.DIRECTORY_MOVIES + "/StudyTube");
                values.put(MediaStore.Video.Media.IS_PENDING, 1);

                ContentResolver resolver = activity.getContentResolver();
                pendingUri = resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values);
                if (pendingUri == null) {
                    emit(videoId, 0, "error", "Gallery mein jagah nahi mili");
                    return;
                }
                out = resolver.openOutputStream(pendingUri);
            } else {
                File dir = new File(
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES),
                        "StudyTube");
                if (!dir.exists() && !dir.mkdirs()) {
                    emit(videoId, 0, "error", "Folder nahi ban paya");
                    return;
                }
                out = new FileOutputStream(new File(dir, fileName));
            }

            if (out == null) {
                emit(videoId, 0, "error", "File nahi khuli");
                return;
            }

            byte[] buf = new byte[65536];
            long done = 0;
            int n;
            long lastEmit = 0;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                done += n;
                long now = System.currentTimeMillis();
                if (now - lastEmit > 400) {
                    lastEmit = now;
                    int pct = total > 0 ? (int) (done * 100 / total) : -1;
                    emit(videoId, pct, "progress", human(done) + (total > 0 ? " / " + human(total) : ""));
                }
            }
            out.flush();

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && pendingUri != null) {
                ContentValues doneValues = new ContentValues();
                doneValues.put(MediaStore.Video.Media.IS_PENDING, 0);
                activity.getContentResolver().update(pendingUri, doneValues, null, null);
            } else {
                File dir = new File(
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES),
                        "StudyTube");
                MediaScannerConnection.scanFile(
                        activity,
                        new String[]{new File(dir, fileName).getAbsolutePath()},
                        new String[]{"video/mp4"},
                        null);
            }

            emit(videoId, 100, "done", "Gallery mein save ho gaya: Movies/StudyTube");
        } catch (Exception e) {
            if (pendingUri != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                try {
                    activity.getContentResolver().delete(pendingUri, null, null);
                } catch (Exception ignored) {
                }
            }
            emit(videoId, 0, "error", e.getMessage() == null ? "Download fail" : e.getMessage());
        } finally {
            close(in);
            close(out);
            if (conn != null) conn.disconnect();
        }
    }

    // --------------------------------------------------------------- helpers

    private void emit(final String videoId, final int pct, final String status, final String message) {
        final String js = "window.__stDownloadProgress && window.__stDownloadProgress("
                + q(videoId) + "," + pct + "," + q(status) + "," + q(message) + ");";
        main.post(new Runnable() {
            @Override
            public void run() {
                try {
                    webView.evaluateJavascript(js, null);
                } catch (Exception ignored) {
                }
            }
        });
    }

    private String q(String s) {
        if (s == null) return "''";
        return "'" + s.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ") + "'";
    }

    private String safeName(String title, String videoId) {
        String base = (title == null ? "" : title).trim();
        if (base.length() == 0) base = "studytube-" + videoId;
        base = base.replaceAll("[\\\\/:*?\"<>|]", " ");
        base = base.replaceAll("\\s+", " ").trim();
        if (base.length() > 70) base = base.substring(0, 70).trim();
        return base + ".mp4";
    }

    private String human(long bytes) {
        double mb = bytes / (1024.0 * 1024.0);
        if (mb >= 1024) return String.format(Locale.US, "%.1f GB", mb / 1024.0);
        return String.format(Locale.US, "%.1f MB", mb);
    }

    private void close(java.io.Closeable c) {
        if (c != null) {
            try {
                c.close();
            } catch (Exception ignored) {
            }
        }
    }
}
