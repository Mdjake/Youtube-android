export interface DirectStream {
  ext?: string;
  format_id?: number;
  height?: number;
  quality?: string;
  short_url?: string;
  source?: string;
  url: string;
}

export interface VideoSummary {
  video_id: string;
  title: string;
  channel_id?: string;
  channel_title?: string;
  channel?: string;
  description?: string;
  published_at?: string;
  thumbnail: string;
  duration?: string;
  duration_seconds?: number;
  views?: string | number;
  likes?: string | number;
  stream_available?: boolean;
  direct_stream?: DirectStream | null;
  position?: number;
}

export interface VideoDetail extends VideoSummary {
  channel: string;
  channel_id: string;
  comments?: string | number;
  duration: string;
  duration_seconds: number;
  likes: string | number;
  views: string | number;
  published_at: string;
  stream_available: boolean;
  direct_stream: DirectStream | null;
}

export interface SearchResponse {
  query: string;
  returned_count: number;
  total_results: number;
  videos: VideoSummary[];
}

export interface RelatedResponse {
  returned_count: number;
  total_results: number;
  video_id: string;
  videos: VideoSummary[];
}

export interface CommentItem {
  author: string;
  likes: number;
  published_at: string;
  text: string;
  isLocal?: boolean;
}

export interface CommentsResponse {
  comments: CommentItem[];
  total_results: number;
}

export interface ChannelDetail {
  channel_id: string;
  custom_url?: string;
  description?: string;
  published_at?: string;
  subscribers?: string | number;
  thumbnail?: string;
  title: string;
  videos?: string | number;
  views?: string | number;
}

export interface PlaylistDetail {
  playlist_id: string;
  title: string;
  channel_id?: string;
  channel_title?: string;
  description?: string;
  item_count: number;
  videos: VideoSummary[];
}

export interface BatchResponse {
  total: number;
  videos: VideoDetail[];
}

export interface SubscribedChannel {
  channel_id: string;
  title: string;
  thumbnail?: string;
  subscribers?: string | number;
  subscribedAt: number;
}

export interface CustomPlaylist {
  id: string;
  name: string;
  videos: VideoSummary[];
  createdAt: number;
}

export interface HistoryEntry extends VideoSummary {
  watchedAt: number;
  progressSeconds?: number;
}

export type AppRoute =
  | { page: 'home'; category?: string }
  | { page: 'trending' }
  | { page: 'subscriptions' }
  | { page: 'library'; tab?: 'overview' | 'history' | 'watch-later' | 'liked' | 'playlists' }
  | { page: 'search'; query: string }
  | { page: 'watch'; videoId: string; playlistId?: string; startAt?: number }
  | { page: 'channel'; channelId: string; titleHint?: string }
  | { page: 'playlist'; playlistId: string };
