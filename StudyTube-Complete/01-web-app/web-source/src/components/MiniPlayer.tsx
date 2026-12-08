import { useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { decodeHtml, getThumbnailFallback } from '../utils/format';

export function MiniPlayer() {
  const { route, activeVideo, navigate, closeMiniPlayer, isPlaying, setIsPlaying } = useApp();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [localPlaying, setLocalPlaying] = useState(isPlaying);

  const visible = Boolean(activeVideo && route.page !== 'watch');

  useEffect(() => {
    if (!visible || !activeVideo || !videoRef.current) return;
    const el = videoRef.current;
    const savedPos = Number(
      localStorage.getItem(`devtube_pos_${activeVideo.video_id}`) ||
        sessionStorage.getItem(`devtube_pos_${activeVideo.video_id}`) ||
        0
    );
    const onLoaded = () => {
      if (savedPos > 1 && savedPos < (el.duration || Infinity) - 2) {
        el.currentTime = savedPos;
      }
      if (isPlaying) {
        el.play().catch(() => {});
      }
    };
    el.addEventListener('loadedmetadata', onLoaded, { once: true });
    return () => el.removeEventListener('loadedmetadata', onLoaded);
  }, [visible, activeVideo?.video_id]);

  if (!visible || !activeVideo) return null;

  const streamUrl = activeVideo.direct_stream?.url;
  const title = decodeHtml(activeVideo.title);
  const channelName = decodeHtml(activeVideo.channel);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setLocalPlaying(true);
      setIsPlaying(true);
    } else {
      el.pause();
      setLocalPlaying(false);
      setIsPlaying(false);
    }
  };

  return (
    <div className="fixed bottom-16 md:bottom-4 right-2 left-2 md:left-auto md:right-4 md:w-96 z-40 bg-white dark:bg-[#212121] border border-neutral-200 dark:border-neutral-700 rounded-2xl shadow-2xl overflow-hidden flex items-center gap-3 p-2">
      <div
        onClick={() => navigate({ page: 'watch', videoId: activeVideo.video_id })}
        className="relative w-28 sm:w-32 aspect-video rounded-xl overflow-hidden bg-black shrink-0 cursor-pointer"
      >
        {streamUrl ? (
          <video
            ref={videoRef}
            src={streamUrl}
            poster={activeVideo.thumbnail || getThumbnailFallback(activeVideo.video_id)}
            playsInline
            onPlay={() => setLocalPlaying(true)}
            onPause={() => setLocalPlaying(false)}
            onTimeUpdate={() => {
              if (videoRef.current && videoRef.current.currentTime > 1) {
                localStorage.setItem(
                  `devtube_pos_${activeVideo.video_id}`,
                  String(Math.floor(videoRef.current.currentTime))
                );
              }
            }}
            className="w-full h-full object-cover"
          />
        ) : (
          <img
            src={activeVideo.thumbnail || getThumbnailFallback(activeVideo.video_id)}
            alt={title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        )}
      </div>

      <div
        onClick={() => navigate({ page: 'watch', videoId: activeVideo.video_id })}
        className="flex-1 min-w-0 cursor-pointer"
      >
        <p className="text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white truncate">
          {title}
        </p>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
          {channelName}
        </p>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {streamUrl && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label={localPlaying ? 'Pause' : 'Play'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer"
          >
            {localPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate({ page: 'watch', videoId: activeVideo.video_id })}
          aria-label="Expand player"
          className="hidden sm:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={closeMiniPlayer}
          aria-label="Close miniplayer"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
