import React, { useState } from 'react';

interface ToggleProps {
  on: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Switch whose knob squashes while pressed, stretches as it slides, then lands round.
 * The motion is CSS only (transform), and starts after the first interaction so a switch that
 * renders already on does not animate on load.
 */
export function Toggle({ on, onChange, label, disabled, className = '' }: ToggleProps) {
  const [touched, setTouched] = useState(false);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      className={`nx-toggle ${on ? 'on' : ''} ${touched ? 'touched' : ''} ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
      onClick={() => { setTouched(true); onChange(!on); }}
    />
  );
}
