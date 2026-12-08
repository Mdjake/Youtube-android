import React, { useCallback, useEffect, useRef, useState } from 'react';
import { markUserMuted } from '../lib/audio';
import {
  AlertCircle,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RectangleHorizontal,
  RotateCcw,
  RotateCw,
  Settings,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { VideoDetail } from '../types/youtube';
import { useApp } from '../context/AppContext';
import { formatSecondsToClock, getThumbnailFallback } from '../utils/format';

interface VideoPlayerProps {
  video: VideoDetail;
  onEnded?: () => void;
  onNext?: () => void;
  hasNext?: boolean;
  initialTime?: number;
}

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export function VideoPlayer({
  video,
  onEnded,
  onNext,
  hasNext,
  initialTime = 0,
}: VideoPlayerProps) {
  const {
    theaterMode,
    setTheaterMode,
    ambientMode,
    setAmbientMode,
    playbackRate,
    setPlaybackRate,
    seekRequest,
    setIsPlaying: setGlobalPlaying,
  } = useApp();

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' } | null>(null);
  const lastPosSaveRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const [playerMode, setPlayerMode] = useState<'direct' | 'proxy' | 'embed'>(() =>
    video.stream_available && video.direct_stream?.url ? 'direct' : 'embed'
  );
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(video.duration_seconds || 0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hoverTime, setHoverTime] = useState<{ x: number; time: number } | null>(null);
  const [buffering, setBuffering] = useState(false);
  const [seekFeedback, setSeekFeedback] = useState<{ side: 'left' | 'right'; nonce: number } | null>(
    null
  );
  const [streamError, setStreamError] = useState<string | null>(null);

  // Reset player source when video changes
  useEffect(() => {
    setStreamError(null);
    setCurrentTime(0);
    setBuffered(0);
    setDuration(video.duration_seconds || 0);
    setPlayerMode(video.stream_available && video.direct_stream?.url ? 'direct' : 'embed');
  }, [video.video_id, video.stream_available, video.direct_stream?.url, video.duration_seconds]);

  // Apply saved playback rate
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, playerMode]);

  // Apply external seek requests (e.g., timestamp click in description/comments)
  useEffect(() => {
    if (!seekRequest || !videoRef.current || playerMode === 'embed') return;
    videoRef.current.currentTime = seekRequest.seconds;
    setCurrentTime(seekRequest.seconds);
    videoRef.current.play().catch(() => {});
  }, [seekRequest, playerMode]);

  // Resume initialTime if provided
  const handleLoadedMetadata = () => {
    const el = videoRef.current;
    if (!el) return;
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
    }
    el.playbackRate = playbackRate;
    const savedProgress = Number(
      localStorage.getItem(`devtube_pos_${video.video_id}`) ||
        sessionStorage.getItem(`devtube_pos_${video.video_id}`) ||
        0
    );
    const startSec = initialTime > 0 ? initialTime : savedProgress > 3 ? savedProgress : 0;
    if (startSec > 0 && startSec < (el.duration || Infinity) - 2) {
      el.currentTime = startSec;
    }
    el.play().catch(() => {});
  };

  const scheduleHideControls = useCallback(() => {
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    setControlsVisible(true);
    hideTimerRef.current = window.setTimeout(() => {
      if (playing && !settingsOpen) {
        setControlsVisible(false);
      }
    }, 2800);
  }, [playing, settingsOpen]);

  useEffect(() => {
    scheduleHideControls();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [playing, scheduleHideControls]);

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
    scheduleHideControls();
  }, [scheduleHideControls]);

  const seekBy = useCallback(
    (delta: number) => {
      const el = videoRef.current;
      if (!el) return;
      const next = Math.max(0, Math.min(el.duration || duration || 0, el.currentTime + delta));
      el.currentTime = next;
      setCurrentTime(next);
      setSeekFeedback({ side: delta < 0 ? 'left' : 'right', nonce: Date.now() });
      scheduleHideControls();
    },
    [duration, scheduleHideControls]
  );

  const toggleMute = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    markUserMuted(el, el.muted);
    setMuted(el.muted);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current;
    if (!container) return;
    try {
      if (!document.fullscreenElement) {
        await container.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if unsupported
    }
  }, []);

  const togglePiP = useCallback(async () => {
    const el = videoRef.current;
    if (!el) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await el.requestPictureInPicture();
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (playerMode === 'embed') return;

      switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlay();
          break;
        case 'j':
          e.preventDefault();
          seekBy(-10);
          break;
        case 'l':
          e.preventDefault();
          seekBy(10);
          break;
        case 'arrowleft':
          e.preventDefault();
          seekBy(-5);
          break;
        case 'arrowright':
          e.preventDefault();
          seekBy(5);
          break;
        case 'm':
          e.preventDefault();
          toggleMute();
          break;
        case 'f':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 't':
          e.preventDefault();
          setTheaterMode(!theaterMode);
          break;
        case 'arrowup':
          if (videoRef.current) {
            e.preventDefault();
            const v = Math.min(1, videoRef.current.volume + 0.1);
            videoRef.current.volume = v;
            setVolume(v);
          }
          break;
        case 'arrowdown':
          if (videoRef.current) {
            e.preventDefault();
            const v = Math.max(0, videoRef.current.volume - 0.1);
            videoRef.current.volume = v;
            setVolume(v);
          }
          break;
        default:
          if (/^[0-9]$/.test(e.key) && videoRef.current && duration > 0) {
            e.preventDefault();
            const pct = Number(e.key) / 10;
            videoRef.current.currentTime = duration * pct;
          }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    duration,
    playerMode,
    seekBy,
    setTheaterMode,
    theaterMode,
    toggleFullscreen,
    toggleMute,
    togglePlay,
  ]);

  const handleVideoSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input, [data-controls]')) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const side: 'left' | 'right' = clickX < rect.width / 2 ? 'left' : 'right';
    const now = Date.now();

    // Double tap -> seek (10s). Single tap ka intezaar cancel kar do.
    if (
      lastTapRef.current &&
      now - lastTapRef.current.time < 300 &&
      lastTapRef.current.side === side
    ) {
      lastTapRef.current = null;
      if (tapTimerRef.current) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      seekBy(side === 'left' ? -10 : 10);
      return;
    }

    lastTapRef.current = { time: now, side };

    // Single tap -> sirf controls dikhao/chhupao. Play/pause nahi hota.
    // Pause karne ke liye controls ke andar play button hai.
    if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    tapTimerRef.current = window.setTimeout(() => {
      tapTimerRef.current = null;
      if (controlsVisible) {
        if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
        setControlsVisible(false);
      } else {
        setControlsVisible(true);
        scheduleHideControls();
      }
    }, 240);
  };

  const handleScrub = (clientX: number) => {
    const bar = progressBarRef.current;
    const el = videoRef.current;
    if (!bar || !el || !duration) return;
    const rect = bar.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    el.currentTime = pct * duration;
    setCurrentTime(el.currentTime);
  };

  const handleStreamError = () => {
    if (playerMode === 'direct') {
      // Automatically fall back to range-aware server proxy
      setPlayerMode('proxy');
    } else if (playerMode === 'proxy') {
      setStreamError('Direct stream could not load in this browser. Switched to Embed player.');
      setPlayerMode('embed');
    }
  };

  const activeSrc =
    playerMode === 'direct'
      ? video.direct_stream?.url
      : playerMode === 'proxy'
        ? `/api/stream?id=${encodeURIComponent(video.video_id)}`
        : undefined;

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (buffered / duration) * 100) : 0;

  return (
    <div className="relative w-full">
      {/* Ambient Cinema Glow behind player */}
      {ambientMode && (
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute -inset-6 -z-10 opacity-45 dark:opacity-35 blur-3xl scale-105 transition-opacity duration-500"
          style={{
            backgroundImage: `url(${video.thumbnail || getThumbnailFallback(video.video_id)})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      )}

      <div
        ref={containerRef}
        onMouseMove={scheduleHideControls}
        onMouseLeave={() => playing && !settingsOpen && setControlsVisible(false)}
        onClick={playerMode !== 'embed' ? handleVideoSurfaceClick : undefined}
        className={`relative w-full bg-black overflow-hidden select-none ${
          isFullscreen
            ? 'h-screen w-screen rounded-none'
            : theaterMode
              ? 'aspect-video max-h-[78vh] mx-auto rounded-none sm:rounded-xl'
              : 'aspect-video rounded-none sm:rounded-2xl shadow-lg'
        }`}
      >
        {playerMode === 'embed' ? (
          <div className="relative w-full h-full">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.video_id)}?autoplay=1&rel=0`}
              title={video.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              className="w-full h-full border-0"
            />
            {video.stream_available && video.direct_stream?.url && (
              <button
                type="button"
                onClick={() => {
                  setStreamError(null);
                  setPlayerMode('direct');
                }}
                className="absolute top-3 right-3 z-20 px-3 py-1.5 rounded-full bg-black/75 hover:bg-black text-white text-xs font-medium backdrop-blur-sm cursor-pointer"
              >
                Use Direct Player
              </button>
            )}
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              src={activeSrc}
              poster={video.thumbnail || getThumbnailFallback(video.video_id)}
              playsInline
              preload="metadata"
              onLoadedMetadata={handleLoadedMetadata}
              onPlay={() => {
                setPlaying(true);
                setGlobalPlaying(true);
                setBuffering(false);
              }}
              onPause={() => {
                setPlaying(false);
                setGlobalPlaying(false);
              }}
              onWaiting={() => setBuffering(true)}
              onCanPlay={() => setBuffering(false)}
              onEnded={() => {
                setPlaying(false);
                setGlobalPlaying(false);
                sessionStorage.removeItem(`devtube_pos_${video.video_id}`);
                localStorage.removeItem(`devtube_pos_${video.video_id}`);
                onEnded?.();
              }}
              onTimeUpdate={() => {
                const el = videoRef.current;
                if (!el) return;
                setCurrentTime(el.currentTime);
                if (el.currentTime > 1) {
                  // localStorage — app band hone pe bhi position bachi rahe
                  // har 5 second mein ek baar likhte hain, taaki phone slow na ho
                  const now = Date.now();
                  if (now - lastPosSaveRef.current > 5000) {
                    lastPosSaveRef.current = now;
                    localStorage.setItem(
                      `devtube_pos_${video.video_id}`,
                      String(Math.floor(el.currentTime))
                    );
                  }
                }
                if (el.buffered.length > 0) {
                  setBuffered(el.buffered.end(el.buffered.length - 1));
                }
              }}
              onError={handleStreamError}
              className="w-full h-full object-contain bg-black"
            />

            {/* Buffering spinner */}
            {buffering && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
                <div className="w-12 h-12 rounded-full border-4 border-white/25 border-t-[#ff0033] animate-spin" />
              </div>
            )}

            {/* Center Play Button when paused */}
            {!playing && !buffering && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-black/65 backdrop-blur-sm flex items-center justify-center text-white shadow-xl">
                  <Play className="w-7 h-7 fill-white ml-1" />
                </div>
              </div>
            )}

            {/* Double-tap seek feedback */}
            {seekFeedback && (
              <div
                key={seekFeedback.nonce}
                className={`pointer-events-none absolute top-1/2 -translate-y-1/2 flex flex-col items-center gap-1 text-white bg-black/55 backdrop-blur-sm px-5 py-4 rounded-full animate-seek-ripple ${
                  seekFeedback.side === 'left' ? 'left-8 sm:left-16' : 'right-8 sm:right-16'
                }`}
              >
                {seekFeedback.side === 'left' ? (
                  <RotateCcw className="w-6 h-6" />
                ) : (
                  <RotateCw className="w-6 h-6" />
                )}
                <span className="text-xs font-mono-tabular font-semibold">
                  {seekFeedback.side === 'left' ? '-10s' : '+10s'}
                </span>
              </div>
            )}

            {/* Stream notice if fallback happened */}
            {streamError && (
              <div className="absolute top-3 left-3 right-3 z-20 flex items-center gap-2 bg-black/75 text-white text-xs px-3 py-2 rounded-lg">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{streamError}</span>
              </div>
            )}

            {/* Custom Controls Overlay */}
            <div
              data-controls="true"
              className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-10 pb-2 px-2 sm:px-4 transition-opacity duration-200 ${
                controlsVisible || !playing ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              {/* Scrubber */}
              <div
                ref={progressBarRef}
                onClick={(e) => {
                  e.stopPropagation();
                  handleScrub(e.clientX);
                }}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  setHoverTime({ x: e.clientX - rect.left, time: pct * duration });
                }}
                onMouseLeave={() => setHoverTime(null)}
                onTouchStart={(e) => {
                  if (e.touches[0]) handleScrub(e.touches[0].clientX);
                }}
                onTouchMove={(e) => {
                  if (e.touches[0]) handleScrub(e.touches[0].clientX);
                }}
                className="group relative h-5 flex items-center cursor-pointer"
              >
                {hoverTime && duration > 0 && (
                  <div
                    className="hidden sm:block absolute bottom-6 -translate-x-1/2 px-2 py-1 rounded bg-black/90 text-white text-[11px] font-mono-tabular pointer-events-none"
                    style={{ left: hoverTime.x }}
                  >
                    {formatSecondsToClock(hoverTime.time)}
                  </div>
                )}
                <div className="w-full h-1 group-hover:h-1.5 bg-white/25 rounded-full overflow-hidden transition-all relative">
                  <div
                    className="absolute inset-y-0 left-0 bg-white/40"
                    style={{ width: `${bufferedPct}%` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 bg-[#ff0033]"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div
                  className="w-3.5 h-3.5 rounded-full bg-[#ff0033] shadow-md absolute -translate-x-1/2 scale-0 group-hover:scale-100 transition-transform"
                  style={{ left: `${progressPct}%` }}
                />
              </div>

              {/* Bottom Controls Row */}
              <div className="flex items-center justify-between gap-2 text-white">
                <div className="flex items-center gap-1 sm:gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={playing ? 'Pause' : 'Play'}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    {playing ? (
                      <Pause className="w-5 h-5 fill-white" />
                    ) : (
                      <Play className="w-5 h-5 fill-white" />
                    )}
                  </button>

                  {hasNext && onNext && (
                    <button
                      type="button"
                      onClick={onNext}
                      aria-label="Next video"
                      title="Next video"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                    >
                      <SkipForward className="w-5 h-5 fill-white" />
                    </button>
                  )}

                  <div className="hidden sm:flex items-center gap-1 group/vol">
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={muted ? 'Unmute' : 'Mute'}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                    >
                      {muted || volume === 0 ? (
                        <VolumeX className="w-5 h-5" />
                      ) : (
                        <Volume2 className="w-5 h-5" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={muted ? 0 : volume}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setVolume(val);
                        if (videoRef.current) {
                          videoRef.current.volume = val;
                          videoRef.current.muted = val === 0;
                          markUserMuted(videoRef.current, val === 0);
                        }
                        setMuted(val === 0);
                      }}
                      aria-label="Volume"
                      className="w-16 accent-white cursor-pointer"
                    />
                  </div>

                  <span className="text-xs font-mono-tabular text-white/95 pl-1 whitespace-nowrap">
                    {formatSecondsToClock(currentTime)} / {formatSecondsToClock(duration)}
                  </span>
                </div>

                {/* Right Controls */}
                <div className="flex items-center gap-0.5 sm:gap-1 relative">
                  {video.direct_stream?.quality && (
                    <span className="hidden md:inline-block text-[11px] font-mono-tabular text-white/80 px-2">
                      {video.direct_stream.quality}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setSettingsOpen((prev) => !prev)}
                    aria-label="Player settings"
                    title="Settings"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    <Settings className={`w-4.5 h-4.5 transition-transform ${settingsOpen ? 'rotate-45' : ''}`} />
                  </button>

                  {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
                    <button
                      type="button"
                      onClick={togglePiP}
                      aria-label="Picture in Picture"
                      title="Picture in Picture"
                      className="hidden sm:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                    >
                      <PictureInPicture2 className="w-4.5 h-4.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setTheaterMode(!theaterMode)}
                    aria-label="Theater mode"
                    title="Theater mode (t)"
                    className="hidden lg:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    <RectangleHorizontal className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                    title="Fullscreen (f)"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                  </button>

                  {/* Settings Popover */}
                  {settingsOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-12 right-0 w-60 bg-[#1a1a1a]/95 backdrop-blur-md border border-white/15 rounded-xl p-2 shadow-2xl text-xs z-30"
                    >
                      <div className="px-2 py-1.5 flex items-center justify-between border-b border-white/10">
                        <span className="flex items-center gap-2 text-white/90">
                          <Sparkles className="w-3.5 h-3.5" />
                          Ambient mode
                        </span>
                        <button
                          type="button"
                          onClick={() => setAmbientMode(!ambientMode)}
                          className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                            ambientMode ? 'bg-[#ff0033] text-white' : 'bg-white/15 text-white/70'
                          }`}
                        >
                          {ambientMode ? 'On' : 'Off'}
                        </button>
                      </div>

                      <div className="px-2 py-2 border-b border-white/10">
                        <p className="text-white/60 mb-1.5">Playback speed</p>
                        <div className="grid grid-cols-4 gap-1">
                          {SPEED_OPTIONS.map((rate) => (
                            <button
                              key={rate}
                              type="button"
                              onClick={() => {
                                setPlaybackRate(rate);
                                setSettingsOpen(false);
                              }}
                              className={`py-1 rounded font-mono-tabular cursor-pointer ${
                                playbackRate === rate
                                  ? 'bg-white text-black font-semibold'
                                  : 'bg-white/10 text-white hover:bg-white/20'
                              }`}
                            >
                              {rate}x
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="px-2 pt-2 pb-1">
                        <p className="text-white/60 mb-1.5">Player source</p>
                        <div className="grid grid-cols-3 gap-1">
                          <button
                            type="button"
                            disabled={!video.direct_stream?.url}
                            onClick={() => {
                              setPlayerMode('direct');
                              setSettingsOpen(false);
                            }}
                            className={`py-1 rounded cursor-pointer disabled:opacity-40 ${
                              playerMode === 'direct' ? 'bg-[#ff0033] text-white' : 'bg-white/10 text-white'
                            }`}
                          >
                            Direct
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPlayerMode('proxy');
                              setSettingsOpen(false);
                            }}
                            className={`py-1 rounded cursor-pointer ${
                              playerMode === 'proxy' ? 'bg-[#ff0033] text-white' : 'bg-white/10 text-white'
                            }`}
                          >
                            Proxy
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPlayerMode('embed');
                              setSettingsOpen(false);
                            }}
                            className="py-1 rounded cursor-pointer bg-white/10 text-white hover:bg-white/20"
                          >
                            Embed
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
