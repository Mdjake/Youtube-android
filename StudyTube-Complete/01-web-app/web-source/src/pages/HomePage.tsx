import { useEffect, useState } from 'react';
import { Flame, RefreshCw } from 'lucide-react';
import type { VideoSummary } from '../types/youtube';
import { getBatchVideos, searchVideos } from '../services/api';
import { VideoCard } from '../components/VideoCard';
import { useApp } from '../context/AppContext';

const HOME_CATEGORIES = [
  { id: 'All', query: 'class 10 12 full chapter lecture physics chemistry maths biology' },
  { id: 'JEE', query: 'JEE mains 2026 physics chemistry maths one shot lecture' },
  { id: 'NEET', query: 'NEET biology chemistry physics revision lecture' },
  { id: 'Maths', query: 'mathematics calculus algebra problem solving lecture' },
  { id: 'Physics', query: 'physics concept explanation numericals lecture' },
  { id: 'Chemistry', query: 'chemistry organic inorganic reaction mechanism lecture' },
  { id: 'Biology', query: 'biology diagram explanation class 12 lecture' },
  { id: 'Coding', query: 'programming tutorial data structures algorithms lecture' },
  { id: 'UPSC', query: 'UPSC polity geography history current affairs lecture' },
  { id: 'English', query: 'english grammar vocabulary speaking practice lesson' },
];

const TRENDING_QUERIES = [
  { label: 'Trending Study', query: 'exam preparation lecture 2026' },
  { label: 'JEE 2026', query: 'JEE 2026 strategy physics lecture' },
  { label: 'NEET 2026', query: 'NEET 2026 biology lecture' },
  { label: 'Boards', query: 'class 12 board exam full chapter revision' },
];

export function HomePage({ mode = 'home' }: { mode?: 'home' | 'trending' }) {
  const { route, navigate } = useApp();
  const activeCategory =
    mode === 'trending'
      ? TRENDING_QUERIES[0].label
      : route.page === 'home' && route.category
        ? route.category
        : 'All';

  const [trendingTab, setTrendingTab] = useState(TRENDING_QUERIES[0].label);
  const [videos, setVideos] = useState<VideoSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const selectedLabel = mode === 'trending' ? trendingTab : activeCategory;

  useEffect(() => {
    let cancelled = false;
    const list = mode === 'trending' ? TRENDING_QUERIES : HOME_CATEGORIES;
    const matched =
      list.find((c) => ('id' in c ? c.id : c.label) === selectedLabel) || list[0];

    setLoading(true);
    setError(null);

    searchVideos(matched.query, 16, false)
      .then((res) => {
        if (cancelled) return;
        const baseVideos = res.videos || [];
        setVideos(baseVideos);
        setLoading(false);

        // Background batch enrichment for real durations & view counts
        const ids = baseVideos.slice(0, 12).map((v) => v.video_id);
        if (ids.length > 0) {
          getBatchVideos(ids)
            .then((batch) => {
              if (cancelled || !batch.videos?.length) return;
              const byId = new Map(batch.videos.map((b) => [b.video_id, b]));
              setVideos((prev) =>
                prev.map((item) => {
                  const detail = byId.get(item.video_id);
                  if (!detail) return item;
                  return {
                    ...item,
                    duration: detail.duration || item.duration,
                    duration_seconds: detail.duration_seconds ?? item.duration_seconds,
                    views: detail.views ?? item.views,
                    likes: detail.likes ?? item.likes,
                    channel_title: detail.channel || item.channel_title,
                  };
                })
              );
            })
            .catch(() => {
              // Enrichment is optional; ignore errors gracefully
            });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load feed');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, selectedLabel, reloadNonce]);

  return (
    <div className="w-full pb-20 md:pb-10">
      {/* Category Filter Strip / Trending Header */}
      {mode === 'trending' ? (
        <div className="px-4 sm:px-6 pt-4 pb-2 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-full bg-[#ff0033]/10 text-[#ff0033] flex items-center justify-center shrink-0">
              <Flame className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-neutral-900 dark:text-white">
                Trending
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Fresh popular streams across music, tech, and gaming
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {TRENDING_QUERIES.map((tab) => {
              const active = trendingTab === tab.label;
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => setTrendingTab(tab.label)}
                  className={`px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white'
                      : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="sticky top-14 z-20 bg-white/95 dark:bg-[#0f0f0f]/95 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center gap-2.5 overflow-x-auto no-scrollbar border-b border-neutral-200/50 dark:border-neutral-800/50">
          {HOME_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  navigate({ page: 'home', category: cat.id === 'All' ? undefined : cat.id })
                }
                className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
                    : 'bg-neutral-100 dark:bg-[#272727] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-[#3a3a3a]'
                }`}
              >
                {cat.id}
              </button>
            );
          })}
        </div>
      )}

      {/* Feed Content */}
      <div className="px-4 sm:px-6 pt-5">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div key={idx} className="animate-pulse">
                <div className="aspect-video rounded-xl bg-neutral-200 dark:bg-[#212121]" />
                <div className="flex gap-3 pt-3">
                  <div className="w-9 h-9 rounded-full bg-neutral-200 dark:bg-[#212121] shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-neutral-200 dark:bg-[#212121] rounded w-11/12" />
                    <div className="h-3.5 bg-neutral-200 dark:bg-[#212121] rounded w-7/12" />
                    <div className="h-3 bg-neutral-200 dark:bg-[#212121] rounded w-5/12" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="max-w-md mx-auto my-16 text-center space-y-4">
            <p className="text-base font-semibold text-neutral-900 dark:text-white">
              Could not load videos
            </p>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">{error}</p>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-sm font-semibold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : videos.length === 0 ? (
          <div className="my-16 text-center text-sm text-neutral-500">
            No videos found for this category.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
            {videos.map((video) => (
              <VideoCard key={video.video_id} video={video} layout="grid" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
