import React, { useEffect, useRef } from 'react';

interface MagneticButtonProps {
  /** How far the button follows the cursor, as a share of the distance. */
  pull?: number;
  className?: string;
  children?: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  id?: string;
  title?: string;
}

/**
 * The button leans toward the cursor and the label leans a little further. It only reacts to a
 * fine pointer, and not when the person prefers reduced motion.
 */
export function MagneticButton({ pull = 0.28, className = '', children, onClick, disabled, id, title }: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let near = false;
    const reach = 70;
    const move = (ev: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dx = ev.clientX - cx;
        const dy = ev.clientY - cy;
        const inside = Math.abs(dx) < r.width / 2 + reach && Math.abs(dy) < r.height / 2 + reach;
        if (inside) {
          near = true;
          el.dataset.magnet = 'on';
          el.style.setProperty('--mx', `${(dx * pull).toFixed(2)}px`);
          el.style.setProperty('--my', `${(dy * pull).toFixed(2)}px`);
        } else if (near) {
          near = false;
          el.dataset.magnet = 'off';
          el.style.setProperty('--mx', '0px');
          el.style.setProperty('--my', '0px');
        }
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(frame); };
  }, [pull]);

  return (
    <button ref={ref} type="button" id={id} title={title} disabled={disabled} onClick={onClick} className={`nx-btn nx-magnetic ${className}`}>
      <span className="nx-magnetic-label">{children}</span>
    </button>
  );
}
