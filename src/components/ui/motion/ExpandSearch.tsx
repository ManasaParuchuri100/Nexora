import React, { useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

interface ExpandSearchProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  /** Width of the open field in pixels. */
  width?: number;
  className?: string;
}

/**
 * A search icon that unrolls into a field. The field grows to the right, so whatever sits beside
 * it slides aside. It stays open while it holds text and folds away when empty and unfocused.
 */
export function ExpandSearch({ value, onChange, label, placeholder, width = 240, className = '' }: ExpandSearchProps) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const expanded = open || value.length > 0;

  return (
    <div className={`nx-xsearch ${expanded ? 'open' : ''} ${className}`} style={{ ['--xs-w' as string]: `${width}px` }}>
      <button
        type="button"
        className="nx-xsearch-btn"
        aria-label={label}
        aria-expanded={expanded}
        tabIndex={expanded ? -1 : 0}
        onClick={() => { setOpen(true); window.setTimeout(() => input.current?.focus(), 30); }}
      >
        <Search className="w-4 h-4" />
      </button>
      <input
        ref={input}
        type="text"
        aria-label={label}
        placeholder={placeholder ?? label}
        value={value}
        tabIndex={expanded ? 0 : -1}
        onChange={e => onChange(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={e => { if (e.key === 'Escape') { onChange(''); setOpen(false); input.current?.blur(); } }}
      />
      {value && (
        <button type="button" className="nx-xsearch-clear" aria-label="Clear search" onMouseDown={e => e.preventDefault()} onClick={() => { onChange(''); input.current?.focus(); }}>
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
