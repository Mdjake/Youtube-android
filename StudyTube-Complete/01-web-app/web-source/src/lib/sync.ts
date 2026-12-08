import { supabase } from './supabase';
import type {
  CustomPlaylist,
  HistoryEntry,
  SubscribedChannel,
  VideoSummary,
} from '../types/youtube';

export type SyncKind =
  | 'liked'
  | 'watch_later'
  | 'subscriptions'
  | 'disliked'
  | 'search_history'
  | 'playlist';

export interface CloudData {
  liked: VideoSummary[];
  watch_later: VideoSummary[];
  subscriptions: SubscribedChannel[];
  disliked: string[];
  search_history: string[];
  playlists: CustomPlaylist[];
  history: HistoryEntry[];
}

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

/** Login ke baad ek baar — poora cloud data laao. */
export async function pullAll(): Promise<CloudData | null> {
  const uid = await currentUserId();
  if (!uid) return null;

  const [ud, hist] = await Promise.all([
    supabase.from('st_user_data').select('kind,item_id,payload').eq('user_id', uid),
    supabase
      .from('st_history')
      .select('*')
      .eq('user_id', uid)
      .order('watched_at', { ascending: false })
      .limit(300),
  ]);

  const grouped: Record<string, { id: string; payload: any }[]> = {};
  for (const row of (ud.data ?? []) as any[]) {
    (grouped[row.kind] ||= []).push({ id: row.item_id, payload: row.payload ?? {} });
  }
  const list = (k: string) => grouped[k] ?? [];

  return {
    liked: list('liked').map((r) => r.payload as VideoSummary).filter(Boolean),
    watch_later: list('watch_later').map((r) => r.payload as VideoSummary).filter(Boolean),
    subscriptions: list('subscriptions').map((r) => r.payload as SubscribedChannel).filter(Boolean),
    disliked: list('disliked').map((r) => r.id),
    search_history: list('search_history').map((r) => r.id),
    playlists: list('playlist').map((r) => r.payload as CustomPlaylist).filter(Boolean),
    history: ((hist.data ?? []) as any[]).map((h) => ({
      video_id: h.video_id,
      title: h.title ?? '',
      thumbnail: h.thumbnail ?? '',
      channel: h.channel ?? '',
      watchedAt: h.watched_at ? new Date(h.watched_at).getTime() : Date.now(),
      progressSeconds: h.position_seconds ?? 0,
      duration_seconds: h.duration_seconds ?? undefined,
    })) as HistoryEntry[],
  };
}

// ------------------------------------------------------------------ push

const timers: Record<string, number> = {};

/** Debounced push — type karte waqt baar-baar network call na ho. */
export function schedulePushKind(kind: SyncKind, items: { id: string; payload: unknown }[]) {
  if (timers[kind]) window.clearTimeout(timers[kind]);
  timers[kind] = window.setTimeout(() => {
    void pushKind(kind, items);
  }, 1500);
}

async function pushKind(kind: SyncKind, items: { id: string; payload: unknown }[]) {
  const uid = await currentUserId();
  if (!uid) return;

  try {
    const { data: existing } = await supabase
      .from('st_user_data')
      .select('item_id')
      .eq('user_id', uid)
      .eq('kind', kind);

    const existingIds = ((existing ?? []) as any[]).map((r) => r.item_id as string);
    const nextIds = new Set(items.map((i) => i.id));
    const toDelete = existingIds.filter((id) => !nextIds.has(id));

    if (toDelete.length) {
      await supabase
        .from('st_user_data')
        .delete()
        .eq('user_id', uid)
        .eq('kind', kind)
        .in('item_id', toDelete);
    }

    if (items.length) {
      await supabase.from('st_user_data').upsert(
        items.map((i) => ({
          user_id: uid,
          kind,
          item_id: i.id,
          payload: (i.payload ?? {}) as any,
          updated_at: new Date().toISOString(),
        })),
        { onConflict: 'user_id,kind,item_id' }
      );
    }
  } catch {
    // offline ya network fail — local data safe hai
  }
}

let histTimer: number | null = null;

export function schedulePushHistory(entries: HistoryEntry[]) {
  if (histTimer) window.clearTimeout(histTimer);
  histTimer = window.setTimeout(() => {
    void pushHistory(entries);
  }, 2500);
}

async function pushHistory(entries: HistoryEntry[]) {
  const uid = await currentUserId();
  if (!uid) return;

  try {
    // ek video ka ek hi row — duplicate video_id hata do, warna Postgres upsert fail karega
    const seen = new Set<string>();
    const unique: HistoryEntry[] = [];
    for (const e of entries) {
      if (!e?.video_id || seen.has(e.video_id)) continue;
      seen.add(e.video_id);
      unique.push(e);
    }

    const recent = unique.slice(0, 300);
    const rows = recent.map((e) => ({
      user_id: uid,
      video_id: e.video_id,
      title: e.title ?? null,
      thumbnail: e.thumbnail ?? null,
      channel: (e as any).channel ?? (e as any).channel_title ?? null,
      position_seconds: Math.floor(e.progressSeconds ?? 0),
      duration_seconds: e.duration_seconds ?? null,
      watched_at: new Date(e.watchedAt || Date.now()).toISOString(),
    }));

    if (rows.length) {
      await supabase.from('st_history').upsert(rows, { onConflict: 'user_id,video_id' });
    }

    const { data: existing } = await supabase
      .from('st_history')
      .select('video_id')
      .eq('user_id', uid);

    const next = new Set(rows.map((r) => r.video_id));
    const toDel = ((existing ?? []) as any[])
      .map((r) => r.video_id as string)
      .filter((v) => !next.has(v));

    if (toDel.length) {
      await supabase.from('st_history').delete().eq('user_id', uid).in('video_id', toDel);
    }
  } catch {
    // ignore
  }
}

// ------------------------------------------------------------------ merge

/** Union by id — local jeetta hai (yehi active device hai). */
export function mergeById<T extends Record<string, any>>(
  local: T[],
  cloud: T[],
  idKey: string
): T[] {
  const map = new Map<string, T>();
  for (const item of cloud) map.set(String(item[idKey]), item);
  for (const item of local) map.set(String(item[idKey]), item);
  return Array.from(map.values());
}

/** History mein jo zyada naya hai woh jeetta hai. */
export function mergeHistory(local: HistoryEntry[], cloud: HistoryEntry[]): HistoryEntry[] {
  const map = new Map<string, HistoryEntry>();
  for (const e of cloud) map.set(e.video_id, e);
  for (const e of local) {
    const prev = map.get(e.video_id);
    if (!prev || (e.watchedAt ?? 0) >= (prev.watchedAt ?? 0)) map.set(e.video_id, e);
  }
  return Array.from(map.values()).sort((a, b) => (b.watchedAt ?? 0) - (a.watchedAt ?? 0));
}
