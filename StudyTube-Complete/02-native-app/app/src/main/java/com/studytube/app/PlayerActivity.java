package com.studytube.app;

import android.app.PictureInPictureParams;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Rational;
import android.view.View;
import android.widget.Toast;

import androidx.annotation.OptIn;
import androidx.appcompat.app.AppCompatActivity;
import androidx.media3.common.MediaItem;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.ui.PlayerView;

/**
 * ExoPlayer wala player — PiP aur background audio ke saath.
 *
 * ExoPlayer hi YouTube ke streams ke liye sahi hai. Android ka purana
 * MediaPlayer/VideoView inpe video render nahi karta (audio chalta hai,
 * screen kaali reh jaati hai) — wahi problem demo app mein thi.
 */
@OptIn(markerClass = UnstableApi.class)
public class PlayerActivity extends AppCompatActivity {

    public static final String EXTRA_URL = "extra_url";
    public static final String EXTRA_TITLE = "extra_title";
    public static final String EXTRA_ID = "extra_id";

    private ExoPlayer player;
    private String videoId;

    private final Handler handler = new Handler(Looper.getMainLooper());

    private final Runnable saveTick = new Runnable() {
        @Override
        public void run() {
            saveNow();
            handler.postDelayed(this, 5000);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_player);

        PlayerView playerView = findViewById(R.id.playerView);

        String url = getIntent().getStringExtra(EXTRA_URL);
        videoId = getIntent().getStringExtra(EXTRA_ID);
        String title = getIntent().getStringExtra(EXTRA_TITLE);

        if (title != null) setTitle(title);

        if (url == null) {
            Toast.makeText(this, "Stream URL nahi mila", Toast.LENGTH_LONG).show();
            finish();
            return;
        }

        player = new ExoPlayer.Builder(this).build();
        playerView.setPlayer(player);
        player.setMediaItem(MediaItem.fromUri(url));
        player.prepare();

        // Jahan chhoda tha wahin se shuru
        long resume = History.getPosition(this, videoId);
        if (resume > 3) player.seekTo(resume * 1000L);

        player.setPlayWhenReady(true);
        handler.postDelayed(saveTick, 5000);
    }

    private void saveNow() {
        if (player != null && videoId != null) {
            History.savePosition(this, videoId, player.getCurrentPosition() / 1000);
        }
    }

    @Override
    protected void onStop() {
        super.onStop();
        saveNow();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (player != null) {
            player.release();
            player = null;
        }
        super.onDestroy();
    }

    /** Home dabate waqt: video chal raha ho to PiP kholo. */
    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && player != null
                && player.isPlaying()) {
            enterPip();
        }
    }

    private void enterPip() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        try {
            PictureInPictureParams.Builder builder = new PictureInPictureParams.Builder()
                    .setAspectRatio(new Rational(16, 9));

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                builder.setAutoEnterEnabled(true);
                builder.setSeamlessResizeEnabled(false);
            }

            setPictureInPictureParams(builder.build());
            enterPictureInPictureMode(builder.build());
        } catch (Exception ignored) {
            // device PiP support nahi karta
        }
    }

    @Override
    public void onPictureInPictureModeChanged(boolean isInPip, Configuration config) {
        super.onPictureInPictureModeChanged(isInPip, config);
        View hint = findViewById(R.id.pipHint);
        if (hint != null) hint.setVisibility(isInPip ? View.GONE : View.VISIBLE);
    }
}
