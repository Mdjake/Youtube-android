/**
 * Audio guard.
 *
 * Problem: WebView kabhi kabhi video ko bina wajah mute kar deta hai —
 * khaas kar app background se wapas aane pe, ya agla video autoplay hone pe.
 * Mute element pe baithta hai, kahin save nahi hota. App restart karne pe
 * element naya banta hai, isliye sound wapas aa jaata hai.
 *
 * Ye guard `play` hote waqt check karta hai:
 *   - user ne khud mute kiya? (dataset.userMuted === 'true')  -> chhedo mat
 *   - warna system ne chup karaya hai                        -> sound on kar do
 */

export function installAudioGuard() {
  const fix = (el: HTMLVideoElement) => {
    if (el.dataset.userMuted === 'true') return;
    if (el.muted) el.muted = false;
    if (el.volume === 0) el.volume = 1;
  };

  const handler = (event: Event) => {
    const target = event.target as HTMLElement | null;
    if (!target || target.tagName !== 'VIDEO') return;
    fix(target as HTMLVideoElement);
  };

  document.addEventListener('play', handler, true);
  document.addEventListener('playing', handler, true);
}

/** UI se mute/unmute hone pe bulao — taaki guard user ki marzi na badle. */
export function markUserMuted(el: HTMLVideoElement | null, muted: boolean) {
  if (!el) return;
  el.dataset.userMuted = muted ? 'true' : 'false';
}
