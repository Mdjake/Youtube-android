package com.studytube.app;

import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.inputmethod.EditorInfo;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends AppCompatActivity {

    private EditText searchInput;
    private TextView status;
    private VideoAdapter adapter;

    private final ExecutorService pool = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        searchInput = findViewById(R.id.searchInput);
        status = findViewById(R.id.status);
        Button searchBtn = findViewById(R.id.searchBtn);
        RecyclerView list = findViewById(R.id.list);

        adapter = new VideoAdapter(new VideoAdapter.OnClick() {
            @Override
            public void onVideoClick(Api.Video video) {
                openVideo(video);
            }
        });

        list.setLayoutManager(new LinearLayoutManager(this));
        list.setAdapter(adapter);

        searchBtn.setOnClickListener(new android.view.View.OnClickListener() {
            @Override
            public void onClick(android.view.View v) {
                doSearch();
            }
        });

        searchInput.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override
            public boolean onEditorAction(TextView v, int actionId, android.view.KeyEvent event) {
                if (actionId == EditorInfo.IME_ACTION_SEARCH) {
                    doSearch();
                    return true;
                }
                return false;
            }
        });
    }

    private void doSearch() {
        final String query = searchInput.getText().toString().trim();
        if (query.isEmpty()) {
            status.setText("Kuch likho pehle");
            return;
        }

        status.setText("Search ho raha hai…");

        pool.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    final List<Api.Video> found = Api.search(query);
                    main.post(new Runnable() {
                        @Override
                        public void run() {
                            adapter.setItems(found);
                            status.setText(found.size() + " videos — koi bhi tap karo");
                        }
                    });
                } catch (final Exception e) {
                    main.post(new Runnable() {
                        @Override
                        public void run() {
                            status.setText("Search fail: " + e.getMessage());
                        }
                    });
                }
            }
        });
    }

    private void openVideo(final Api.Video video) {
        status.setText("Stream nikal rahe hain…");

        pool.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    final String url = Api.streamUrl(video.id);
                    main.post(new Runnable() {
                        @Override
                        public void run() {
                            if (url == null) {
                                status.setText("Stream nahi mila — dusra video try karo");
                                return;
                            }
                            status.setText("");
                            History.addRecent(MainActivity.this, video.id);

                            Intent intent = new Intent(MainActivity.this, PlayerActivity.class);
                            intent.putExtra(PlayerActivity.EXTRA_URL, url);
                            intent.putExtra(PlayerActivity.EXTRA_TITLE, video.title);
                            intent.putExtra(PlayerActivity.EXTRA_ID, video.id);
                            startActivity(intent);
                        }
                    });
                } catch (final Exception e) {
                    main.post(new Runnable() {
                        @Override
                        public void run() {
                            status.setText("Fail: " + e.getMessage());
                        }
                    });
                }
            }
        });
    }

    @Override
    protected void onDestroy() {
        pool.shutdownNow();
        super.onDestroy();
    }
}
