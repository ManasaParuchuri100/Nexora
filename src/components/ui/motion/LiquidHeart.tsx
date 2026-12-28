import React, { useId, useState } from 'react';

const HEART = 'M12 21.2c-.3 0-.6-.1-.8-.3C6.2 16.9 2.4 13.6 2.4 9.3 2.4 6.4 4.6 4.2 7.4 4.2c1.7 0 3.4.9 4.6 2.4 1.2-1.5 2.9-2.4 4.6-2.4 2.8 0 5 2.2 5 5.1 0 4.3-3.8 7.6-8.8 11.6-.2.2-.5.3-.8.3z';

interface LiquidHeartProps {
  on: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name, for example "Save this ad". */
  label: string;
  className?: string;
}

/**
 * A heart that fills like a glass when switched on: the level rises, the surface sloshes from
 * side to side, then it settles flat. Only transforms animate.
 */
export function LiquidHeart({ on, onChange, label, className = '' }: LiquidHeartProps) {
  const uid = useId().replace(/:/g, '');
  const [touched, setTouched] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      className={`nx-heart ${on ? 'on' : ''} ${touched ? 'touched' : ''} ${className}`}
      onClick={() => { setTouched(true); onChange(!on); }}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
        <defs><clipPath id={`h${uid}`}><path d={HEART} /></clipPath></defs>
        <g clipPath={`url(#h${uid})`}>
          <g className="nx-heart-liquid">
            <rect className="nx-heart-body" x="-24" y="1.2" width="72" height="46" />
            <g className="nx-heart-amp">
              <path className="nx-heart-wave" d="M-24 0 Q-18 -2.2 -12 0 T0 0 T12 0 T24 0 T36 0 T48 0 V3 H-24 Z" />
            </g>
          </g>
        </g>
        <path d={HEART} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
