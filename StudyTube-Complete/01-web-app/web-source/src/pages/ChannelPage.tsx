import { useEffect, useState } from 'react';
import { Bell, BellOff, Calendar, Eye, PlaySquare } from 'lucide-react';
import type { ChannelDetail, VideoSummary } from '../types/youtube';
import { getBatchVideos, getChannelDetails, searchVideos } from '../services/api';
import { useApp } from '../context/AppContext';
import { VideoCard } from '../components/VideoCard';
import {
  decodeHtml,
  formatCompactNumber,
  formatExactNumber,
  getAvatarColor,
  getInitials,
} from '../utils/format';

export function ChannelPage({
  channelId,
  titleHint,
}: {
  channelId: string;
  titleHint?: string;
}) {
  const { isSubscribed, toggleSubscribe } = useApp();
  const [channel, setChannel] = useState<ChannelDetail | null>(null);
  const [videos, setVideos] = useState<VideoSummary[]>([]);
  const [tab, setTab] = useState<'videos' | 'about'>('videos');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    getChannelDetails(channelId)
      .then(async (ch) => {
        if (cancelled) return;
        setChannel(ch);

        const searchTerm = ch.title || titleHint || channelId;
        try {
          const searchRes = await searchVideos(searchTerm, 18, false);
          if (cancelled) return;
          const all = searchRes.videos || [];
          // Put exact channel matches first
          const exact = all.filter((v) => v.channel_id === channelId);
          const rest = all.filter((v) => v.channel_id !== channelId);
          const merged = exact.length >= 4 ? exact : [...exact, ...rest];
          setVideos(merged);

          const ids = merged.slice(0, 12).map((v) => v.video_id);
          if (ids.length > 0) {
            getBatchVideos(ids)
              .then((batch) => {
                if (cancelled || !batch.videos?.length) return;
                const byId = new Map(batch.videos.map((b) => [b.video_id, b]));
                setVideos((prev) =>
                  prev.map((item) => {
                    const d = byId.get(item.video_id);
                    return d
                      ? {
                          ...item,
                          duration: d.duration || item.duration,
                          views: d.views ?? item.views,
                        }
                      : item;
                  })
                );
              })
              .catch(() => {});
          }
        } catch {
          // ignore search failure if channel loaded
        }
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load channel');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [channelId, titleHint]);

  const subscribed = isSubscribed(channelId);
  const displayName = decodeHtml(channel?.title || titleHint || 'Channel');

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 animate-pulse space-y-6">
        <div className="h-32 sm:h-44 rounded-2xl bg-neutral-200 dark:bg-[#212121]" />
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-full bg-neutral-200 dark:bg-[#212121]" />
          <div className="space-y-2 flex-1">
            <div className="h-6 w-56 bg-neutral-200 dark:bg-[#212121] rounded" />
            <div className="h-4 w-72 bg-neutral-200 dark:bg-[#212121] rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !channel) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-3">
        <p className="text-lg font-semibold">Channel unavailable</p>
        <p className="text-sm text-neutral-500">{error || 'Channel could not be found.'}</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-24 md:pb-12">
      {/* Subtle Channel Banner */}
      <div
        className="mt-4 h-28 sm:h-40 rounded-2xl overflow-hidden relative"
        style={{
          background: `linear-gradient(135deg, ${getAvatarColor(displayName)}33, #18181b 75%)`,
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
      </div>

      {/* Channel Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-6 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-4 sm:gap-6">
          {channel.thumbnail ? (
            <img
              src={channel.thumbnail}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-20 h-20 sm:w-28 sm:h-28 rounded-full object-cover border-2 border-neutral-200 dark:border-neutral-800 shrink-0"
            />
          ) : (
            <div
              className="w-20 h-20 sm:w-28 sm:h-28 rounded-full flex items-center justify-center text-2xl font-bold text-white shrink-0"
              style={{ backgroundColor: getAvatarColor(displayName) }}
            >
              {getInitials(displayName)}
            </div>
          )}

          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white truncate">
              {displayName}
            </h1>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {channel.custom_url && <span className="font-medium">{channel.custom_url}</span>}
              {channel.custom_url && <span aria-hidden="true">·</span>}
              <span className="font-mono-tabular">
                {formatCompactNumber(channel.subscribers)} subscribers
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{formatCompactNumber(channel.videos)} videos</span>
            </p>
            {channel.description && (
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-2 line-clamp-2 max-w-2xl">
                {channel.description}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            toggleSubscribe({
              channel_id: channel.channel_id,
              title: displayName,
              thumbnail: channel.thumbnail,
              subscribers: channel.subscribers,
            })
          }
          className={`self-start sm:self-center inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            subscribed
              ? 'bg-neutral-200 dark:bg-[#272727] text-neutral-900 dark:text-white hover:bg-neutral-300 dark:hover:bg-[#3a3a3a]'
              : 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:opacity-90'
          }`}
        >
          {subscribed ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
          <span>{subscribed ? 'Subscribed' : 'Subscribe'}</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-neutral-200 dark:border-neutral-800 mb-6">
        <button
          type="button"
          onClick={() => setTab('videos')}
          className={`py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            tab === 'videos'
              ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          Videos
        </button>
        <button
          type="button"
          onClick={() => setTab('about')}
          className={`py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            tab === 'about'
              ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          About
        </button>
      </div>

      {tab === 'videos' ? (
        videos.length === 0 ? (
          <p className="py-12 text-center text-sm text-neutral-500">No videos found for this channel.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
            {videos.map((v) => (
              <VideoCard key={v.video_id} video={v} layout="grid" />
            ))}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-5xl">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
              Description
            </h2>
            <p className="text-sm text-neutral-700 dark:text-neutral-300 whitespace-pre-line leading-relaxed">
              {channel.description || 'No channel description provided.'}
            </p>
          </div>
          <div className="space-y-4 border-t lg:border-t-0 lg:border-l border-neutral-200 dark:border-neutral-800 pt-4 lg:pt-0 lg:pl-8">
            <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
              Stats
            </h2>
            <div className="space-y-3 text-sm text-neutral-700 dark:text-neutral-300">
              {channel.published_at && (
                <div className="flex items-center gap-3">
                  <Calendar className="w-4 h-4 text-neutral-500" />
                  <span>
                    Joined {new Date(channel.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-3">
                <Eye className="w-4 h-4 text-neutral-500" />
                <span className="font-mono-tabular">{formatExactNumber(channel.views)} views</span>
              </div>
              <div className="flex items-center gap-3">
                <PlaySquare className="w-4 h-4 text-neutral-500" />
                <span className="font-mono-tabular">{formatExactNumber(channel.videos)} videos</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
