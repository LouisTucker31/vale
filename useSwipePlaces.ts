import { useEffect, useRef } from 'react';
import { haptic } from './haptics';

/**
 * Swipe left/right on the home screen to move between saved places.
 * Only the temperature block follows your finger, slides off, and the next place's slides in from the other side.
 * The header, dots and forecast lists stay put (they fade to the new place) and the sky cross-fades.
 * All movement is written straight to the element's style (no React re-render per frame).
 */
export function useSwipePlaces(
  scrollRef: React.RefObject<HTMLElement>,
  contentRef: React.RefObject<HTMLDivElement>,
  count: number,
  onSwipe: (dir: 1 | -1) => void,
  ready: boolean // re-attach once the forecast screen (and its elements) exist
) {
  const swipeRef = useRef(onSwipe);
  swipeRef.current = onSwipe;
  const countRef = useRef(count);
  countRef.current = count;

  useEffect(() => {
    const scroller = scrollRef.current, el = contentRef.current;
    if (!scroller || !el) return;
    let x0 = 0, y0 = 0, dx = 0, tracking = false, horizontal = false, raf = 0, busy = false;
    const width = () => scroller.clientWidth || 390;

    const paint = () => {
      raf = 0;
      el.style.transform = dx ? `translate3d(${dx}px, 0, 0)` : '';
      el.style.opacity = dx ? String(1 - Math.min(0.7, Math.abs(dx) / (width() * 0.6))) : '';
    };
    const set = (x: number, opacity: number | null, ms: number) => {
      el.style.transition = ms ? `transform ${ms}ms cubic-bezier(0.25, 0.8, 0.25, 1), opacity ${ms}ms ease` : 'none';
      el.style.transform = x ? `translate3d(${x}px, 0, 0)` : '';
      el.style.opacity = opacity == null ? '' : String(opacity);
    };

    const onStart = (e: TouchEvent) => {
      if (busy || (e.target as HTMLElement).closest('.hourly__track')) { tracking = false; return; }
      tracking = true; horizontal = false; dx = 0;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
      if (!horizontal) {
        if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.3) { horizontal = true; el.style.transition = 'none'; }
        else if (Math.abs(my) > 10) { tracking = false; return; }
        else return;
      }
      if (e.cancelable) e.preventDefault();
      // only one place saved: resist, like hitting the edge of a page
      dx = countRef.current > 1 ? mx : mx * 0.25;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const onEnd = () => {
      if (!tracking) return;
      tracking = false;
      if (!horizontal) return;
      cancelAnimationFrame(raf); raf = 0;
      const w = width();
      if (countRef.current > 1 && Math.abs(dx) > w * 0.22) {
        const dir: 1 | -1 = dx < 0 ? 1 : -1;
        busy = true;
        haptic();
        set(-dir * w * 0.6, 0, 200);                       // slide current place off
        window.setTimeout(() => {
          swipeRef.current(dir);                            // switch place (cached forecast shows instantly)
          set(dir * w * 0.45, 0, 0);                        // park the new place just off the other side
          requestAnimationFrame(() => requestAnimationFrame(() => {
            set(0, 1, 340);                                 // and glide it in
            window.setTimeout(() => { set(0, null, 0); el.style.transition = ''; busy = false; }, 360);
          }));
        }, 200);
      } else {
        set(0, null, 260);                                  // not far enough: spring back
        window.setTimeout(() => { el.style.transition = ''; }, 280);
      }
      dx = 0;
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
  }, [scrollRef, contentRef, ready]);
}
