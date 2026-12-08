import { useEffect, useState } from 'react';
import { ListVideo, Play, Shuffle } from 'lucide-react';
import type { PlaylistDetail } from '../types/youtube';
import { getBatchVideos, getPlaylistDetails } from '../services/api';
import { useApp } from '../context/AppContext';
import { VideoCard } from '../components/VideoCard';
import { decodeHtml, getThumbnailFallback } from '../utils/format';

export function PlaylistPage({ playlistId }: { playlistId: string }) {
  const { navigate, setQueueVideos, showToast } = useApp();
  const [playlist, setPlaylist] = useState<PlaylistDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    getPlaylistDetails(playlistId, false)
      .then((pl) => {
        if (cancelled) return;
        setPlaylist(pl);
        setLoading(false);

        const ids = (pl.videos || []).slice(0, 15).map((v) => v.video_id);
        if (ids.length > 0) {
          getBatchVideos(ids)
            .then((batch) => {
              if (cancelled || !batch.videos?.length) return;
              const byId = new Map(batch.videos.map((b) => [b.video_id, b]));
              setPlaylist((prev) =>
                prev
                  ? {
                      ...prev,
                      videos: prev.videos.map((item) => {
                        const d = byId.get(item.video_id);
                        return d
                          ? {
                              ...item,
                              duration: d.duration || item.duration,
                              views: d.views ?? item.views,
                            }
                          : item;
                      }),
                    }
                  : prev
              );
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load playlist');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [playlistId]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse">
        <div className="h-80 rounded-2xl bg-neutral-200 dark:bg-[#212121]" />
        <div className="lg:col-span-2 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-neutral-200 dark:bg-[#212121]" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !playlist) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-2">
        <ListVideo className="w-10 h-10 mx-auto text-neutral-400" />
        <p className="text-lg font-semibold">Playlist unavailable</p>
        <p className="text-sm text-neutral-500">{error}</p>
      </div>
    );
  }

  const coverThumb =
    playlist.videos[0]?.thumbnail ||
    (playlist.videos[0] ? getThumbnailFallback(playlist.videos[0].video_id) : '');

  const playAll = (shuffle = false) => {
    if (playlist.videos.length === 0) return;
    const list = shuffle
      ? [...playlist.videos].sort(() => Math.random() - 0.5)
      : [...playlist.videos];
    setQueueVideos(list.slice(1));
    showToast(shuffle ? 'Shuffling playlist' : 'Playing playlist');
    navigate({ page: 'watch', videoId: list[0].video_id, playlistId: playlist.playlist_id });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Sticky Left Cover Panel */}
      <div className="lg:col-span-4 lg:sticky lg:top-20 rounded-2xl overflow-hidden bg-neutral-900 text-white p-6 relative">
        {coverThumb && (
          <img
            src={coverThumb}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-30 blur-2xl scale-110"
          />
        )}
        <div className="relative z-10 space-y-4">
          {coverThumb && (
            <div className="aspect-video rounded-xl overflow-hidden shadow-xl bg-black">
              <img
                src={coverThumb}
                alt={decodeHtml(playlist.title)}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div>
            <h1 className="font-display text-2xl font-bold leading-snug">
              {decodeHtml(playlist.title)}
            </h1>
            {playlist.channel_title && (
              <button
                type="button"
                onClick={() =>
                  playlist.channel_id &&
                  navigate({
                    page: 'channel',
                    channelId: playlist.channel_id,
                    titleHint: playlist.channel_title,
                  })
                }
                className="text-sm font-medium text-white/90 hover:underline mt-2 cursor-pointer"
              >
                {decodeHtml(playlist.channel_title)}
              </button>
            )}
            <p className="text-xs text-white/75 mt-1 font-mono-tabular">
              {playlist.item_count} videos
            </p>
            {playlist.description && (
              <p className="text-xs text-white/75 mt-3 line-clamp-4 leading-relaxed">
                {playlist.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => playAll(false)}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-white text-neutral-950 text-sm font-semibold hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-neutral-950" />
              <span>Play all</span>
            </button>
            <button
              type="button"
              onClick={() => playAll(true)}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-white/15 hover:bg-white/25 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              <span>Shuffle</span>
            </button>
          </div>
        </div>
      </div>

      {/* Right Numbered Tracklist */}
      <div className="lg:col-span-8 space-y-2">
        {playlist.videos.map((video, idx) => (
          <VideoCard
            key={`${video.video_id}_${idx}`}
            video={video}
            layout="compact"
            index={idx}
            onSelect={() => {
              setQueueVideos(playlist.videos.slice(idx + 1));
              navigate({
                page: 'watch',
                videoId: video.video_id,
                playlistId: playlist.playlist_id,
              });
            }}
          />
        ))}
      </div>
    </div>
  );
}
