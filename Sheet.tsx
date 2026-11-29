import { useEffect, useRef, useState, type ReactNode } from 'react';

interface Props {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  tall?: boolean;
}

/** iOS-style bottom sheet: tap backdrop or drag the grabber down to dismiss. */
export function Sheet({ open, onClose, title, children, tall }: Props) {
  const [mounted, setMounted] = useState(open);
  const [dragY, setDragY] = useState(0);
  const start = useRef<number | null>(null);

  useEffect(() => {
    if (open) setMounted(true);
    else {
      const t = setTimeout(() => setMounted(false), 320);
      return () => clearTimeout(t);
    }
  }, [open]);

  if (!mounted) return null;

  const onDown = (e: React.PointerEvent) => {
    start.current = e.clientY;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (start.current == null) return;
    setDragY(Math.max(0, e.clientY - start.current));
  };
  const onUp = () => {
    if (start.current == null) return;
    start.current = null;
    if (dragY > 110) onClose();
    setDragY(0);
  };

  return (
    <div className={`sheet-root ${open ? 'is-open' : ''}`}>
      <div className="sheet-backdrop" onClick={onClose} />
      <div
        className={`sheet ${tall ? 'sheet--tall' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={dragY ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}
      >
        <div className="sheet__grab" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <span />
          {title && <h2>{title}</h2>}
        </div>
        <div className="sheet__body">{children}</div>
      </div>
    </div>
  );
}
