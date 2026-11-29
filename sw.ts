import { registerSW } from 'virtual:pwa-register';

type Listener = (msg: string) => void;
let notify: Listener = () => {};
export const onSwMessage = (fn: Listener) => { notify = fn; };

const JUST_UPDATED = 'wx:just-updated';

/**
 * Registers the service worker and keeps the app cache current:
 *  - checks GitHub Pages for a new build on launch, every 30 min, and whenever the app comes back to the foreground
 *  - a new build installs, replaces the old cache and the app reloads itself (autoUpdate)
 */
export function setupServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  if (sessionStorage.getItem(JUST_UPDATED)) {
    sessionStorage.removeItem(JUST_UPDATED);
    setTimeout(() => notify('Updated to the latest version'), 600);
  }

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      sessionStorage.setItem(JUST_UPDATED, '1');
      updateSW(true);
    },
    onOfflineReady() {
      notify('Ready to work offline');
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => { if (navigator.onLine) reg.update().catch(() => {}); };
      setInterval(check, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      window.addEventListener('online', check);
    }
  });
}
