import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  ListVideo,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { parseYouTubeInput } from '../utils/format';

export function Header() {
  const {
    route,
    navigate,
    theme,
    toggleTheme,
    sidebarOpen,
    setSidebarOpen,
    mobileDrawerOpen,
    setMobileDrawerOpen,
    searchHistory,
    addSearchHistory,
    removeSearchHistory,
    queue,
  } = useApp();

  const [query, setQuery] = useState(route.page === 'search' ? route.query : '');
  const [focused, setFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (route.page === 'search') {
      setQuery(route.query);
    }
  }, [route]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSubmit = (e?: React.FormEvent, overrideQuery?: string) => {
    e?.preventDefault();
    const raw = (overrideQuery ?? query).trim();
    if (!raw) return;

    const ytMatch = parseYouTubeInput(raw);
    if (ytMatch) {
      setFocused(false);
      setMobileSearchOpen(false);
      if (ytMatch.type === 'video') {
        navigate({ page: 'watch', videoId: ytMatch.id });
      } else {
        navigate({ page: 'playlist', playlistId: ytMatch.id });
      }
      return;
    }

    addSearchHistory(raw);
    setFocused(false);
    setMobileSearchOpen(false);
    navigate({ page: 'search', query: raw });
  };

  const handleMenuToggle = () => {
    if (window.innerWidth < 768 || route.page === 'watch') {
      setMobileDrawerOpen(!mobileDrawerOpen);
    } else {
      setSidebarOpen(!sidebarOpen);
    }
  };

  const filteredHistory = query.trim()
    ? searchHistory.filter((item) => item.toLowerCase().includes(query.trim().toLowerCase()))
    : searchHistory;

  return (
    <header className="sticky top-0 z-40 h-14 bg-white/95 dark:bg-[#0f0f0f]/95 backdrop-blur-md border-b border-neutral-200/80 dark:border-neutral-800/80 px-2 sm:px-4 flex items-center justify-between gap-3 sm:gap-8">
      {/* Mobile expanded search mode */}
      {mobileSearchOpen ? (
        <div className="flex items-center w-full gap-2 sm:hidden">
          <button
            type="button"
            onClick={() => setMobileSearchOpen(false)}
            aria-label="Close search"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <form onSubmit={(e) => handleSubmit(e)} className="flex-1 flex items-center">
            <div className="flex-1 flex items-center bg-neutral-100 dark:bg-[#222222] border border-neutral-300 dark:border-neutral-700 rounded-full overflow-hidden">
              <input
                ref={mobileInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search DevTube or paste YouTube URL"
                autoFocus
                className="w-full bg-transparent px-4 py-2 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    mobileInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="p-2 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                aria-label="Submit search"
                className="px-3.5 py-2 bg-neutral-200/70 dark:bg-neutral-700/70 text-neutral-800 dark:text-neutral-100"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          {/* Zone 1: Menu + Brand Wordmark */}
          <div className="flex items-center gap-1 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={handleMenuToggle}
              aria-label="Toggle navigation"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-[#272727] transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => navigate({ page: 'home' })}
              className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ff0033] rounded-lg px-1 py-1"
            >
              <span className="inline-flex items-center justify-center w-8 h-6 rounded-lg bg-[#ff0033] shadow-sm">
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-white ml-0.5" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
              <span className="font-display text-lg font-bold tracking-tight text-neutral-900 dark:text-white">
                DevTube
              </span>
            </button>
          </div>

          {/* Zone 2: Desktop & Tablet Centered Search */}
          <div ref={dropdownRef} className="hidden sm:flex flex-1 max-w-2xl relative">
            <form onSubmit={(e) => handleSubmit(e)} className="flex w-full">
              <div className="flex-1 flex items-center bg-neutral-50 dark:bg-[#121212] border border-neutral-300 dark:border-[#303030] focus-within:border-blue-500 dark:focus-within:border-blue-500 rounded-l-full overflow-hidden transition-colors">
                <span className={`pl-4 pr-2 text-neutral-400 ${focused ? 'block' : 'hidden'}`}>
                  <Search className="w-4 h-4" />
                </span>
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onFocus={() => setFocused(true)}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search videos, channels, or paste YouTube URL..."
                  className={`w-full bg-transparent py-2 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:outline-none ${
                    focused ? 'pl-1' : 'pl-4'
                  }`}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="p-2 text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                aria-label="Search"
                className="px-5 bg-neutral-100 dark:bg-[#222222] hover:bg-neutral-200 dark:hover:bg-[#2d2d2d] border border-l-0 border-neutral-300 dark:border-[#303030] rounded-r-full text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer flex items-center justify-center"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            {/* Search History Dropdown */}
            {focused && filteredHistory.length > 0 && (
              <div className="absolute top-full left-0 right-12 mt-1.5 bg-white dark:bg-[#212121] border border-neutral-200 dark:border-neutral-700 rounded-2xl shadow-xl py-2 z-50 overflow-hidden">
                {filteredHistory.slice(0, 8).map((item) => (
                  <div
                    key={item}
                    className="flex items-center justify-between px-4 py-2 hover:bg-neutral-100 dark:hover:bg-[#303030] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setQuery(item);
                        handleSubmit(undefined, item);
                      }}
                      className="flex items-center gap-3 flex-1 text-left text-sm text-neutral-800 dark:text-neutral-100 truncate cursor-pointer"
                    >
                      <Clock className="w-4 h-4 text-neutral-400 shrink-0" />
                      <span className="truncate">{item}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSearchHistory(item)}
                      aria-label={`Remove ${item} from history`}
                      className="text-xs text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 px-2 py-1 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Zone 3: Right Actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen(true);
                setTimeout(() => mobileInputRef.current?.focus(), 50);
              }}
              aria-label="Open search"
              className="sm:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-[#272727] transition-colors"
            >
              <Search className="w-5 h-5" />
            </button>

            {queue.length > 0 && (
              <button
                type="button"
                onClick={() => navigate({ page: 'watch', videoId: queue[0].video_id })}
                title={`Queue (${queue.length})`}
                className="min-h-[44px] px-3 flex items-center gap-1.5 rounded-full bg-neutral-100 dark:bg-[#272727] hover:bg-neutral-200 dark:hover:bg-[#3a3a3a] text-xs font-medium text-neutral-800 dark:text-neutral-100 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <ListVideo className="w-4 h-4 text-[#ff0033]" />
                <span className="font-mono-tabular">{queue.length}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-[#272727] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-neutral-700" />}
            </button>

            <button
              type="button"
              onClick={() => navigate({ page: 'library' })}
              className="hidden sm:inline-flex items-center px-4 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              Library
            </button>
          </div>
        </>
      )}
    </header>
  );
}
