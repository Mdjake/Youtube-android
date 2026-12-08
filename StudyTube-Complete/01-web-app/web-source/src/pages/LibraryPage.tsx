import { useEffect, useState } from 'react';
import {
  Clock,
  FolderHeart,
  History,
  ListMusic,
  Play,
  Plus,
  ThumbsUp,
  Trash2,
  Users,
} from 'lucide-react';
import type { VideoSummary } from '../types/youtube';
import { searchVideos } from '../services/api';
import { useApp } from '../context/AppContext';
import { VideoCard } from '../components/VideoCard';
import { formatCompactNumber, getAvatarColor, getInitials } from '../utils/format';

export function SubscriptionsPage() {
  const { subscriptions, navigate } = useApp();
  const [feed, setFeed] = useState<VideoSummary[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (subscriptions.length === 0) {
      setFeed([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const targets = subscriptions.slice(0, 4);
    Promise.all(targets.map((s) => searchVideos(s.title, 4, false).catch(() => ({ videos: [] }))))
      .then((results) => {
        if (cancelled) return;
        const merged: VideoSummary[] = [];
        const seen = new Set<string>();
        for (const r of results) {
          for (const v of r.videos || []) {
            if (!seen.has(v.video_id)) {
              seen.add(v.video_id);
              merged.push(v);
            }
          }
        }
        merged.sort((a, b) => {
          const ta = a.published_at ? new Date(a.published_at).getTime() : 0;
          const tb = b.published_at ? new Date(b.published_at).getTime() : 0;
          return tb - ta;
        });
        setFeed(merged);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [subscriptions]);

  if (subscriptions.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-neutral-100 dark:bg-[#212121] flex items-center justify-center mx-auto">
          <Users className="w-8 h-8 text-neutral-400" />
        </div>
        <h1 className="font-display text-xl font-bold text-neutral-900 dark:text-white">
          No subscriptions yet
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Subscribe to your favorite creators while watching videos to build your personalized feed here.
        </p>
        <button
          type="button"
          onClick={() => navigate({ page: 'home' })}
          className="px-5 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-sm font-semibold cursor-pointer"
        >
          Browse Home
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-12 space-y-6">
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-2 border-b border-neutral-200 dark:border-neutral-800">
        {subscriptions.map((sub) => (
          <button
            key={sub.channel_id}
            type="button"
            onClick={() =>
              navigate({ page: 'channel', channelId: sub.channel_id, titleHint: sub.title })
            }
            className="flex flex-col items-center gap-1.5 w-20 shrink-0 group cursor-pointer"
          >
            {sub.thumbnail ? (
              <img
                src={sub.thumbnail}
                alt={sub.title}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full object-cover group-hover:ring-2 ring-[#ff0033] transition-all"
              />
            ) : (
              <span
                className="w-14 h-14 rounded-full flex items-center justify-center text-sm font-bold text-white group-hover:ring-2 ring-[#ff0033]"
                style={{ backgroundColor: getAvatarColor(sub.title) }}
              >
                {getInitials(sub.title)}
              </span>
            )}
            <span className="text-xs font-medium text-neutral-800 dark:text-neutral-200 truncate w-full text-center">
              {sub.title}
            </span>
          </button>
        ))}
      </div>

      <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
        Latest from your channels
      </h2>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8 animate-pulse">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx}>
              <div className="aspect-video rounded-xl bg-neutral-200 dark:bg-[#212121]" />
              <div className="h-4 mt-3 bg-neutral-200 dark:bg-[#212121] rounded w-3/4" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
          {feed.map((v) => (
            <VideoCard key={v.video_id} video={v} layout="grid" />
          ))}
        </div>
      )}
    </div>
  );
}

export function LibraryPage({
  tab = 'overview',
}: {
  tab?: 'overview' | 'history' | 'watch-later' | 'liked' | 'playlists';
}) {
  const {
    navigate,
    history,
    clearHistory,
    watchLater,
    likedVideos,
    customPlaylists,
    createPlaylist,
    deletePlaylist,
    setQueueVideos,
    showToast,
  } = useApp();

  const [newName, setNewName] = useState('');

  const playList = (videos: VideoSummary[], label: string) => {
    if (videos.length === 0) return;
    setQueueVideos(videos.slice(1));
    showToast(`Playing ${label}`);
    navigate({ page: 'watch', videoId: videos[0].video_id });
  };

  const tabs: Array<{ key: typeof tab; label: string }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'history', label: `History (${history.length})` },
    { key: 'watch-later', label: `Watch Later (${watchLater.length})` },
    { key: 'liked', label: `Liked (${likedVideos.length})` },
    { key: 'playlists', label: `Playlists (${customPlaylists.length})` },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-12 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-neutral-100 dark:bg-[#212121] flex items-center justify-center">
            <FolderHeart className="w-5 h-5 text-[#ff0033]" />
          </div>
          <h1 className="font-display text-2xl font-bold text-neutral-900 dark:text-white">
            Your Library
          </h1>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-neutral-200 dark:border-neutral-800 pb-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => navigate({ page: 'library', tab: t.key })}
            className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === t.key
                ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
                : 'bg-neutral-100 dark:bg-[#212121] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#303030]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-10">
          {/* History Preview */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-neutral-500" />
                <h2 className="font-display text-lg font-bold">History</h2>
              </div>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => navigate({ page: 'library', tab: 'history' })}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  View all
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="text-sm text-neutral-500">Videos you watch will show up here.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {history.slice(0, 4).map((v) => (
                  <VideoCard key={v.video_id} video={v} layout="grid" />
                ))}
              </div>
            )}
          </section>

          {/* Watch Later Preview */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-neutral-500" />
                <h2 className="font-display text-lg font-bold">Watch Later</h2>
              </div>
              {watchLater.length > 0 && (
                <button
                  type="button"
                  onClick={() => playList(watchLater, 'Watch Later')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-neutral-100 dark:bg-[#272727] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Play all</span>
                </button>
              )}
            </div>
            {watchLater.length === 0 ? (
              <p className="text-sm text-neutral-500">Save videos to watch later from any video card.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {watchLater.slice(0, 4).map((v) => (
                  <VideoCard key={v.video_id} video={v} layout="grid" />
                ))}
              </div>
            )}
          </section>

          {/* Liked Preview */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ThumbsUp className="w-5 h-5 text-neutral-500" />
                <h2 className="font-display text-lg font-bold">Liked Videos</h2>
              </div>
              {likedVideos.length > 0 && (
                <button
                  type="button"
                  onClick={() => playList(likedVideos, 'Liked Videos')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-neutral-100 dark:bg-[#272727] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Play all</span>
                </button>
              )}
            </div>
            {likedVideos.length === 0 ? (
              <p className="text-sm text-neutral-500">Videos you like will appear here.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {likedVideos.slice(0, 4).map((v) => (
                  <VideoCard key={v.video_id} video={v} layout="grid" />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-neutral-500 font-mono-tabular">
              {formatCompactNumber(history.length)} watched videos
            </p>
            {history.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold text-red-500 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear all history</span>
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="py-12 text-center text-sm text-neutral-500">Your watch history is empty.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
              {history.map((v) => (
                <VideoCard key={v.video_id} video={v} layout="grid" />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'watch-later' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-neutral-500 font-mono-tabular">
              {watchLater.length} saved videos
            </p>
            {watchLater.length > 0 && (
              <button
                type="button"
                onClick={() => playList(watchLater, 'Watch Later')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Play all</span>
              </button>
            )}
          </div>
          {watchLater.length === 0 ? (
            <p className="py-12 text-center text-sm text-neutral-500">No videos saved to Watch Later.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
              {watchLater.map((v) => (
                <VideoCard key={v.video_id} video={v} layout="grid" />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'liked' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-neutral-500 font-mono-tabular">
              {likedVideos.length} liked videos
            </p>
            {likedVideos.length > 0 && (
              <button
                type="button"
                onClick={() => playList(likedVideos, 'Liked Videos')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Play all</span>
              </button>
            )}
          </div>
          {likedVideos.length === 0 ? (
            <p className="py-12 text-center text-sm text-neutral-500">No liked videos yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
              {likedVideos.map((v) => (
                <VideoCard key={v.video_id} video={v} layout="grid" />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'playlists' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newName.trim()) return;
              createPlaylist(newName);
              setNewName('');
            }}
            className="flex gap-2 max-w-md"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Create a custom playlist..."
              className="flex-1 px-4 py-2.5 rounded-full bg-neutral-100 dark:bg-[#212121] border border-neutral-200 dark:border-neutral-700 text-sm focus:outline-none focus:border-[#ff0033]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#ff0033] text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create</span>
            </button>
          </form>

          {customPlaylists.length === 0 ? (
            <p className="py-10 text-center text-sm text-neutral-500">
              Create your own playlists or save videos from any watch page.
            </p>
          ) : (
            <div className="space-y-8">
              {customPlaylists.map((pl) => (
                <div
                  key={pl.id}
                  className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <ListMusic className="w-5 h-5 text-[#ff0033]" />
                      <h3 className="font-display text-lg font-bold">{pl.name}</h3>
                      <span className="text-xs text-neutral-500 font-mono-tabular">
                        {pl.videos.length} videos
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {pl.videos.length > 0 && (
                        <button
                          type="button"
                          onClick={() => playList(pl.videos, pl.name)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Play all</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deletePlaylist(pl.id)}
                        aria-label={`Delete ${pl.name}`}
                        className="p-2 rounded-full text-neutral-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {pl.videos.length === 0 ? (
                    <p className="text-xs text-neutral-500">No videos added yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {pl.videos.map((v) => (
                        <VideoCard key={v.video_id} video={v} layout="grid" />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
