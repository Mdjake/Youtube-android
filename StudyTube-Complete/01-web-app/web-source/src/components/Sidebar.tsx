import React, { useState } from 'react';
import {
  Clock,
  Flame,
  FolderHeart,
  History,
  Home,
  Link2,
  ListMusic,
  PlaySquare,
  ThumbsUp,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getAvatarColor, getInitials, parseYouTubeInput } from '../utils/format';

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  compact?: boolean;
  onClick: () => void;
}

function NavItem({ icon, label, active, compact, onClick }: NavItemProps) {
  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full flex flex-col items-center justify-center gap-1 py-3 px-1 rounded-xl transition-colors cursor-pointer ${
          active
            ? 'bg-neutral-100 dark:bg-[#272727] text-neutral-950 dark:text-white font-semibold'
            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#272727]'
        }`}
      >
        <span className={active ? 'text-[#ff0033]' : ''}>{icon}</span>
        <span className="text-[10px] leading-tight truncate max-w-[64px]">{label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-4 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap ${
        active
          ? 'bg-neutral-100 dark:bg-[#272727] text-neutral-950 dark:text-white font-semibold'
          : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#272727]'
      }`}
    >
      <span className={`shrink-0 ${active ? 'text-[#ff0033]' : ''}`}>{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

export function Sidebar() {
  const {
    route,
    navigate,
    sidebarOpen,
    mobileDrawerOpen,
    setMobileDrawerOpen,
    subscriptions,
    customPlaylists,
    showToast,
  } = useApp();

  const [urlInput, setUrlInput] = useState('');
  const [urlModalOpen, setUrlModalOpen] = useState(false);

  const isWatchPage = route.page === 'watch';

  const handleOpenUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseYouTubeInput(urlInput);
    if (!parsed) {
      showToast('Enter a valid YouTube video or playlist URL / ID');
      return;
    }
    setUrlModalOpen(false);
    setMobileDrawerOpen(false);
    setUrlInput('');
    if (parsed.type === 'video') {
      navigate({ page: 'watch', videoId: parsed.id });
    } else {
      navigate({ page: 'playlist', playlistId: parsed.id });
    }
  };

  const renderFullNavContent = () => (
    <div className="flex flex-col h-full overflow-y-auto px-3 py-3 space-y-4">
      <div className="space-y-1">
        <NavItem
          icon={<Home className="w-5 h-5" />}
          label="Home"
          active={route.page === 'home'}
          onClick={() => navigate({ page: 'home' })}
        />
        <NavItem
          icon={<Flame className="w-5 h-5" />}
          label="Trending"
          active={route.page === 'trending'}
          onClick={() => navigate({ page: 'trending' })}
        />
        <NavItem
          icon={<Users className="w-5 h-5" />}
          label="Subscriptions"
          active={route.page === 'subscriptions'}
          onClick={() => navigate({ page: 'subscriptions' })}
        />
      </div>

      <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 space-y-1">
        <p className="px-3 pb-1 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
          You
        </p>
        <NavItem
          icon={<FolderHeart className="w-5 h-5" />}
          label="Library"
          active={route.page === 'library' && (!route.tab || route.tab === 'overview')}
          onClick={() => navigate({ page: 'library', tab: 'overview' })}
        />
        <NavItem
          icon={<History className="w-5 h-5" />}
          label="History"
          active={route.page === 'library' && route.tab === 'history'}
          onClick={() => navigate({ page: 'library', tab: 'history' })}
        />
        <NavItem
          icon={<Clock className="w-5 h-5" />}
          label="Watch Later"
          active={route.page === 'library' && route.tab === 'watch-later'}
          onClick={() => navigate({ page: 'library', tab: 'watch-later' })}
        />
        <NavItem
          icon={<ThumbsUp className="w-5 h-5" />}
          label="Liked Videos"
          active={route.page === 'library' && route.tab === 'liked'}
          onClick={() => navigate({ page: 'library', tab: 'liked' })}
        />
        <NavItem
          icon={<Link2 className="w-5 h-5" />}
          label="Open YT Link"
          onClick={() => setUrlModalOpen(true)}
        />
      </div>

      {customPlaylists.length > 0 && (
        <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 space-y-1">
          <p className="px-3 pb-1 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            Playlists
          </p>
          {customPlaylists.map((pl) => (
            <NavItem
              key={pl.id}
              icon={<ListMusic className="w-5 h-5" />}
              label={`${pl.name} (${pl.videos.length})`}
              active={route.page === 'library' && route.tab === 'playlists'}
              onClick={() => navigate({ page: 'library', tab: 'playlists' })}
            />
          ))}
        </div>
      )}

      <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 space-y-1">
        <p className="px-3 pb-1 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
          Subscriptions
        </p>
        {subscriptions.length === 0 ? (
          <p className="px-3 py-2 text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
            Subscribe to channels to pin them here.
          </p>
        ) : (
          subscriptions.slice(0, 10).map((sub) => (
            <button
              key={sub.channel_id}
              type="button"
              onClick={() =>
                navigate({ page: 'channel', channelId: sub.channel_id, titleHint: sub.title })
              }
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors cursor-pointer ${
                route.page === 'channel' && route.channelId === sub.channel_id
                  ? 'bg-neutral-100 dark:bg-[#272727] font-semibold'
                  : 'hover:bg-neutral-100 dark:hover:bg-[#272727]'
              }`}
            >
              {sub.thumbnail ? (
                <img
                  src={sub.thumbnail}
                  alt={sub.title}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover shrink-0"
                />
              ) : (
                <span
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                  style={{ backgroundColor: getAvatarColor(sub.title) }}
                >
                  {getInitials(sub.title)}
                </span>
              )}
              <span className="truncate text-neutral-800 dark:text-neutral-200">{sub.title}</span>
            </button>
          ))
        )}
      </div>

      <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 space-y-1">
        <p className="px-3 pb-1 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
          Featured Playlist
        </p>
        <NavItem
          icon={<PlaySquare className="w-5 h-5" />}
          label="MIT Deep Learning"
          active={route.page === 'playlist' && route.playlistId === 'PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf'}
          onClick={() =>
            navigate({ page: 'playlist', playlistId: 'PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf' })
          }
        />
      </div>

      <div className="mt-auto pt-5 pb-2 text-center border-t border-neutral-200 dark:border-neutral-800">
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tracking-wide">
          Developed by{' '}
          <span className="font-semibold text-[#ff0033]">Developer Saif</span>
        </p>
        <p className="text-[10px] text-neutral-400 dark:text-neutral-600 mt-0.5">
          StudyTube
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar (hidden on Watch page unless drawer opened) */}
      {!isWatchPage && (
        <aside
          className={`hidden md:block shrink-0 sticky top-14 h-[calc(100vh-3.5rem)] bg-white dark:bg-[#0f0f0f] border-r border-neutral-200/60 dark:border-neutral-800/60 transition-all duration-200 ${
            sidebarOpen ? 'w-60' : 'w-[74px]'
          }`}
        >
          {sidebarOpen ? (
            renderFullNavContent()
          ) : (
            <div className="flex flex-col items-center py-3 px-1.5 space-y-1">
              <NavItem
                compact
                icon={<Home className="w-5 h-5" />}
                label="Home"
                active={route.page === 'home'}
                onClick={() => navigate({ page: 'home' })}
              />
              <NavItem
                compact
                icon={<Flame className="w-5 h-5" />}
                label="Trending"
                active={route.page === 'trending'}
                onClick={() => navigate({ page: 'trending' })}
              />
              <NavItem
                compact
                icon={<Users className="w-5 h-5" />}
                label="Subs"
                active={route.page === 'subscriptions'}
                onClick={() => navigate({ page: 'subscriptions' })}
              />
              <NavItem
                compact
                icon={<FolderHeart className="w-5 h-5" />}
                label="Library"
                active={route.page === 'library'}
                onClick={() => navigate({ page: 'library' })}
              />
            </div>
          )}
        </aside>
      )}

      {/* Overlay Drawer for Mobile or Watch Page */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-white dark:bg-[#0f0f0f] border-r border-neutral-200 dark:border-neutral-800 flex flex-col shadow-2xl">
            <div className="h-14 px-4 flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  navigate({ page: 'home' });
                }}
                className="flex items-center gap-2 font-display text-lg font-bold"
              >
                <span className="inline-flex items-center justify-center w-8 h-6 rounded-lg bg-[#ff0033]">
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-white ml-0.5" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
                <span>DevTube</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-[#272727]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderFullNavContent()}</div>
          </aside>
        </div>
      )}

      {/* Open YouTube Video / Playlist URL Modal */}
      {urlModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-[#212121] border border-neutral-200 dark:border-neutral-700 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
                Open YouTube Link or ID
              </h2>
              <button
                type="button"
                onClick={() => setUrlModalOpen(false)}
                aria-label="Close modal"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-300 mb-4">
              Paste any YouTube video URL, Shorts link, playlist URL, or 11-character video ID to load and stream it directly.
            </p>
            <form onSubmit={handleOpenUrl} className="space-y-4">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or playlist?list=..."
                autoFocus
                className="w-full px-4 py-3 rounded-xl bg-neutral-100 dark:bg-[#121212] border border-neutral-300 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#ff0033]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUrlModalOpen(false)}
                  className="px-4 py-2 rounded-full text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full text-sm font-semibold bg-[#ff0033] text-white hover:bg-[#e0002d] transition-colors cursor-pointer"
                >
                  Open
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
