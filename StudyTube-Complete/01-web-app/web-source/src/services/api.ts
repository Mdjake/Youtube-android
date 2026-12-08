import type {
  BatchResponse,
  ChannelDetail,
  CommentsResponse,
  PlaylistDetail,
  RelatedResponse,
  SearchResponse,
  VideoDetail,
} from '../types/youtube';
import { API_BASE } from '../lib/config';
import { authHeaders } from '../lib/supabase';

const inflight = new Map<string, Promise<unknown>>();
const responseCache = new Map<string, { data: unknown; expiresAt: number }>();

/** Edge function ke liye — JWT ke saath. */
async function apiGetAuthed<T>(url: string, ttlMs = 3 * 60 * 1000): Promise<T> {
  const cached = responseCache.get(url);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data as T;
  }

  const pending = inflight.get(url);
  if (pending) {
    return pending as Promise<T>;
  }

  const promise = (async () => {
    const headers = await authHeaders();
    if (!headers) throw new Error('Login zaruri hai');

    const res = await fetch(url, { headers });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
      throw new Error(errBody.error || `Request failed (${res.status})`);
    }
    const json = (await res.json()) as T;
    responseCache.set(url, { data: json, expiresAt: Date.now() + ttlMs });
    return json;
  })();

  inflight.set(url, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(url);
  }
}

async function apiGet<T>(url: string, ttlMs = 3 * 60 * 1000): Promise<T> {
  const cached = responseCache.get(url);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data as T;
  }

  const pending = inflight.get(url);
  if (pending) {
    return pending as Promise<T>;
  }

  const promise = (async () => {
    const res = await fetch(url);
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
      throw new Error(errBody.error || `Request failed (${res.status})`);
    }
    const json = (await res.json()) as T;
    responseCache.set(url, { data: json, expiresAt: Date.now() + ttlMs });
    return json;
  })();

  inflight.set(url, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(url);
  }
}

export type StudySearchResponse = SearchResponse & {
  blocked?: number;
  degraded?: boolean;
  stale?: boolean;
  source?: string;
};

export async function searchVideos(
  query: string,
  max = 16,
  _includeStreams = false
): Promise<StudySearchResponse> {
  // Note: jab saare results study ke nahi hote, server khali list deta hai.
  // Woh error nahi hai — UI khud samajhdari se message dikhata hai.
  return apiGetAuthed<StudySearchResponse>(
    `${API_BASE}/search?q=${encodeURIComponent(query)}&max=${max}`
  );
}

export async function getVideoDetails(videoIdOrUrl: string): Promise<VideoDetail> {
  const detail = await apiGetAuthed<VideoDetail & { study?: { is_study: boolean; reason?: string } }>(
    `${API_BASE}/video?id=${encodeURIComponent(videoIdOrUrl)}`,
    6 * 60 * 1000
  );

  if (detail.study && detail.study.is_study === false) {
    throw new Error('Ye video StudyTube ke liye allowed nahi hai — sirf study content chalta hai.');
  }

  return detail;
}

export function getRelatedVideos(videoId: string, max = 14): Promise<RelatedResponse> {
  return apiGetAuthed<RelatedResponse>(
    `${API_BASE}/related?id=${encodeURIComponent(videoId)}&max=${max}`
  );
}

export function getVideoComments(videoId: string, max = 25): Promise<CommentsResponse> {
  return apiGet<CommentsResponse>(`/api/yt/comments?id=${encodeURIComponent(videoId)}&max=${max}`, 2 * 60 * 1000);
}

export function getChannelDetails(channelId: string): Promise<ChannelDetail> {
  return apiGet<ChannelDetail>(`/api/yt/channel?id=${encodeURIComponent(channelId)}`, 10 * 60 * 1000);
}

export function getPlaylistDetails(playlistIdOrUrl: string, includeStreams = false): Promise<PlaylistDetail> {
  return apiGet<PlaylistDetail>(
    `/api/yt/playlist?id=${encodeURIComponent(playlistIdOrUrl)}&include_streams=${includeStreams}`,
    5 * 60 * 1000
  );
}

export function getBatchVideos(videoIds: string[]): Promise<BatchResponse> {
  const unique = Array.from(new Set(videoIds)).slice(0, 15);
  if (unique.length === 0) {
    return Promise.resolve({ total: 0, videos: [] });
  }
  return apiGet<BatchResponse>(`/api/yt/batch?ids=${encodeURIComponent(unique.join(','))}`, 5 * 60 * 1000);
}
