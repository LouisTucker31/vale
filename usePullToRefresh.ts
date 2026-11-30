import { useEffect, useRef } from 'react';
import { haptic } from './haptics';

const TRIGGER = 70;   // px of pull needed to refresh
const HOLD = 56;      // where the content rests while refreshing
const MAX = 130;

/**
 * Native-feeling pull-to-refresh. Moves the content with direct style writes on each animation
 * frame (no React re-renders) and blocks iOS's own rubber-band at the top so the two never fight.
 */
export function usePullToRefresh(onRefresh: () => Promise<unknown> | void, deps: unknown[] = []) {
  const scrollRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;

  useEffect(() => {
    const scroller = scrollRef.current, content = contentRef.current, ind = indicatorRef.current;
    if (!scroller || !content || !ind) return;
    let startX = 0, startY = 0, pull = 0, tracking = false, pulling = false, busy = false, armed = false, raf = 0;
    const spinner = ind.firstElementChild as HTMLElement | null;

    const paint = () => {
      raf = 0;
      content.style.transform = pull ? `translate3d(0, ${pull}px, 0)` : '';
      ind.style.opacity = String(Math.min(1, pull / TRIGGER));
      ind.style.transform = `translate3d(-50%, ${Math.min(pull, HOLD) - 36}px, 0) scale(${0.6 + 0.4 * Math.min(1, pull / TRIGGER)})`;
      if (spinner && !busy) spinner.style.transform = `rotate(${pull * 3}deg)`;
    };
    const animateTo = (to: number) => {
      content.style.transition = ind.style.transition = 'transform 0.35s cubic-bezier(0.2, 0.9, 0.25, 1), opacity 0.3s ease';
      pull = to;
      paint();
      window.setTimeout(() => { content.style.transition = ind.style.transition = ''; }, 380);
    };

    const onStart = (e: TouchEvent) => {
      if (busy || scroller.scrollTop > 0) { tracking = false; return; }
      tracking = true; pulling = false; armed = false;
      startX = e.touches[0].clientX; startY = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (!pulling) {
        if (dy > 4 && dy > Math.abs(dx) && scroller.scrollTop <= 0) {
          pulling = true;
          content.style.transition = ind.style.transition = 'none';
        } else if (Math.abs(dx) > 8 || dy < -4) { tracking = false; return; }
        else return;
      }
      if (e.cancelable) e.preventDefault();
      // rubber-band resistance, like iOS
      pull = Math.min(MAX, MAX * (1 - Math.exp(-Math.max(0, dy) / 220)));
      if (!armed && pull >= TRIGGER) { armed = true; haptic(); }
      else if (armed && pull < TRIGGER) armed = false;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const onEnd = async () => {
      if (!tracking) return;
      tracking = false;
      if (!pulling) return;
      pulling = false;
      cancelAnimationFrame(raf); raf = 0;
      if (pull >= TRIGGER) {
        busy = true;
        ind.classList.add('is-busy');
        animateTo(HOLD);
        try { await refreshRef.current(); } catch { /* shown elsewhere */ }
        await new Promise((r) => setTimeout(r, 350));
        ind.classList.remove('is-busy');
        busy = false;
      }
      animateTo(0);
    };

    scroller.addEventListener('touchstart', onStart, { passive: true });
    scroller.addEventListener('touchmove', onMove, { passive: false });
    scroller.addEventListener('touchend', onEnd);
    scroller.addEventListener('touchcancel', onEnd);
    return () => {
      scroller.removeEventListener('touchstart', onStart);
      scroller.removeEventListener('touchmove', onMove);
      scroller.removeEventListener('touchend', onEnd);
      scroller.removeEventListener('touchcancel', onEnd);
      cancelAnimationFrame(raf);
    };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  return { scrollRef, contentRef, indicatorRef };
}
