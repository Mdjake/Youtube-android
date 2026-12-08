import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPSTREAM_BASE = 'https://ytdlp-ten.vercel.app';
const PORT = Number(process.env.PORT) || 3000;

interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

const apiCache = new Map<string, CacheEntry>();

function getCached(key: string): unknown | null {
  const entry = apiCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    apiCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key: string, data: unknown, ttlMs: number): void {
  if (apiCache.size > 400) {
    const oldestKey = apiCache.keys().next().value;
    if (oldestKey) apiCache.delete(oldestKey);
  }
  apiCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const CHANNEL_ID_RE = /^[a-zA-Z0-9_-]{10,40}$/;
const PLAYLIST_ID_RE = /^[a-zA-Z0-9_-]{10,64}$/;

function extractVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (VIDEO_ID_RE.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
      const seg = u.pathname.split('/').filter(Boolean)[0];
      if (seg && VIDEO_ID_RE.test(seg)) return seg;
    }
    if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v');
      if (v && VIDEO_ID_RE.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts[1] && VIDEO_ID_RE.test(parts[1])) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

function isAllowedStreamUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.')
    ) {
      return false;
    }
    return host.endsWith('.googlevideo.com') || host === 'ytdlp-ten.vercel.app';
  } catch {
    return false;
  }
}

async function fetchUpstream(endpointPath: string, ttlMs: number): Promise<unknown> {
  const cacheKey = endpointPath;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`${UPSTREAM_BASE}${endpointPath}`, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'DevTube/1.0',
      },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Upstream ${res.status}: ${text.slice(0, 200)}`);
    }
    const json = await res.json();
    setCached(cacheKey, json, ttlMs);
    return json;
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/yt/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
      if (!q) {
        return res.status(400).json({ error: 'Missing search query' });
      }
      const maxRaw = Number(req.query.max) || 12;
      const max = Math.min(Math.max(maxRaw, 1), 25);
      const includeStreams = req.query.include_streams === 'true' ? 'true' : 'false';
      const data = await fetchUpstream(
        `/search?q=${encodeURIComponent(q)}&max=${max}&include_streams=${includeStreams}`,
        5 * 60 * 1000
      );
      res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Search failed';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/yt/video', async (req, res) => {
    try {
      const rawId = typeof req.query.id === 'string' ? req.query.id : '';
      const videoId = extractVideoId(rawId);
      if (!videoId) {
        return res.status(400).json({ error: 'Invalid YouTube video ID or URL' });
      }
      const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const data = await fetchUpstream(`/yt?dl=${encodeURIComponent(watchUrl)}`, 8 * 60 * 1000);
      res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load video';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/yt/related', async (req, res) => {
    try {
      const rawId = typeof req.query.id === 'string' ? req.query.id : '';
      const videoId = extractVideoId(rawId);
      if (!videoId) {
        return res.status(400).json({ error: 'Invalid video ID' });
      }
      const maxRaw = Number(req.query.max) || 12;
      const max = Math.min(Math.max(maxRaw, 1), 20);
      const data = await fetchUpstream(`/related?id=${encodeURIComponent(videoId)}&max=${max}`, 5 * 60 * 1000);
      res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load related videos';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/yt/comments', async (req, res) => {
    try {
      const rawId = typeof req.query.id === 'string' ? req.query.id : '';
      const videoId = extractVideoId(rawId);
      if (!videoId) {
        return res.status(400).json({ error: 'Invalid video ID' });
      }
      const maxRaw = Number(req.query.max) || 25;
      const max = Math.min(Math.max(maxRaw, 1), 50);
      const data = await fetchUpstream(`/comments?id=${encodeURIComponent(videoId)}&max=${max}`, 3 * 60 * 1000);
      res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load comments';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/yt/channel', async (req, res) => {
    try {
      const channelId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
      if (!CHANNEL_ID_RE.test(channelId)) {
        return res.status(400).json({ error: 'Invalid channel ID' });
      }
      const data = await fetchUpstream(`/channel?id=${encodeURIComponent(channelId)}`, 15 * 60 * 1000);
      res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load channel';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/yt/playlist', async (req, res) => {
    try {
      const rawId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
      let playlistId = rawId;
      if (rawId.includes('list=')) {
        try {
          const parsed = new URL(rawId);
          playlistId = parsed.searchParams.get('list') || '';
        } catch {
          playlistId = '';
        }
      }
      if (!PLAYLIST_ID_RE.test(playlistId)) {
        return res.status(400).json({ error: 'Invalid playlist ID' });
      }
      const includeStreams = req.query.include_streams === 'true' ? 'true' : 'false';
      const data = await fetchUpstream(
        `/playlist?id=${encodeURIComponent(playlistId)}&include_streams=${includeStreams}`,
        5 * 60 * 1000
      );
      res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load playlist';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/yt/batch', async (req, res) => {
    try {
      const rawIds = typeof req.query.ids === 'string' ? req.query.ids : '';
      const validIds = rawIds
        .split(',')
        .map((s) => s.trim())
        .filter((s) => VIDEO_ID_RE.test(s))
        .slice(0, 15);
      if (validIds.length === 0) {
        return res.json({ total: 0, videos: [] });
      }
      const data = await fetchUpstream(`/batch?ids=${encodeURIComponent(validIds.join(','))}`, 5 * 60 * 1000);
      res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Batch request failed';
      res.status(502).json({ error: message });
    }
  });

  // Secure Range-capable video stream proxy fallback for browsers where direct googlevideo IP checks fail
  app.get('/api/stream', async (req, res) => {
    try {
      const rawId = typeof req.query.id === 'string' ? req.query.id : '';
      const videoId = extractVideoId(rawId);
      if (!videoId) {
        return res.status(400).json({ error: 'Invalid video ID' });
      }
      const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const videoData = (await fetchUpstream(`/yt?dl=${encodeURIComponent(watchUrl)}`, 8 * 60 * 1000)) as {
        direct_stream?: { url?: string };
      };
      const streamUrl = videoData?.direct_stream?.url;
      if (!streamUrl || !isAllowedStreamUrl(streamUrl)) {
        return res.status(404).json({ error: 'Direct stream unavailable for this video' });
      }

      const headers: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0',
      };
      if (typeof req.headers.range === 'string') {
        headers.Range = req.headers.range;
      }

      const upstreamRes = await fetch(streamUrl, {
        headers,
        redirect: 'follow',
      });

      if (!upstreamRes.ok && upstreamRes.status !== 206) {
        return res.status(upstreamRes.status).end();
      }

      res.status(upstreamRes.status);
      const forwardHeaders = ['content-type', 'content-length', 'content-range', 'accept-ranges'];
      for (const h of forwardHeaders) {
        const val = upstreamRes.headers.get(h);
        if (val) res.setHeader(h, val);
      }
      res.setHeader('Cache-Control', 'public, max-age=300');

      if (!upstreamRes.body) {
        return res.end();
      }
      const nodeStream = Readable.fromWeb(upstreamRes.body as unknown as import('stream/web').ReadableStream);
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502);
        res.end();
      });
      nodeStream.pipe(res);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Stream proxy error';
      if (!res.headersSent) {
        res.status(502).json({ error: message });
      }
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DevTube server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
