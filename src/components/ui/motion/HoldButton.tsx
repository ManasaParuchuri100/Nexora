import React, { useCallback, useEffect, useRef, useState } from 'react';

interface HoldButtonProps {
  onConfirm: () => void;
  children: React.ReactNode;
  /** Hold time in milliseconds. */
  holdMs?: number;
  className?: string;
  disabled?: boolean;
  id?: string;
}

/**
 * Press and hold to confirm. A fill grows across the button while it is held; let go early and it
 * drains back. Space and Enter work the same way, so it is usable from the keyboard.
 */
export function HoldButton({ onConfirm, children, holdMs = 900, className = '', disabled, id }: HoldButtonProps) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | null>(null);
  const done = useRef(false);

  const stop = useCallback(() => {
    if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null; }
    setHolding(false);
  }, []);

  const start = useCallback(() => {
    if (disabled || timer.current !== null) return;
    done.current = false;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      done.current = true;
      setHolding(false);
      onConfirm();
    }, holdMs);
  }, [disabled, holdMs, onConfirm]);

  useEffect(() => stop, [stop]);

  return (
    <button
      type="button"
      id={id}
      disabled={disabled}
      className={`nx-btn nx-hold ${holding ? 'is-holding' : ''} ${className}`}
      style={{ ['--hold-ms' as string]: `${holdMs}ms` }}
      title="Press and hold to confirm"
      onPointerDown={e => { if (e.button === 0) { e.currentTarget.setPointerCapture?.(e.pointerId); start(); } }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onContextMenu={e => e.preventDefault()}
      onKeyDown={e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') stop(); }}
      onBlur={stop}
    >
      <span className="nx-hold-fill" aria-hidden="true" />
      <span className="nx-hold-label">{children}</span>
    </button>
  );
}
