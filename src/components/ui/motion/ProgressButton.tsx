import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';

interface ProgressButtonProps {
  /** Runs when the bar completes. */
  onRun: () => void;
  children: React.ReactNode;
  /** Label shown briefly once finished. */
  doneLabel?: string;
  /** Length of the progress bar. */
  durationMs?: number;
  className?: string;
  disabled?: boolean;
}

/**
 * The button squeezes into a thin bar, the bar fills, then it turns back into the button.
 * A wrapper holds the original size so nothing around it moves.
 */
export function ProgressButton({ onRun, children, doneLabel = 'Done', durationMs = 1100, className = '', disabled }: ProgressButtonProps) {
  const [phase, setPhase] = useState<'idle' | 'run' | 'done'>('idle');
  const wrap = useRef<HTMLSpanElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => () => { timers.current.forEach(window.clearTimeout); }, []);

  const click = () => {
    if (phase !== 'idle' || disabled) return;
    const w = wrap.current;
    if (w) { w.style.width = `${w.offsetWidth}px`; w.style.height = `${w.offsetHeight}px`; }
    setPhase('run');
    timers.current.push(window.setTimeout(() => {
      setPhase('done');
      onRun();
      timers.current.push(window.setTimeout(() => {
        setPhase('idle');
        if (wrap.current) { wrap.current.style.width = ''; wrap.current.style.height = ''; }
      }, 1100));
    }, durationMs));
  };

  return (
    <span ref={wrap} className="nx-prog-wrap">
      <button
        type="button"
        className={`nx-btn nx-progbtn ${phase === 'run' ? 'is-bar' : ''} ${phase === 'done' ? 'is-done' : ''} ${className}`}
        style={{ ['--prog-ms' as string]: `${durationMs}ms` }}
        aria-busy={phase === 'run' || undefined}
        aria-live="polite"
        disabled={disabled}
        onClick={click}
      >
        <span className="nx-progbtn-fill" aria-hidden="true" />
        <span className="nx-progbtn-label">{phase === 'done' ? (<><Check className="w-3.5 h-3.5" />{doneLabel}</>) : children}</span>
      </button>
    </span>
  );
}
