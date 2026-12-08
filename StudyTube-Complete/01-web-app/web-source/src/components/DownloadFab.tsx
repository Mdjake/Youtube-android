import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';

declare global {
  interface Window {
    StudyTube?: {
      download: (videoId: string, url: string, title: string) => void;
      isAvailable: () => boolean;
    };
    __stDownloadProgress?: (
      videoId: string,
      pct: number,
      status: string,
      message: string
    ) => void;
  }
}

type Phase = 'idle' | 'start' | 'progress' | 'done' | 'error';

/**
 * Jab koi video chal raha ho, ye button usko gallery mein save karta hai.
 * Download asli Android code karta hai (DownloadBridge.java) — WebView se nahi.
 */
export function DownloadFab() {
  const { activeVideo } = useApp();
  const [phase, setPhase] = useState<Phase>('idle');
  const [pct, setPct] = useState(0);
  const [msg, setMsg] = useState('');
  const [dismissed, setDismissed] = useState(false);

  const videoId = activeVideo?.video_id;
  const streamUrl = activeVideo?.direct_stream?.url;

  useEffect(() => {
    window.__stDownloadProgress = (id, p, status, message) => {
      if (id !== videoId) return;
      setPct(p);
      setMsg(message);
      setPhase(status as Phase);
      if (status === 'done' || status === 'error') {
        setTimeout(() => setPhase('idle'), 4000);
      }
    };
    return () => {
      delete window.__stDownloadProgress;
    };
  }, [videoId]);

  useEffect(() => {
    setPhase('idle');
    setPct(0);
    setDismissed(false);
  }, [videoId]);

  if (!videoId || dismissed) return null;

  const nativeAvailable = typeof window.StudyTube?.download === 'function';
  const busy = phase === 'start' || phase === 'progress';

  const start = () => {
    if (!streamUrl) return;
    if (nativeAvailable) {
      window.StudyTube!.download(videoId, streamUrl, activeVideo?.title ?? '');
      setPhase('start');
      setPct(0);
      setMsg('Shuru kar rahe hain...');
    } else {
      // browser mein test kar rahe ho to seedha link kholo
      window.open(streamUrl, '_blank');
    }
  };

  const label =
    phase === 'done'
      ? 'Gallery mein save'
      : phase === 'error'
        ? 'Fail hua'
        : busy
          ? pct >= 0
            ? `${pct}%`
            : '...'
          : 'Download';

  return (
    <div className="fixed right-4 bottom-24 md:bottom-6 z-40 flex flex-col items-end gap-2">
      {busy && msg && (
        <div className="max-w-[220px] text-[11px] px-3 py-1.5 rounded-lg bg-black/85 text-white/80 border border-white/10">
          {msg}
        </div>
      )}
      {phase === 'error' && msg && (
        <div className="max-w-[220px] text-[11px] px-3 py-1.5 rounded-lg bg-red-500/15 text-red-300 border border-red-500/30">
          {msg}
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Download button hatao"
          className="w-8 h-8 rounded-full bg-black/75 border border-white/15 text-white/70 flex items-center justify-center shadow-lg active:scale-95"
        >
          <svg
            viewBox="0 0 24 24"
            className="w-3.5 h-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={start}
          disabled={busy || !streamUrl}
          title={streamUrl ? 'Gallery mein download karo' : 'Stream link abhi nahi hai'}
          className={`flex items-center gap-2 pl-3 pr-4 py-3 rounded-full text-white text-xs font-semibold shadow-xl transition active:scale-95 ${
            phase === 'done'
              ? 'bg-emerald-600'
              : phase === 'error'
                ? 'bg-red-600'
                : 'bg-[#ff0033]'
          } disabled:opacity-50`}
        >
          {busy ? (
            <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
          ) : (
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
              <path d="M12 3v10.5l3.5-3.5 1.4 1.4L12 17.3 7.1 11.4 8.5 10 12 13.5V3zM5 19h14v2H5z" />
            </svg>
          )}
          <span>{label}</span>
        </button>
      </div>
    </div>
  );
}
