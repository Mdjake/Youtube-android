import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  AppRoute,
  CustomPlaylist,
  HistoryEntry,
  SubscribedChannel,
  VideoDetail,
  VideoSummary,
} from '../types/youtube';
import { getVideoDetails } from '../services/api';
import {
  pullAll,
  mergeById,
  mergeHistory,
  schedulePushKind,
  schedulePushHistory,
} from '../lib/sync';

interface ToastMessage {
  id: number;
  text: string;
}

interface AppContextValue {
  route: AppRoute;
  navigate: (next: AppRoute) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  mobileDrawerOpen: boolean;
  setMobileDrawerOpen: (open: boolean) => void;

  // Active playback / Miniplayer state
  activeVideo: VideoDetail | null;
  activeVideoLoading: boolean;
  activeVideoError: string | null;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  theaterMode: boolean;
  setTheaterMode: (theater: boolean) => void;
  autoplay: boolean;
  setAutoplay: (auto: boolean) => void;
  ambientMode: boolean;
  setAmbientMode: (ambient: boolean) => void;
  playbackRate: number;
  setPlaybackRate: (rate: number) => void;
  seekRequest: { seconds: number; nonce: number } | null;
  requestSeek: (seconds: number) => void;
  closeMiniPlayer: () => void;

  // Queue
  queue: VideoSummary[];
  addToQueue: (video: VideoSummary) => void;
  removeFromQueue: (videoId: string) => void;
  clearQueue: () => void;
  setQueueVideos: (videos: VideoSummary[]) => void;

  // User Library (persisted in localStorage)
  history: HistoryEntry[];
  clearHistory: () => void;
  removeFromHistory: (videoId: string) => void;
  watchLater: VideoSummary[];
  toggleWatchLater: (video: VideoSummary) => void;
  isInWatchLater: (videoId: string) => boolean;
  likedVideos: VideoSummary[];
  toggleLikeVideo: (video: VideoSummary) => void;
  isLikedVideo: (videoId: string) => boolean;
  dislikedIds: string[];
  toggleDislikeVideo: (videoId: string) => void;
  subscriptions: SubscribedChannel[];
  toggleSubscribe: (channel: {
    channel_id: string;
    title: string;
    thumbnail?: string;
    subscribers?: string | number;
  }) => void;
  isSubscribed: (channelId?: string) => boolean;
  customPlaylists: CustomPlaylist[];
  createPlaylist: (name: string, initialVideo?: VideoSummary) => CustomPlaylist;
  toggleVideoInPlaylist: (playlistId: string, video: VideoSummary) => void;
  deletePlaylist: (playlistId: string) => void;
  searchHistory: string[];
  addSearchHistory: (query: string) => void;
  removeSearchHistory: (query: string) => void;

  // Toast
  showToast: (text: string) => void;
  toasts: ToastMessage[];
}

const AppContext = createContext<AppContextValue | null>(null);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function parseHashRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash || hash === '/') return { page: 'home' };
  const [rawPath, rawQuery] = hash.split('?');
  const params = new URLSearchParams(rawQuery || '');
  const parts = rawPath.split('/').filter(Boolean);

  if (parts[0] === 'watch') {
    const id = params.get('v') || parts[1];
    if (id) {
      const t = Number(params.get('t'));
      return {
        page: 'watch',
        videoId: id,
        playlistId: params.get('list') || undefined,
        startAt: Number.isFinite(t) && t > 0 ? t : undefined,
      };
    }
  }
  if (parts[0] === 'search') {
    return { page: 'search', query: params.get('q') || '' };
  }
  if (parts[0] === 'channel' && parts[1]) {
    return { page: 'channel', channelId: parts[1] };
  }
  if (parts[0] === 'playlist' && (parts[1] || params.get('list'))) {
    return { page: 'playlist', playlistId: parts[1] || params.get('list') || '' };
  }
  if (parts[0] === 'trending') return { page: 'trending' };
  if (parts[0] === 'subscriptions') return { page: 'subscriptions' };
  if (parts[0] === 'library') {
    const tab = params.get('tab') as 'overview' | 'history' | 'watch-later' | 'liked' | 'playlists' | null;
    return { page: 'library', tab: tab || 'overview' };
  }
  return { page: 'home', category: params.get('cat') || undefined };
}

function routeToHash(r: AppRoute): string {
  switch (r.page) {
    case 'home':
      return r.category ? `#/?cat=${encodeURIComponent(r.category)}` : '#/';
    case 'trending':
      return '#/trending';
    case 'subscriptions':
      return '#/subscriptions';
    case 'library':
      return r.tab && r.tab !== 'overview' ? `#/library?tab=${r.tab}` : '#/library';
    case 'search':
      return `#/search?q=${encodeURIComponent(r.query)}`;
    case 'watch': {
      const q = new URLSearchParams({ v: r.videoId });
      if (r.playlistId) q.set('list', r.playlistId);
      if (r.startAt) q.set('t', String(r.startAt));
      return `#/watch?${q.toString()}`;
    }
    case 'channel':
      return `#/channel/${encodeURIComponent(r.channelId)}`;
    case 'playlist':
      return `#/playlist/${encodeURIComponent(r.playlistId)}`;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('devtube_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1280;
    }
    return true;
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Playback state
  const [activeVideo, setActiveVideo] = useState<VideoDetail | null>(null);
  const [activeVideoLoading, setActiveVideoLoading] = useState(false);
  const [activeVideoError, setActiveVideoError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);
  const [autoplay, setAutoplay] = useState<boolean>(() => readStorage('devtube_autoplay', true));
  const [ambientMode, setAmbientMode] = useState<boolean>(() => readStorage('devtube_ambient', true));
  const [playbackRate, setPlaybackRate] = useState(1);
  const [seekRequest, setSeekRequest] = useState<{ seconds: number; nonce: number } | null>(null);

  // Library state
  const [queue, setQueue] = useState<VideoSummary[]>(() => readStorage('devtube_queue', []));
  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    const raw = readStorage<HistoryEntry[]>('devtube_history', []);
    // purane duplicates saaf karo — ek video ka ek hi entry
    const seen = new Set<string>();
    const clean: HistoryEntry[] = [];
    for (const e of raw) {
      if (!e || !e.video_id || seen.has(e.video_id)) continue;
      seen.add(e.video_id);
      clean.push(e);
    }
    return clean;
  });
  const [watchLater, setWatchLater] = useState<VideoSummary[]>(() => readStorage('devtube_watch_later', []));
  const [likedVideos, setLikedVideos] = useState<VideoSummary[]>(() => readStorage('devtube_liked', []));
  const [dislikedIds, setDislikedIds] = useState<string[]>(() => readStorage('devtube_disliked', []));
  const [subscriptions, setSubscriptions] = useState<SubscribedChannel[]>(() =>
    readStorage('devtube_subscriptions', [])
  );
  const [customPlaylists, setCustomPlaylists] = useState<CustomPlaylist[]>(() =>
    readStorage('devtube_playlists', [])
  );
  const [searchHistory, setSearchHistory] = useState<string[]>(() =>
    readStorage('devtube_search_history', [])
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [syncReady, setSyncReady] = useState(false);

  const showToast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  // Cloud sync: login ke baad ek baar pull + merge, phir har change push hota hai
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const cloud = await pullAll();
        if (!alive) return;
        if (cloud) {
          setHistory((prev) => mergeHistory(prev, cloud.history));
          setWatchLater((prev) => mergeById(prev, cloud.watch_later, 'video_id'));
          setLikedVideos((prev) => mergeById(prev, cloud.liked, 'video_id'));
          setDislikedIds((prev) => Array.from(new Set([...prev, ...cloud.disliked])));
          setSubscriptions((prev) => mergeById(prev, cloud.subscriptions, 'channel_id'));
          setCustomPlaylists((prev) => mergeById(prev, cloud.playlists, 'id'));
          setSearchHistory((prev) =>
            Array.from(new Set([...prev, ...cloud.search_history])).slice(0, 20)
          );
        }
      } catch {
        // offline ya network fail — local data hi chalega
      } finally {
        if (alive) setSyncReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Theme sync
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('devtube_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Hash navigation sync
  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
      setMobileDrawerOpen(false);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    const targetHash = routeToHash(next);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      setRoute(next);
    }
    setMobileDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  // Persist user data — local (offline ke liye) + cloud (device badalne pe bhi rahe)
  useEffect(() => writeStorage('devtube_autoplay', autoplay), [autoplay]);
  useEffect(() => writeStorage('devtube_ambient', ambientMode), [ambientMode]);
  useEffect(() => writeStorage('devtube_queue', queue), [queue]);

  useEffect(() => {
    writeStorage('devtube_history', history);
    if (syncReady) schedulePushHistory(history);
  }, [history, syncReady]);

  useEffect(() => {
    writeStorage('devtube_watch_later', watchLater);
    if (syncReady)
      schedulePushKind(
        'watch_later',
        watchLater.map((v) => ({ id: v.video_id, payload: v }))
      );
  }, [watchLater, syncReady]);

  useEffect(() => {
    writeStorage('devtube_liked', likedVideos);
    if (syncReady)
      schedulePushKind(
        'liked',
        likedVideos.map((v) => ({ id: v.video_id, payload: v }))
      );
  }, [likedVideos, syncReady]);

  useEffect(() => {
    writeStorage('devtube_disliked', dislikedIds);
    if (syncReady)
      schedulePushKind(
        'disliked',
        dislikedIds.map((id) => ({ id, payload: {} }))
      );
  }, [dislikedIds, syncReady]);

  useEffect(() => {
    writeStorage('devtube_subscriptions', subscriptions);
    if (syncReady)
      schedulePushKind(
        'subscriptions',
        subscriptions.map((c) => ({ id: c.channel_id, payload: c }))
      );
  }, [subscriptions, syncReady]);

  useEffect(() => {
    writeStorage('devtube_playlists', customPlaylists);
    if (syncReady)
      schedulePushKind(
        'playlist',
        customPlaylists.map((p) => ({ id: p.id, payload: p }))
      );
  }, [customPlaylists, syncReady]);

  useEffect(() => {
    writeStorage('devtube_search_history', searchHistory);
    if (syncReady)
      schedulePushKind(
        'search_history',
        searchHistory.map((q) => ({ id: q, payload: {} }))
      );
  }, [searchHistory, syncReady]);

  // Load active video whenever watch route changes
  useEffect(() => {
    if (route.page !== 'watch') return;
    const targetId = route.videoId;
    if (activeVideo?.video_id === targetId && !activeVideoError) {
      if (route.startAt) {
        setSeekRequest({ seconds: route.startAt, nonce: Date.now() });
      }
      return;
    }

    let cancelled = false;
    setActiveVideoLoading(true);
    setActiveVideoError(null);

    getVideoDetails(targetId)
      .then((detail) => {
        if (cancelled) return;
        setActiveVideo(detail);
        setActiveVideoLoading(false);
        setIsPlaying(true);
        if (route.startAt) {
          setSeekRequest({ seconds: route.startAt, nonce: Date.now() });
        }
        // Record in history
        setHistory((prev) => {
          const entry: HistoryEntry = {
            video_id: detail.video_id,
            title: detail.title,
            channel_id: detail.channel_id,
            channel_title: detail.channel,
            channel: detail.channel,
            thumbnail: detail.thumbnail,
            duration: detail.duration,
            duration_seconds: detail.duration_seconds,
            views: detail.views,
            published_at: detail.published_at,
            watchedAt: Date.now(),
          };
          return [entry, ...prev.filter((h) => h.video_id !== detail.video_id)].slice(0, 80);
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setActiveVideoError(err instanceof Error ? err.message : 'Unable to load video');
        setActiveVideoLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [route]);

  const requestSeek = useCallback((seconds: number) => {
    setSeekRequest({ seconds, nonce: Date.now() });
  }, []);

  const closeMiniPlayer = useCallback(() => {
    setIsPlaying(false);
    setActiveVideo(null);
    setActiveVideoError(null);
  }, []);

  // Queue handlers
  const addToQueue = useCallback(
    (video: VideoSummary) => {
      setQueue((prev) => {
        if (prev.some((v) => v.video_id === video.video_id)) {
          return prev;
        }
        return [...prev, video];
      });
      showToast('Added to queue');
    },
    [showToast]
  );

  const removeFromQueue = useCallback((videoId: string) => {
    setQueue((prev) => prev.filter((v) => v.video_id !== videoId));
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
    showToast('Queue cleared');
  }, [showToast]);

  const setQueueVideos = useCallback((videos: VideoSummary[]) => {
    setQueue(videos);
  }, []);

  // Library handlers
  const clearHistory = useCallback(() => {
    setHistory([]);
    showToast('Watch history cleared');
  }, [showToast]);

  const removeFromHistory = useCallback((videoId: string) => {
    setHistory((prev) => prev.filter((v) => v.video_id !== videoId));
  }, []);

  const toggleWatchLater = useCallback(
    (video: VideoSummary) => {
      setWatchLater((prev) => {
        const exists = prev.some((v) => v.video_id === video.video_id);
        showToast(exists ? 'Removed from Watch Later' : 'Saved to Watch Later');
        if (exists) return prev.filter((v) => v.video_id !== video.video_id);
        return [video, ...prev];
      });
    },
    [showToast]
  );

  const isInWatchLater = useCallback(
    (videoId: string) => watchLater.some((v) => v.video_id === videoId),
    [watchLater]
  );

  const toggleLikeVideo = useCallback(
    (video: VideoSummary) => {
      setLikedVideos((prev) => {
        const exists = prev.some((v) => v.video_id === video.video_id);
        showToast(exists ? 'Removed from Liked videos' : 'Added to Liked videos');
        if (exists) return prev.filter((v) => v.video_id !== video.video_id);
        return [video, ...prev];
      });
      setDislikedIds((prev) => prev.filter((id) => id !== video.video_id));
    },
    [showToast]
  );

  const isLikedVideo = useCallback(
    (videoId: string) => likedVideos.some((v) => v.video_id === videoId),
    [likedVideos]
  );

  const toggleDislikeVideo = useCallback((videoId: string) => {
    setDislikedIds((prev) =>
      prev.includes(videoId) ? prev.filter((id) => id !== videoId) : [...prev, videoId]
    );
    setLikedVideos((prev) => prev.filter((v) => v.video_id !== videoId));
  }, []);

  const toggleSubscribe = useCallback(
    (channel: {
      channel_id: string;
      title: string;
      thumbnail?: string;
      subscribers?: string | number;
    }) => {
      if (!channel.channel_id) return;
      setSubscriptions((prev) => {
        const exists = prev.some((c) => c.channel_id === channel.channel_id);
        showToast(exists ? `Unsubscribed from ${channel.title}` : `Subscribed to ${channel.title}`);
        if (exists) return prev.filter((c) => c.channel_id !== channel.channel_id);
        return [{ ...channel, subscribedAt: Date.now() }, ...prev];
      });
    },
    [showToast]
  );

  const isSubscribed = useCallback(
    (channelId?: string) => (channelId ? subscriptions.some((c) => c.channel_id === channelId) : false),
    [subscriptions]
  );

  const createPlaylist = useCallback(
    (name: string, initialVideo?: VideoSummary) => {
      const playlist: CustomPlaylist = {
        id: `pl_${Date.now()}`,
        name: name.trim() || 'Untitled Playlist',
        videos: initialVideo ? [initialVideo] : [],
        createdAt: Date.now(),
      };
      setCustomPlaylists((prev) => [playlist, ...prev]);
      showToast(`Created playlist "${playlist.name}"`);
      return playlist;
    },
    [showToast]
  );

  const toggleVideoInPlaylist = useCallback(
    (playlistId: string, video: VideoSummary) => {
      setCustomPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const exists = pl.videos.some((v) => v.video_id === video.video_id);
          showToast(exists ? `Removed from ${pl.name}` : `Saved to ${pl.name}`);
          return {
            ...pl,
            videos: exists
              ? pl.videos.filter((v) => v.video_id !== video.video_id)
              : [...pl.videos, video],
          };
        })
      );
    },
    [showToast]
  );

  const deletePlaylist = useCallback(
    (playlistId: string) => {
      setCustomPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      showToast('Playlist deleted');
    },
    [showToast]
  );

  const addSearchHistory = useCallback((query: string) => {
    const cleaned = query.trim();
    if (!cleaned) return;
    setSearchHistory((prev) => [cleaned, ...prev.filter((q) => q.toLowerCase() !== cleaned.toLowerCase())].slice(0, 12));
  }, []);

  const removeSearchHistory = useCallback((query: string) => {
    setSearchHistory((prev) => prev.filter((q) => q !== query));
  }, []);

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        theme,
        toggleTheme,
        sidebarOpen,
        setSidebarOpen,
        mobileDrawerOpen,
        setMobileDrawerOpen,
        activeVideo,
        activeVideoLoading,
        activeVideoError,
        isPlaying,
        setIsPlaying,
        theaterMode,
        setTheaterMode,
        autoplay,
        setAutoplay,
        ambientMode,
        setAmbientMode,
        playbackRate,
        setPlaybackRate,
        seekRequest,
        requestSeek,
        closeMiniPlayer,
        queue,
        addToQueue,
        removeFromQueue,
        clearQueue,
        setQueueVideos,
        history,
        clearHistory,
        removeFromHistory,
        watchLater,
        toggleWatchLater,
        isInWatchLater,
        likedVideos,
        toggleLikeVideo,
        isLikedVideo,
        dislikedIds,
        toggleDislikeVideo,
        subscriptions,
        toggleSubscribe,
        isSubscribed,
        customPlaylists,
        createPlaylist,
        toggleVideoInPlaylist,
        deletePlaylist,
        searchHistory,
        addSearchHistory,
        removeSearchHistory,
        showToast,
        toasts,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
