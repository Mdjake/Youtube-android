import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, SearchX } from 'lucide-react';
import type { VideoSummary } from '../types/youtube';
import { getBatchVideos, searchVideos } from '../services/api';
import { VideoCard } from '../components/VideoCard';
import { formatCompactNumber } from '../utils/format';

export function SearchPage({ query }: { query: string }) {
  const [videos, setVideos] = useState<VideoSummary[]>([]);
  const [totalResults, setTotalResults] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'relevance' | 'newest'>('relevance');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [blockedCount, setBlockedCount] = useState(0);
  const [filterDown, setFilterDown] = useState(false);

  useEffect(() => {
    if (!query.trim()) {
      setVideos([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setBlockedCount(0);
    setFilterDown(false);

    searchVideos(query, 18, false)
      .then((res) => {
        if (cancelled) return;
        const base = res.videos || [];
        setVideos(base);
        setTotalResults(res.total_results || base.length);
        setBlockedCount(res.blocked || 0);
        setFilterDown(Boolean(res.degraded));
        setLoading(false);

        const ids = base.slice(0, 12).map((v) => v.video_id);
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
                    channel_title: detail.channel || item.channel_title,
                  };
                })
              );
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Search failed');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query, retryTick]);

  const displayedVideos = useMemo(() => {
    if (sortBy === 'relevance') return videos;
    return [...videos].sort((a, b) => {
      const ta = a.published_at ? new Date(a.published_at).getTime() : 0;
      const tb = b.published_at ? new Date(b.published_at).getTime() : 0;
      return tb - ta;
    });
  }, [videos, sortBy]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-neutral-900 dark:text-white">
            Results for “{query}”
          </h1>
          {!loading && !error && (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono-tabular">
              Showing {displayedVideos.length} of {formatCompactNumber(totalResults)} matches
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-[#212121]">
          <button
            type="button"
            onClick={() => setSortBy('relevance')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              sortBy === 'relevance'
                ? 'bg-white dark:bg-[#363636] text-neutral-900 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            Relevance
          </button>
          <button
            type="button"
            onClick={() => setSortBy('newest')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              sortBy === 'newest'
                ? 'bg-white dark:bg-[#363636] text-neutral-900 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            Upload date
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex flex-col sm:flex-row gap-4 animate-pulse">
              <div className="w-full sm:w-80 aspect-video rounded-xl bg-neutral-200 dark:bg-[#212121] shrink-0" />
              <div className="flex-1 space-y-2.5 py-1">
                <div className="h-5 bg-neutral-200 dark:bg-[#212121] rounded w-3/4" />
                <div className="h-3.5 bg-neutral-200 dark:bg-[#212121] rounded w-1/3" />
                <div className="h-3.5 bg-neutral-200 dark:bg-[#212121] rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="py-16 text-center space-y-4">
          <p className="text-sm text-neutral-600 dark:text-neutral-400">{error}</p>
          <button
            type="button"
            onClick={() => setRetryTick((n) => n + 1)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-sm font-semibold cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry</span>
          </button>
        </div>
      ) : displayedVideos.length === 0 ? (
        <div className="py-20 text-center space-y-3 px-4">
          <SearchX className="w-10 h-10 mx-auto text-neutral-400" />
          {blockedCount > 0 ? (
            <>
              <p className="text-base font-semibold text-neutral-900 dark:text-white">
                Sirf study content chalta hai
              </p>
              <p className="text-sm text-neutral-500 max-w-sm mx-auto leading-relaxed">
                Is search mein {blockedCount} video{blockedCount > 1 ? 's' : ''} mile, par koi
                bhi padhai ka nahi tha. StudyTube sirf padhai ke videos dikhata hai.
              </p>
            </>
          ) : filterDown ? (
            <>
              <p className="text-base font-semibold text-neutral-900 dark:text-white">
                Filter abhi jawab nahi de raha
              </p>
              <p className="text-sm text-neutral-500 max-w-sm mx-auto leading-relaxed">
                Study check abhi kaam nahi kar raha, isliye results nahi dikha rahe. Thodi
                der baad retry karo.
              </p>
            </>
          ) : (
            <>
              <p className="text-base font-semibold text-neutral-900 dark:text-white">
                Kuch nahi mila
              </p>
              <p className="text-sm text-neutral-500 max-w-sm mx-auto leading-relaxed">
                Dusre keywords try karo — jaise “class 10 biology” ya “JEE physics”.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {displayedVideos.map((video) => (
            <VideoCard key={video.video_id} video={video} layout="horizontal" />
          ))}
        </div>
      )}
    </div>
  );
}
