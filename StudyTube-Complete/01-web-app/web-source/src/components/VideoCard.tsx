import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  ListPlus,
  MoreVertical,
  Play,
  Share2,
  User,
} from 'lucide-react';
import type { VideoSummary } from '../types/youtube';
import { useApp } from '../context/AppContext';
import {
  decodeHtml,
  formatCompactNumber,
  formatRelativeTime,
  getAvatarColor,
  getInitials,
  getThumbnailFallback,
} from '../utils/format';

interface VideoCardProps {
  video: VideoSummary;
  layout?: 'grid' | 'horizontal' | 'compact';
  index?: number;
  isActive?: boolean;
  onSelect?: () => void;
}

export function VideoCard({
  video,
  layout = 'grid',
  index,
  isActive,
  onSelect,
}: VideoCardProps) {
  const { navigate, addToQueue, toggleWatchLater, isInWatchLater, showToast } = useApp();
  const [imgError, setImgError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const title = decodeHtml(video.title);
  const channelName = decodeHtml(video.channel_title || video.channel || 'Creator');
  const thumbSrc = imgError ? getThumbnailFallback(video.video_id) : video.thumbnail || getThumbnailFallback(video.video_id);
  const savedLater = isInWatchLater(video.video_id);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const openVideo = () => {
    if (onSelect) {
      onSelect();
    } else {
      navigate({ page: 'watch', videoId: video.video_id });
    }
  };

  const openChannel = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (video.channel_id) {
      navigate({ page: 'channel', channelId: video.channel_id, titleHint: channelName });
    }
  };

  const copyLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = `${window.location.origin}/#/watch?v=${video.video_id}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast('Video link copied');
    setMenuOpen(false);
  };

  const renderMenu = () => (
    <div ref={menuRef} className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((prev) => !prev);
        }}
        aria-label="Video actions"
        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#272727] transition-colors cursor-pointer"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {menuOpen && (
        <div className="absolute right-0 top-full mt-1 w-52 bg-white dark:bg-[#282828] border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-xl py-1.5 z-30">
          <button
            type="button"
            onClick={() => {
              addToQueue(video);
              setMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2 text-xs sm:text-sm text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#3a3a3a] cursor-pointer"
          >
            <ListPlus className="w-4 h-4" />
            <span>Add to queue</span>
          </button>
          <button
            type="button"
            onClick={() => {
              toggleWatchLater(video);
              setMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2 text-xs sm:text-sm text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#3a3a3a] cursor-pointer"
          >
            {savedLater ? <Check className="w-4 h-4 text-emerald-500" /> : <Clock className="w-4 h-4" />}
            <span>{savedLater ? 'Remove Watch Later' : 'Save to Watch Later'}</span>
          </button>
          {video.channel_id && (
            <button
              type="button"
              onClick={(e) => {
                setMenuOpen(false);
                openChannel(e);
              }}
              className="w-full flex items-center gap-3 px-3.5 py-2 text-xs sm:text-sm text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#3a3a3a] cursor-pointer"
            >
              <User className="w-4 h-4" />
              <span>Go to channel</span>
            </button>
          )}
          <button
            type="button"
            onClick={copyLink}
            className="w-full flex items-center gap-3 px-3.5 py-2 text-xs sm:text-sm text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#3a3a3a] cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>Copy link</span>
          </button>
        </div>
      )}
    </div>
  );

  const metaParts: string[] = [];
  if (video.views !== undefined && video.views !== null && video.views !== '') {
    metaParts.push(`${formatCompactNumber(video.views)} views`);
  }
  if (video.published_at) {
    metaParts.push(formatRelativeTime(video.published_at));
  }

  if (layout === 'compact') {
    return (
      <div
        onClick={openVideo}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && openVideo()}
        className={`group flex gap-2.5 p-1.5 rounded-xl cursor-pointer transition-colors ${
          isActive
            ? 'bg-neutral-100 dark:bg-[#272727]'
            : 'hover:bg-neutral-100/80 dark:hover:bg-[#212121]'
        }`}
      >
        {typeof index === 'number' && (
          <span className="w-5 text-xs font-mono-tabular text-neutral-500 flex items-center justify-center shrink-0">
            {isActive ? <Play className="w-3.5 h-3.5 fill-[#ff0033] text-[#ff0033]" /> : index + 1}
          </span>
        )}
        <div className="relative w-40 aspect-video rounded-lg overflow-hidden bg-neutral-200 dark:bg-neutral-800 shrink-0">
          <img
            src={thumbSrc}
            alt={title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
          />
          {video.duration && (
            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-mono-tabular font-medium leading-none">
              {video.duration}
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0 py-0.5 flex flex-col">
          <h3 className="text-sm font-medium text-neutral-900 dark:text-[#f1f1f1] line-clamp-2 leading-snug">
            {title}
          </h3>
          <button
            type="button"
            onClick={openChannel}
            className="text-left text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white mt-1 truncate"
          >
            {channelName}
          </button>
          {metaParts.length > 0 && (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
              {metaParts.join(' · ')}
            </p>
          )}
        </div>
        {renderMenu()}
      </div>
    );
  }

  if (layout === 'horizontal') {
    return (
      <div
        onClick={openVideo}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && openVideo()}
        className="group flex flex-col sm:flex-row gap-3 sm:gap-4 p-2 -mx-2 rounded-2xl hover:bg-neutral-100/70 dark:hover:bg-[#1a1a1a] transition-colors cursor-pointer"
      >
        <div className="relative w-full sm:w-80 md:w-90 aspect-video rounded-xl overflow-hidden bg-neutral-200 dark:bg-neutral-800 shrink-0">
          <img
            src={thumbSrc}
            alt={title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
          />
          {video.duration && (
            <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-xs font-mono-tabular font-medium">
              {video.duration}
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base sm:text-lg font-semibold text-neutral-900 dark:text-[#f1f1f1] line-clamp-2 leading-snug">
              {title}
            </h3>
            {renderMenu()}
          </div>
          {metaParts.length > 0 && (
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
              {metaParts.join(' · ')}
            </p>
          )}
          <div className="flex items-center gap-2 mt-2.5">
            <button
              type="button"
              onClick={openChannel}
              className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
            >
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                style={{ backgroundColor: getAvatarColor(channelName) }}
              >
                {getInitials(channelName)}
              </span>
              <span className="truncate font-medium">{channelName}</span>
            </button>
          </div>
          {video.description && (
            <p className="hidden sm:line-clamp-2 text-xs text-neutral-600 dark:text-neutral-400 mt-2.5 leading-relaxed">
              {decodeHtml(video.description)}
            </p>
          )}
        </div>
      </div>
    );
  }

  // Default: Grid card
  return (
    <article
      onClick={openVideo}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && openVideo()}
      className="group flex flex-col cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ff0033] rounded-xl"
    >
      <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-neutral-200 dark:bg-[#212121]">
        <img
          src={thumbSrc}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
        />
        {video.duration && (
          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/85 text-white text-xs font-mono-tabular font-medium leading-none">
            {video.duration}
          </span>
        )}
      </div>

      <div className="flex gap-3 pt-3 px-0.5">
        <button
          type="button"
          onClick={openChannel}
          aria-label={`View channel ${channelName}`}
          className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 mt-0.5 hover:opacity-90 transition-opacity cursor-pointer"
          style={{ backgroundColor: getAvatarColor(channelName) }}
        >
          {getInitials(channelName)}
        </button>

        <div className="flex-1 min-w-0">
          <h3 className="text-[15px] font-semibold text-neutral-900 dark:text-[#f1f1f1] line-clamp-2 leading-snug group-hover:text-[#ff0033] dark:group-hover:text-white transition-colors">
            {title}
          </h3>
          <button
            type="button"
            onClick={openChannel}
            className="text-left text-[13px] text-neutral-600 dark:text-[#aaaaaa] hover:text-neutral-950 dark:hover:text-white mt-1 truncate block max-w-full cursor-pointer"
          >
            {channelName}
          </button>
          {metaParts.length > 0 && (
            <p className="text-[13px] text-neutral-500 dark:text-[#aaaaaa] truncate mt-0.5">
              {metaParts.join(' · ')}
            </p>
          )}
        </div>

        {renderMenu()}
      </div>
    </article>
  );
}
