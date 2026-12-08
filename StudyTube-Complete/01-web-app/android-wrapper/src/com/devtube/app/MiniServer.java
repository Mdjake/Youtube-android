package com.devtube.app;

import android.content.res.AssetManager;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Chhota local HTTP server jo APK ke assets se UI serve karta hai aur
 * /api/* requests ko backend tak proxy karta hai.
 *
 * Isse WebView ko same-origin milta hai: na CORS ka jhanjhat, na file:// ki
 * pabandiyaan.
 *
 * Agar backend badalna ho to sirf BACKEND constant badal do.
 */
public class MiniServer {

    /** Yahan apna deployed API base daalo (bina trailing slash). */
    public static final String BACKEND = "https://ytdlp-ten.vercel.app";

    private static final String USER_AGENT = "DevTube-Android/1.0";
    private static final Pattern VIDEO_ID_RE = Pattern.compile("^[A-Za-z0-9_-]{11}$");
    private static final Pattern DIRECT_STREAM_RE =
            Pattern.compile("\"direct_stream\"\\s*:\\s*\\{[^{}]*?\"url\"\\s*:\\s*\"([^\"]+)\"");

    private final AssetManager assets;
    private final ServerSocket socket;
    private final ExecutorService pool = Executors.newCachedThreadPool();

    /**
     * Fixed port zaruri hai. WebView ka origin http://127.0.0.1:<port> hota hai,
     * aur localStorage origin ke saath bandha hota hai. Random port = har baar
     * naya origin = session aur settings gayab. Isliye same port pe hi chalna hai.
     */
    private static final int[] PREFERRED_PORTS = {8787, 8788, 8789, 8790, 8791};

    public MiniServer(AssetManager assets) throws IOException {
        this.assets = assets;
        ServerSocket bound = null;
        for (int port : PREFERRED_PORTS) {
            try {
                bound = new ServerSocket(port, 50, InetAddress.getByName("127.0.0.1"));
                break;
            } catch (IOException busy) {
                // port busy — agla try karo
            }
        }
        if (bound == null) {
            bound = new ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"));
        }
        this.socket = bound;
    }

    public int port() {
        return socket.getLocalPort();
    }

    public void start() {
        Thread t = new Thread(new Runnable() {
            @Override
            public void run() {
                while (!socket.isClosed()) {
                    try {
                        final Socket client = socket.accept();
                        pool.execute(new Runnable() {
                            @Override
                            public void run() {
                                handle(client);
                            }
                        });
                    } catch (IOException e) {
                        break;
                    }
                }
            }
        }, "devtube-http");
        t.setDaemon(true);
        t.start();
    }

    public void stop() {
        try {
            socket.close();
        } catch (IOException ignored) {
        }
        pool.shutdownNow();
    }

    // ---------------------------------------------------------------- request

    private void handle(Socket client) {
        OutputStream out = null;
        try {
            client.setSoTimeout(45000);
            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(client.getInputStream(), "UTF-8"), 8192);

            String requestLine = reader.readLine();
            if (requestLine == null) {
                client.close();
                return;
            }
            String[] parts = requestLine.split(" ");
            if (parts.length < 2) {
                client.close();
                return;
            }
            String method = parts[0];
            String target = parts[1];

            Map<String, String> headers = new HashMap<String, String>();
            String line;
            while ((line = reader.readLine()) != null && line.length() > 0) {
                int idx = line.indexOf(':');
                if (idx > 0) {
                    headers.put(line.substring(0, idx).trim().toLowerCase(Locale.US),
                            line.substring(idx + 1).trim());
                }
            }

            String path = target;
            String query = "";
            int q = target.indexOf('?');
            if (q >= 0) {
                path = target.substring(0, q);
                query = target.substring(q + 1);
            }

            out = client.getOutputStream();

            if (!"GET".equals(method) && !"HEAD".equals(method)) {
                writeSimple(out, 405, "text/plain", "Method Not Allowed".getBytes("UTF-8"));
            } else if (path.startsWith("/api/")) {
                proxy(out, path, query, headers);
            } else {
                serveAsset(out, path);
            }
            out.flush();
        } catch (Exception e) {
            // client disconnect ya timeout: ignore
        } finally {
            try {
                client.close();
            } catch (IOException ignored) {
            }
        }
    }

    // ------------------------------------------------------------- static file

    private void serveAsset(OutputStream out, String path) throws IOException {
        String rel = "/".equals(path) ? "index.html" : path.substring(1);
        if (rel.indexOf("..") >= 0) {
            writeSimple(out, 403, "text/plain", "Forbidden".getBytes("UTF-8"));
            return;
        }
        byte[] data = readAsset(rel);
        if (data == null) {
            // SPA fallback
            data = readAsset("index.html");
            rel = "index.html";
        }
        if (data == null) {
            writeSimple(out, 404, "text/plain", "Not Found".getBytes("UTF-8"));
            return;
        }
        writeSimple(out, 200, mimeOf(rel), data);
    }

    private byte[] readAsset(String rel) {
        InputStream is = null;
        try {
            is = assets.open("www/" + rel);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) > 0) {
                bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        } catch (IOException e) {
            return null;
        } finally {
            if (is != null) {
                try {
                    is.close();
                } catch (IOException ignored) {
                }
            }
        }
    }

    private String mimeOf(String rel) {
        String r = rel.toLowerCase(Locale.US);
        if (r.endsWith(".html")) return "text/html; charset=utf-8";
        if (r.endsWith(".js") || r.endsWith(".mjs")) return "application/javascript; charset=utf-8";
        if (r.endsWith(".css")) return "text/css; charset=utf-8";
        if (r.endsWith(".json")) return "application/json; charset=utf-8";
        if (r.endsWith(".svg")) return "image/svg+xml";
        if (r.endsWith(".png")) return "image/png";
        if (r.endsWith(".jpg") || r.endsWith(".jpeg")) return "image/jpeg";
        if (r.endsWith(".webp")) return "image/webp";
        if (r.endsWith(".ico")) return "image/x-icon";
        if (r.endsWith(".woff2")) return "font/woff2";
        if (r.endsWith(".woff")) return "font/woff";
        if (r.endsWith(".ttf")) return "font/ttf";
        if (r.endsWith(".mp4")) return "video/mp4";
        return "application/octet-stream";
    }

    private void writeSimple(OutputStream out, int code, String mime, byte[] body) throws IOException {
        String head = "HTTP/1.1 " + code + " " + reason(code) + "\r\n"
                + "Content-Type: " + mime + "\r\n"
                + "Content-Length: " + body.length + "\r\n"
                + "Access-Control-Allow-Origin: *\r\n"
                + "Cache-Control: no-store\r\n"
                + "Connection: close\r\n\r\n";
        out.write(head.getBytes("UTF-8"));
        out.write(body);
    }

    private String reason(int code) {
        switch (code) {
            case 200: return "OK";
            case 206: return "Partial Content";
            case 403: return "Forbidden";
            case 404: return "Not Found";
            case 405: return "Method Not Allowed";
            case 502: return "Bad Gateway";
            default: return "Error";
        }
    }

    // ------------------------------------------------------------------ proxy

    private void proxy(OutputStream out, String path, String query, Map<String, String> headers) {
        try {
            if ("/api/stream".equals(path)) {
                proxyStream(out, parseQuery(query), headers);
                return;
            }
            String url = backendUrl(path, parseQuery(query));
            if (url == null) {
                writeSimple(out, 404, "application/json",
                        "{\"error\":\"Unknown endpoint\"}".getBytes("UTF-8"));
                return;
            }
            pipe(out, url, headers);
        } catch (Exception e) {
            String msg = e.getMessage() == null ? e.toString() : e.getMessage();
            try {
                writeSimple(out, 502, "application/json",
                        ("{\"error\":\"" + jsonEscape(msg) + "\"}").getBytes("UTF-8"));
            } catch (IOException ignored) {
            }
        }
    }

    private void pipe(OutputStream out, String urlStr, Map<String, String> headers) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(45000);
        conn.setInstanceFollowRedirects(true);
        conn.setRequestProperty("Accept", "application/json");
        conn.setRequestProperty("User-Agent", USER_AGENT);
        String range = headers.get("range");
        if (range != null) {
            conn.setRequestProperty("Range", range);
        }

        int code = conn.getResponseCode();
        InputStream in = (code >= 400) ? conn.getErrorStream() : conn.getInputStream();
        if (in == null) {
            writeSimple(out, 502, "application/json",
                    "{\"error\":\"Empty upstream response\"}".getBytes("UTF-8"));
            return;
        }

        StringBuilder head = new StringBuilder();
        head.append("HTTP/1.1 ").append(code).append(' ').append(reason(code)).append("\r\n");
        appendHeader(head, "Content-Type", conn.getContentType());
        appendHeader(head, "Content-Range", conn.getHeaderField("Content-Range"));
        appendHeader(head, "Accept-Ranges", conn.getHeaderField("Accept-Ranges"));
        long len = -1;
        String lenHeader = conn.getHeaderField("Content-Length");
        if (lenHeader != null) {
            try {
                len = Long.parseLong(lenHeader.trim());
            } catch (NumberFormatException ignored) {
            }
        }
        if (len >= 0) {
            head.append("Content-Length: ").append(len).append("\r\n");
        }
        head.append("Access-Control-Allow-Origin: *\r\n");
        head.append("Connection: close\r\n\r\n");
        out.write(head.toString().getBytes("UTF-8"));

        byte[] buf = new byte[32768];
        int n;
        while ((n = in.read(buf)) > 0) {
            out.write(buf, 0, n);
        }
        in.close();
        conn.disconnect();
    }

    private void appendHeader(StringBuilder sb, String name, String value) {
        if (value != null && value.length() > 0) {
            sb.append(name).append(": ").append(value).append("\r\n");
        }
    }

    /** /api/stream?id=VIDEO  ->  resolve direct googlevideo URL, phir Range ke saath proxy. */
    private void proxyStream(OutputStream out, Map<String, String> p, Map<String, String> headers)
            throws IOException {
        String id = videoId(p.get("id"));
        if (id == null) {
            writeSimple(out, 404, "application/json",
                    "{\"error\":\"Invalid video id\"}".getBytes("UTF-8"));
            return;
        }
        String metaUrl = BACKEND + "/yt?dl=" + enc("https://www.youtube.com/watch?v=" + id);
        String body = fetchText(metaUrl);
        if (body == null) {
            writeSimple(out, 404, "application/json",
                    "{\"error\":\"Direct stream unavailable\"}".getBytes("UTF-8"));
            return;
        }
        Matcher m = DIRECT_STREAM_RE.matcher(body);
        if (!m.find()) {
            writeSimple(out, 404, "application/json",
                    "{\"error\":\"Direct stream unavailable\"}".getBytes("UTF-8"));
            return;
        }
        String streamUrl = m.group(1).replace("\\u0026", "&").replace("\\/", "/");
        pipe(out, streamUrl, headers);
    }

    private String fetchText(String urlStr) {
        HttpURLConnection conn = null;
        InputStream in = null;
        try {
            conn = (HttpURLConnection) new URL(urlStr).openConnection();
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", USER_AGENT);
            if (conn.getResponseCode() >= 400) return null;
            in = conn.getInputStream();
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            return new String(bos.toByteArray(), "UTF-8");
        } catch (Exception e) {
            return null;
        } finally {
            if (in != null) {
                try {
                    in.close();
                } catch (IOException ignored) {
                }
            }
            if (conn != null) conn.disconnect();
        }
    }

    // ------------------------------------------------------------- url helpers

    private String backendUrl(String path, Map<String, String> p) throws IOException {
        if ("/api/yt/search".equals(path)) {
            String q = p.get("q");
            if (q == null || q.trim().length() == 0) return null;
            String max = p.containsKey("max") ? p.get("max") : "16";
            String st = "true".equals(p.get("include_streams")) ? "true" : "false";
            return BACKEND + "/search?q=" + enc(q) + "&max=" + enc(max) + "&include_streams=" + st;
        }
        if ("/api/yt/video".equals(path)) {
            String id = videoId(p.get("id"));
            if (id == null) return null;
            return BACKEND + "/yt?dl=" + enc("https://www.youtube.com/watch?v=" + id);
        }
        if ("/api/yt/related".equals(path)) {
            String id = videoId(p.get("id"));
            if (id == null) return null;
            String max = p.containsKey("max") ? p.get("max") : "14";
            return BACKEND + "/related?id=" + enc(id) + "&max=" + enc(max);
        }
        if ("/api/yt/comments".equals(path)) {
            String id = videoId(p.get("id"));
            if (id == null) return null;
            String max = p.containsKey("max") ? p.get("max") : "25";
            return BACKEND + "/comments?id=" + enc(id) + "&max=" + enc(max);
        }
        if ("/api/yt/channel".equals(path)) {
            String id = p.get("id");
            if (id == null || id.trim().length() == 0) return null;
            return BACKEND + "/channel?id=" + enc(id.trim());
        }
        if ("/api/yt/playlist".equals(path)) {
            String id = p.get("id");
            if (id == null || id.trim().length() == 0) return null;
            String pid = id.trim();
            int li = pid.indexOf("list=");
            if (li >= 0) {
                pid = pid.substring(li + 5);
                int amp = pid.indexOf('&');
                if (amp >= 0) pid = pid.substring(0, amp);
            }
            if (pid.length() == 0) return null;
            String st = "true".equals(p.get("include_streams")) ? "true" : "false";
            return BACKEND + "/playlist?id=" + enc(pid) + "&include_streams=" + st;
        }
        if ("/api/yt/batch".equals(path)) {
            String ids = p.get("ids");
            if (ids == null || ids.trim().length() == 0) return null;
            return BACKEND + "/batch?ids=" + enc(ids);
        }
        return null;
    }

    private String videoId(String raw) {
        if (raw == null) return null;
        String t = raw.trim();
        if (VIDEO_ID_RE.matcher(t).matches()) return t;
        try {
            URL u = new URL(t);
            String host = u.getHost().toLowerCase(Locale.US);
            if (host.endsWith("youtu.be")) {
                String seg = u.getPath().replaceFirst("^/", "");
                int slash = seg.indexOf('/');
                if (slash >= 0) seg = seg.substring(0, slash);
                if (VIDEO_ID_RE.matcher(seg).matches()) return seg;
            }
            if (host.contains("youtube.com")) {
                String v = queryParam(u.getQuery(), "v");
                if (v != null && VIDEO_ID_RE.matcher(v).matches()) return v;
                String[] parts = u.getPath().split("/");
                for (int i = 0; i < parts.length - 1; i++) {
                    String seg = parts[i];
                    if (("shorts".equals(seg) || "embed".equals(seg) || "live".equals(seg))
                            && VIDEO_ID_RE.matcher(parts[i + 1]).matches()) {
                        return parts[i + 1];
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private String queryParam(String query, String key) {
        if (query == null) return null;
        for (String pair : query.split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0 && pair.substring(0, eq).equals(key)) {
                return pair.substring(eq + 1);
            }
        }
        return null;
    }

    private Map<String, String> parseQuery(String query) {
        Map<String, String> map = new HashMap<String, String>();
        if (query == null || query.length() == 0) return map;
        for (String pair : query.split("&")) {
            if (pair.length() == 0) continue;
            int eq = pair.indexOf('=');
            try {
                if (eq > 0) {
                    map.put(URLDecoder.decode(pair.substring(0, eq), "UTF-8"),
                            URLDecoder.decode(pair.substring(eq + 1), "UTF-8"));
                } else {
                    map.put(URLDecoder.decode(pair, "UTF-8"), "");
                }
            } catch (Exception ignored) {
            }
        }
        return map;
    }

    private String enc(String v) throws IOException {
        return URLEncoder.encode(v, "UTF-8");
    }

    private String jsonEscape(String v) {
        return v.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ").replace("\r", " ");
    }
}
