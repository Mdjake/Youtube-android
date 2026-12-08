import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  ListPlus,
  ListX,
  MessageSquare,
  Send,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import type { ChannelDetail, CommentItem, VideoSummary } from '../types/youtube';
import { getChannelDetails, getRelatedVideos, getVideoComments } from '../services/api';
import { useApp } from '../context/AppContext';
import { VideoPlayer } from '../components/VideoPlayer';
import { VideoCard } from '../components/VideoCard';
import {
  decodeHtml,
  formatCompactNumber,
  formatExactNumber,
  formatRelativeTime,
  getAvatarColor,
  getInitials,
  parseClockToSeconds,
} from '../utils/format';

function RichTextWithTimestamps({
  text,
  onSeek,
}: {
  text: string;
  onSeek: (sec: number) => void;
}) {
  // Split URLs and timestamps (e.g. 1:23 or 01:02:03) safely using React nodes
  const tokenRegex = /(https?:\/\/[^\s]+|\b\d{1,2}:\d{2}(?::\d{2})?\b)/g;
  const parts = text.split(tokenRegex);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (/^https?:\/\//.test(part)) {
          return (
            <a
              key={idx}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 dark:text-blue-400 hover:underline break-all"
            >
              {part}
            </a>
          );
        }
        if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(part)) {
          const sec = parseClockToSeconds(part);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSeek(sec)}
              className="text-blue-600 dark:text-blue-400 hover:underline font-mono-tabular font-medium cursor-pointer"
            >
              {part}
            </button>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}

export function WatchPage({
  videoId,
  startAt,
}: {
  videoId: string;
  playlistId?: string;
  startAt?: number;
}) {
  const {
    activeVideo,
    activeVideoLoading,
    activeVideoError,
    navigate,
    theaterMode,
    autoplay,
    setAutoplay,
    requestSeek,
    queue,
    addToQueue,
    removeFromQueue,
    clearQueue,
    isLikedVideo,
    toggleLikeVideo,
    dislikedIds,
    toggleDislikeVideo,
    isSubscribed,
    toggleSubscribe,
    watchLater,
    toggleWatchLater,
    customPlaylists,
    createPlaylist,
    toggleVideoInPlaylist,
    showToast,
  } = useApp();

  const [channelInfo, setChannelInfo] = useState<ChannelDetail | null>(null);
  const [related, setRelated] = useState<VideoSummary[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [descExpanded, setDescExpanded] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [likedCommentIdx, setLikedCommentIdx] = useState<Record<number, boolean>>({});
  const [shareOpen, setShareOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  // Reset UI states on video change
  useEffect(() => {
    setDescExpanded(false);
    setChannelInfo(null);
    setLikedCommentIdx({});
  }, [videoId]);

  // Fetch channel info once activeVideo has channel_id
  useEffect(() => {
    if (!activeVideo?.channel_id) return;
    let cancelled = false;
    getChannelDetails(activeVideo.channel_id)
      .then((ch) => {
        if (!cancelled) setChannelInfo(ch);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeVideo?.channel_id]);

  // Fetch related videos and comments
  useEffect(() => {
    let cancelled = false;
    setCommentsLoading(true);

    getRelatedVideos(videoId, 14)
      .then((res) => {
        if (!cancelled) setRelated(res.videos || []);
      })
      .catch(() => {
        if (!cancelled) setRelated([]);
      });

    getVideoComments(videoId, 25)
      .then((res) => {
        if (!cancelled) {
          setComments(res.comments || []);
          setCommentsLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setComments([]);
          setCommentsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [videoId]);

  const upNextVideo = useMemo(() => {
    if (queue.length > 0) {
      const nextInQueue = queue.find((v) => v.video_id !== videoId);
      if (nextInQueue) return nextInQueue;
    }
    return related.find((v) => v.video_id !== videoId) || null;
  }, [queue, related, videoId]);

  const playNext = () => {
    if (!upNextVideo) return;
    if (queue.some((v) => v.video_id === upNextVideo.video_id)) {
      removeFromQueue(upNextVideo.video_id);
    }
    navigate({ page: 'watch', videoId: upNextVideo.video_id });
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    const text = commentInput.trim();
    if (!text) return;
    const newComment: CommentItem = {
      author: '@you',
      likes: 0,
      published_at: new Date().toISOString(),
      text,
      isLocal: true,
    };
    setComments((prev) => [newComment, ...prev]);
    setCommentInput('');
    showToast('Comment posted');
  };

  if (activeVideoLoading && (!activeVideo || activeVideo.video_id !== videoId)) {
    return (
      <div className="max-w-[1600px] mx-auto px-0 sm:px-6 py-0 sm:py-5 grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
        <div className="lg:col-span-8 space-y-4">
          <div className="aspect-video w-full sm:rounded-2xl bg-neutral-200 dark:bg-[#212121]" />
          <div className="px-4 sm:px-0 space-y-3">
            <div className="h-6 bg-neutral-200 dark:bg-[#212121] rounded w-3/4" />
            <div className="h-10 bg-neutral-200 dark:bg-[#212121] rounded w-1/2" />
          </div>
        </div>
        <div className="lg:col-span-4 px-4 sm:px-0 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-neutral-200 dark:bg-[#212121]" />
          ))}
        </div>
      </div>
    );
  }

  if (activeVideoError || !activeVideo) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-xl font-bold">Video unavailable</h1>
        <p className="text-sm text-neutral-500">{activeVideoError || 'Unable to load this video.'}</p>
        <button
          type="button"
          onClick={() => navigate({ page: 'home' })}
          className="px-5 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-sm font-semibold cursor-pointer"
        >
          Back to Home
        </button>
      </div>
    );
  }

  const title = decodeHtml(activeVideo.title);
  const channelName = decodeHtml(activeVideo.channel);
  const liked = isLikedVideo(activeVideo.video_id);
  const disliked = dislikedIds.includes(activeVideo.video_id);
  const subscribed = isSubscribed(activeVideo.channel_id);
  const inWatchLater = watchLater.some((v) => v.video_id === activeVideo.video_id);

  const numericLikes = Number(String(activeVideo.likes || 0).replace(/,/g, '')) || 0;
  const displayLikes = formatCompactNumber(numericLikes + (liked ? 1 : 0));

  const playerNode = (
    <VideoPlayer
      video={activeVideo}
      initialTime={startAt}
      hasNext={Boolean(upNextVideo)}
      onNext={playNext}
      onEnded={() => {
        if (autoplay && upNextVideo) {
          playNext();
        }
      }}
    />
  );

  const metadataAndComments = (
    <div className="px-3 sm:px-0 space-y-4">
      <h1 className="font-display text-lg sm:text-xl font-bold text-neutral-900 dark:text-[#f1f1f1] leading-snug pt-3 sm:pt-1">
        {title}
      </h1>

      {/* Channel + Actions Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center justify-between md:justify-start gap-3">
          <button
            type="button"
            onClick={() =>
              activeVideo.channel_id &&
              navigate({
                page: 'channel',
                channelId: activeVideo.channel_id,
                titleHint: channelName,
              })
            }
            className="flex items-center gap-3 text-left cursor-pointer group min-w-0"
          >
            {channelInfo?.thumbnail ? (
              <img
                src={channelInfo.thumbnail}
                alt={channelName}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover shrink-0"
              />
            ) : (
              <span
                className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0"
                style={{ backgroundColor: getAvatarColor(channelName) }}
              >
                {getInitials(channelName)}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-sm sm:text-[15px] font-semibold text-neutral-900 dark:text-white group-hover:underline truncate">
                {channelName}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular">
                {channelInfo?.subscribers
                  ? `${formatCompactNumber(channelInfo.subscribers)} subscribers`
                  : 'Channel'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              toggleSubscribe({
                channel_id: activeVideo.channel_id,
                title: channelName,
                thumbnail: channelInfo?.thumbnail,
                subscribers: channelInfo?.subscribers,
              })
            }
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subscribed
                ? 'bg-neutral-200 dark:bg-[#272727] text-neutral-900 dark:text-white hover:bg-neutral-300 dark:hover:bg-[#3a3a3a]'
                : 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:opacity-90'
            }`}
          >
            {subscribed ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
            <span>{subscribed ? 'Subscribed' : 'Subscribe'}</span>
          </button>
        </div>

        {/* Scrollable Action Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 md:pb-0">
          <div className="inline-flex items-center rounded-full bg-neutral-100 dark:bg-[#272727] overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => toggleLikeVideo(activeVideo)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium hover:bg-neutral-200 dark:hover:bg-[#3a3a3a] transition-colors cursor-pointer ${
                liked ? 'text-[#ff0033] font-semibold' : 'text-neutral-900 dark:text-white'
              }`}
            >
              <ThumbsUp className={`w-4 h-4 ${liked ? 'fill-[#ff0033]' : ''}`} />
              <span className="font-mono-tabular">{displayLikes}</span>
            </button>
            <span className="w-px h-5 bg-neutral-300 dark:bg-neutral-600" />
            <button
              type="button"
              onClick={() => toggleDislikeVideo(activeVideo.video_id)}
              aria-label="Dislike"
              className={`px-3 py-2 hover:bg-neutral-200 dark:hover:bg-[#3a3a3a] transition-colors cursor-pointer ${
                disliked ? 'text-[#ff0033]' : 'text-neutral-900 dark:text-white'
              }`}
            >
              <ThumbsDown className={`w-4 h-4 ${disliked ? 'fill-[#ff0033]' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-neutral-100 dark:bg-[#272727] hover:bg-neutral-200 dark:hover:bg-[#3a3a3a] text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>Share</span>
          </button>

          <button
            type="button"
            onClick={() => setSaveOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-neutral-100 dark:bg-[#272727] hover:bg-neutral-200 dark:hover:bg-[#3a3a3a] text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <BookmarkPlus className="w-4 h-4" />
            <span>Save</span>
          </button>

          <button
            type="button"
            onClick={() => addToQueue(activeVideo)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-neutral-100 dark:bg-[#272727] hover:bg-neutral-200 dark:hover:bg-[#3a3a3a] text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <ListPlus className="w-4 h-4" />
            <span>Queue</span>
          </button>

          {activeVideo.direct_stream?.short_url && (
            <a
              href={activeVideo.direct_stream.short_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-neutral-100 dark:bg-[#272727] hover:bg-neutral-200 dark:hover:bg-[#3a3a3a] text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Stream</span>
            </a>
          )}
        </div>
      </div>

      {/* Expandable Description Box */}
      <div className="rounded-xl bg-neutral-100 dark:bg-[#272727] p-3.5 text-sm">
        <div className="flex flex-wrap items-center gap-2 font-semibold text-neutral-900 dark:text-white mb-1.5">
          <span className="font-mono-tabular">
            {descExpanded
              ? `${formatExactNumber(activeVideo.views)} views`
              : `${formatCompactNumber(activeVideo.views)} views`}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {descExpanded && activeVideo.published_at
              ? new Date(activeVideo.published_at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : formatRelativeTime(activeVideo.published_at)}
          </span>
          {activeVideo.direct_stream?.quality && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-xs font-normal text-neutral-600 dark:text-neutral-300 font-mono-tabular">
                {activeVideo.direct_stream.quality}
              </span>
            </>
          )}
        </div>

        <div
          className={`text-neutral-800 dark:text-neutral-200 whitespace-pre-line leading-relaxed text-[13px] sm:text-sm ${
            descExpanded ? '' : 'line-clamp-3'
          }`}
        >
          <RichTextWithTimestamps
            text={activeVideo.description || 'No description available.'}
            onSeek={(sec) => {
              requestSeek(sec);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>

        {activeVideo.description && activeVideo.description.length > 140 && (
          <button
            type="button"
            onClick={() => setDescExpanded((prev) => !prev)}
            className="mt-2 font-semibold text-xs sm:text-sm text-neutral-900 dark:text-white hover:underline cursor-pointer"
          >
            {descExpanded ? 'Show less' : '...more'}
          </button>
        )}
      </div>

      {/* Comments Section */}
      <section className="pt-2 space-y-5">
        <div className="flex items-center gap-3">
          <MessageSquare className="w-5 h-5 text-neutral-600 dark:text-neutral-300" />
          <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
            <span className="font-mono-tabular">
              {formatExactNumber(activeVideo.comments || comments.length)}
            </span>{' '}
            Comments
          </h2>
        </div>

        {/* Add Comment */}
        <form onSubmit={handlePostComment} className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-[#ff0033] text-white flex items-center justify-center text-xs font-bold shrink-0">
            YOU
          </div>
          <div className="flex-1 flex gap-2">
            <input
              type="text"
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Add a comment..."
              className="flex-1 bg-transparent border-b border-neutral-300 dark:border-neutral-700 focus:border-neutral-900 dark:focus:border-white py-2 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-500 focus:outline-none"
            />
            {commentInput.trim() && (
              <button
                type="submit"
                className="px-4 py-1.5 rounded-full bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Comment</span>
              </button>
            )}
          </div>
        </form>

        {commentsLoading ? (
          <div className="space-y-4 animate-pulse">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex gap-3">
                <div className="w-9 h-9 rounded-full bg-neutral-200 dark:bg-[#212121]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-36 bg-neutral-200 dark:bg-[#212121] rounded" />
                  <div className="h-4 w-5/6 bg-neutral-200 dark:bg-[#212121] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : comments.length === 0 ? (
          <p className="text-sm text-neutral-500 py-4">No comments available for this video.</p>
        ) : (
          <div className="space-y-5">
            {comments.map((c, idx) => {
              const isLiked = Boolean(likedCommentIdx[idx]);
              return (
                <div key={`${c.author}_${idx}`} className="flex gap-3">
                  <span
                    className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 mt-0.5"
                    style={{ backgroundColor: getAvatarColor(c.author) }}
                  >
                    {getInitials(c.author)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-neutral-900 dark:text-white truncate">
                        {c.author}
                      </span>
                      <span className="text-neutral-500 dark:text-neutral-400">
                        {formatRelativeTime(c.published_at)}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-800 dark:text-neutral-200 mt-1 whitespace-pre-line break-words leading-relaxed">
                      <RichTextWithTimestamps
                        text={decodeHtml(c.text)}
                        onSeek={(sec) => {
                          requestSeek(sec);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      />
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setLikedCommentIdx((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className={`mt-1.5 inline-flex items-center gap-1.5 text-xs cursor-pointer ${
                        isLiked
                          ? 'text-[#ff0033] font-semibold'
                          : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                      }`}
                    >
                      <ThumbsUp className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#ff0033]' : ''}`} />
                      <span className="font-mono-tabular">
                        {formatCompactNumber(c.likes + (isLiked ? 1 : 0))}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );

  const sidebarColumn = (
    <aside className="px-3 sm:px-0 space-y-4">
      {/* Queue Panel */}
      {queue.length > 0 && (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-[#161616] overflow-hidden">
          <div className="px-4 py-3 flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800">
            <div>
              <h2 className="font-display text-sm font-bold text-neutral-900 dark:text-white">
                Up Next Queue
              </h2>
              <p className="text-xs text-neutral-500 font-mono-tabular">{queue.length} queued</p>
            </div>
            <button
              type="button"
              onClick={clearQueue}
              aria-label="Clear queue"
              className="p-2 rounded-full hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-500 cursor-pointer"
            >
              <ListX className="w-4 h-4" />
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto p-2 space-y-1">
            {queue.map((qItem, idx) => (
              <div key={qItem.video_id} className="flex items-center gap-1">
                <div className="flex-1 min-w-0">
                  <VideoCard
                    video={qItem}
                    layout="compact"
                    index={idx}
                    isActive={qItem.video_id === videoId}
                    onSelect={() => navigate({ page: 'watch', videoId: qItem.video_id })}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeFromQueue(qItem.video_id)}
                  aria-label="Remove from queue"
                  className="p-1.5 text-neutral-400 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Autoplay Switch */}
      <div className="flex items-center justify-between px-1">
        <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
          Related videos
        </h2>
        <button
          type="button"
          onClick={() => setAutoplay(!autoplay)}
          className="inline-flex items-center gap-2 text-xs font-medium text-neutral-600 dark:text-neutral-300 cursor-pointer"
        >
          <span>Autoplay</span>
          <span
            className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
              autoplay ? 'bg-[#ff0033] justify-end' : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
          </span>
        </button>
      </div>

      <div className="space-y-2">
        {related.map((rel) => (
          <VideoCard key={rel.video_id} video={rel} layout="compact" />
        ))}
      </div>
    </aside>
  );

  return (
    <div className="pb-24 md:pb-12">
      {theaterMode ? (
        <div className="w-full">
          <div className="bg-black px-0 sm:px-6 py-0 sm:py-3">{playerNode}</div>
          <div className="max-w-[1600px] mx-auto px-0 sm:px-6 pt-4 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8">{metadataAndComments}</div>
            <div className="lg:col-span-4">{sidebarColumn}</div>
          </div>
        </div>
      ) : (
        <div className="max-w-[1600px] mx-auto px-0 sm:px-6 pt-0 sm:pt-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-3">
            <div className="sticky top-14 z-20 sm:static bg-black sm:bg-transparent">
              {playerNode}
            </div>
            {metadataAndComments}
          </div>
          <div className="lg:col-span-4">{sidebarColumn}</div>
        </div>
      )}

      {/* Share Modal */}
      {shareOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-[#212121] border border-neutral-200 dark:border-neutral-700 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Share video</h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-xs text-neutral-500 mb-1">DevTube Link</p>
                <div className="flex items-center gap-2 bg-neutral-100 dark:bg-[#121212] p-2.5 rounded-xl">
                  <input
                    readOnly
                    value={`${window.location.origin}/#/watch?v=${activeVideo.video_id}`}
                    className="flex-1 bg-transparent text-xs font-mono-tabular focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        `${window.location.origin}/#/watch?v=${activeVideo.video_id}`
                      );
                      showToast('Copied DevTube link');
                    }}
                    className="px-3 py-1.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              {activeVideo.direct_stream?.short_url && (
                <div>
                  <p className="text-xs text-neutral-500 mb-1">Direct Stream Short URL</p>
                  <div className="flex items-center gap-2 bg-neutral-100 dark:bg-[#121212] p-2.5 rounded-xl">
                    <input
                      readOnly
                      value={activeVideo.direct_stream.short_url}
                      className="flex-1 bg-transparent text-xs font-mono-tabular focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeVideo.direct_stream!.short_url!);
                        showToast('Copied direct stream URL');
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#ff0033] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Save to Watch Later / Playlist Modal */}
      {saveOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-[#212121] border border-neutral-200 dark:border-neutral-700 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Save video to...</h3>
              <button
                type="button"
                onClick={() => setSaveOpen(false)}
                className="p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              <button
                type="button"
                onClick={() => toggleWatchLater(activeVideo)}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-700 text-sm cursor-pointer"
              >
                <span>Watch Later</span>
                {inWatchLater && <Check className="w-4 h-4 text-[#ff0033]" />}
              </button>

              {customPlaylists.map((pl) => {
                const saved = pl.videos.some((v) => v.video_id === activeVideo.video_id);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => toggleVideoInPlaylist(pl.id, activeVideo)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-700 text-sm cursor-pointer"
                  >
                    <span className="truncate">{pl.name}</span>
                    {saved && <Check className="w-4 h-4 text-[#ff0033]" />}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newPlaylistName.trim()) return;
                createPlaylist(newPlaylistName, activeVideo);
                setNewPlaylistName('');
              }}
              className="pt-2 border-t border-neutral-200 dark:border-neutral-700 flex gap-2"
            >
              <input
                type="text"
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                placeholder="New playlist name"
                className="flex-1 px-3 py-2 rounded-xl bg-neutral-100 dark:bg-[#121212] text-sm focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
              >
                Create
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
