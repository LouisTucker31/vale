import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft } from './Icons';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  backLabel?: string;
  children: ReactNode;
  footer?: ReactNode; // pinned to the bottom of the page
  side?: 'left' | 'right'; // which edge it slides in from
}

/** Full-screen pushed page (iOS navigation style). Back button or swipe right to return. */
export function Page({ open, onClose, title, backLabel = 'Back', children, footer, side = 'right' }: Props) {
  const dir = side === 'left' ? -1 : 1;
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const [dragX, setDragX] = useState(0);
  const start = useRef<{ x: number; y: number; axis: 'x' | 'y' | null } | null>(null);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const r = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(r);
    }
    setShown(false);
    const t = setTimeout(() => setMounted(false), 340);
    return () => clearTimeout(t);
  }, [open]);

  if (!mounted) return null;

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    start.current = { x: t.clientX, y: t.clientY, axis: null };
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const s = start.current;
    if (!s) return;
    const t = e.touches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (!s.axis && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) s.axis = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'y';
    if (s.axis === 'x') setDragX(dir > 0 ? Math.max(0, dx) : Math.min(0, dx));
  };
  const onTouchEnd = () => {
    const close = Math.abs(dragX) > 90;
    start.current = null;
    setDragX(0);
    if (close) onClose();
  };

  return (
    <div className={`page-root page-root--${side} ${shown ? 'is-open' : ''}`}>
      <div className="page-scrim" style={dragX ? { opacity: Math.max(0, 1 - Math.abs(dragX) / 300), transition: 'none' } : undefined} />
      <section
        className="page"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={dragX ? { transform: `translateX(${dragX}px)`, transition: 'none' } : undefined}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <header className="page__bar">
          {side === 'left' ? (
            <button className="page__back page__back--right" onClick={onClose}>{backLabel}<span className="flip"><ChevronLeft /></span></button>
          ) : (
            <button className="page__back" onClick={onClose}><ChevronLeft />{backLabel}</button>
          )}
        </header>
        <div className="page__scroll">
          <h1 className="page__title">{title}</h1>
          <div className="page__body">{children}</div>
          {footer && <footer className="page__foot">{footer}</footer>}
        </div>
      </section>
    </div>
  );
}
