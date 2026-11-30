import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/cormorant-garamond/latin-300.css';
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import './styles.css';
import App from './App';
import { setupServiceWorker } from './sw';

// True full-screen height for iOS home-screen apps (fixes the strip at the bottom)
let lastH = 0;
function setAppHeight() {
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone)').matches;
  const portrait = window.innerHeight >= window.innerWidth;
  const h = standalone && portrait ? Math.max(window.innerHeight, screen.height) : window.innerHeight;
  if (h !== lastH) { lastH = h; document.documentElement.style.setProperty('--app-h', `${h}px`); } // avoid relayout when unchanged (e.g. keyboard)
}
setAppHeight();
window.addEventListener('resize', setAppHeight);
window.addEventListener('orientationchange', setAppHeight);

// Block pinch / double-tap zoom (iOS ignores user-scalable=no in some contexts)
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Tell the boot script in index.html the app started (and clear its one-shot repair flag)
(window as Window & { __VALE_BOOTED__?: boolean }).__VALE_BOOTED__ = true;
sessionStorage.removeItem('vale-heal');
if (location.search.includes('r=')) history.replaceState(null, '', location.pathname);

setupServiceWorker();
