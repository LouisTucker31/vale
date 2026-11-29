import { registerSW } from 'virtual:pwa-register';

type Listener = (msg: string) => void;
let notify: Listener = () => {};
export const onSwMessage = (fn: Listener) => { notify = fn; };

const JUST_UPDATED = 'wx:just-updated';

/**
 * Registers the service worker and keeps the app current:
 *  - checks GitHub Pages for a new build on launch, every 30 min, when the app returns to the
 *    foreground, and when the connection comes back
 *  - a new build activates straight away (skipWaiting), replaces the old cache, and the app reloads
 */
export function setupServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  if (sessionStorage.getItem(JUST_UPDATED)) {
    sessionStorage.removeItem(JUST_UPDATED);
    setTimeout(() => notify('Updated to the latest version'), 600);
  }

  // Only an update (not the very first install) swaps an existing controller
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', () => sessionStorage.setItem(JUST_UPDATED, '1'));
  }

  registerSW({
    immediate: true,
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
