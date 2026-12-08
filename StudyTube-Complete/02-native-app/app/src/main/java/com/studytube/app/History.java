package com.studytube.app;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * Chhoti local storage — resume position aur recent videos.
 * Ise baad mein Supabase se replace kar sakte ho.
 */
public class History {

    private static final String PREFS = "studytube";
    private static final String KEY_POS = "pos_";
    private static final String KEY_RECENT = "recent_ids";

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Video kitne second pe chhoda tha. */
    public static long getPosition(Context ctx, String videoId) {
        if (videoId == null) return 0;
        return prefs(ctx).getLong(KEY_POS + videoId, 0);
    }

    public static void savePosition(Context ctx, String videoId, long seconds) {
        if (videoId == null || seconds <= 1) return;
        prefs(ctx).edit().putLong(KEY_POS + videoId, seconds).apply();
    }

    public static void clearPosition(Context ctx, String videoId) {
        if (videoId == null) return;
        prefs(ctx).edit().remove(KEY_POS + videoId).apply();
    }

    /** Recent video ids — comma separated, naya pehle. */
    public static String getRecent(Context ctx) {
        return prefs(ctx).getString(KEY_RECENT, "");
    }

    public static void addRecent(Context ctx, String videoId) {
        if (videoId == null || videoId.isEmpty()) return;

        String existing = prefs(ctx).getString(KEY_RECENT, "");
        StringBuilder sb = new StringBuilder(videoId);

        if (!existing.isEmpty()) {
            for (String id : existing.split(",")) {
                if (!id.isEmpty() && !id.equals(videoId)) {
                    sb.append(',').append(id);
                    if (sb.length() > 900) break;
                }
            }
        }
        prefs(ctx).edit().putString(KEY_RECENT, sb.toString()).apply();
    }
}
