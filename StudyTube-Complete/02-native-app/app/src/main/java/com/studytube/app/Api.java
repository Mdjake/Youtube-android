package com.studytube.app;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.List;

/**
 * Network layer.
 *
 * Search  : adeel-xtech API (key nahi chahiye)
 * Stream  : ytdlp-ten API se direct_stream URL
 *
 * Note: ye dono third-party APIs hain. Apna backend lagana ho to
 * yahan URL badal do.
 */
public class Api {

    private static final String SEARCH_API = "https://adeel-xtech-apis.vercel.app/api/ytsearch?q=";
    private static final String STREAM_API = "https://ytdlp-ten.vercel.app/yt?dl=";

    public static class Video {
        public final String id;
        public final String title;
        public final String author;

        public Video(String id, String title, String author) {
            this.id = id;
            this.title = title;
            this.author = author;
        }
    }

    public static List<Video> search(String query) throws Exception {
        String body = get(SEARCH_API + URLEncoder.encode(query, "UTF-8"));
        JSONObject root = new JSONObject(body);
        JSONArray arr = root.optJSONArray("result");

        List<Video> out = new ArrayList<>();
        if (arr == null) return out;

        for (int i = 0; i < arr.length(); i++) {
            JSONObject item = arr.getJSONObject(i);
            String id = idFromUrl(item.optString("url"));
            if (id == null) continue;
            out.add(new Video(id, item.optString("title"), item.optString("author")));
        }
        return out;
    }

    /** Video ID se direct playable stream URL nikaalo. */
    public static String streamUrl(String videoId) throws Exception {
        String watch = "https://www.youtube.com/watch?v=" + videoId;
        String body = get(STREAM_API + URLEncoder.encode(watch, "UTF-8"));
        JSONObject root = new JSONObject(body);
        JSONObject stream = root.optJSONObject("direct_stream");
        if (stream == null) return null;
        String url = stream.optString("url", "");
        return url.isEmpty() ? null : url;
    }

    private static String get(String urlStr) throws Exception {
        HttpURLConnection conn = null;
        BufferedReader reader = null;
        try {
            conn = (HttpURLConnection) new URL(urlStr).openConnection();
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("User-Agent", "StudyTube/1.0");

            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) throw new Exception("HTTP " + code);

            reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) sb.append(line);
            return sb.toString();
        } finally {
            if (reader != null) {
                try {
                    reader.close();
                } catch (Exception ignored) {
                }
            }
            if (conn != null) conn.disconnect();
        }
    }

    private static String idFromUrl(String url) {
        if (url == null) return null;
        int i = url.indexOf("v=");
        if (i < 0) return null;
        String id = url.substring(i + 2);
        int amp = id.indexOf('&');
        if (amp >= 0) id = id.substring(0, amp);
        return id.matches("[A-Za-z0-9_-]{11}") ? id : null;
    }
}
