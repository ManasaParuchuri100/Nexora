import React, { useRef } from 'react';

export interface TabItem<T extends string = string> {
  id: T;
  label: React.ReactNode;
  count?: number;
  /** Small icon shown before the label. */
  icon?: React.ReactNode;
  /** Use "warn" for a count that needs attention. */
  countTone?: 'default' | 'warn';
  /** Extra controls shown right after the tab, for example rename and delete on a saved view. */
  after?: React.ReactNode;
  /** Replaces the tab while it is being edited. */
  editing?: React.ReactNode;
}

export interface TabsProps<T extends string = string> {
  tabs: Array<TabItem<T>>;
  /** The selected tab. Pass null when none of them is selected. */
  value: T | null;
  onChange: (id: T) => void;
  /** Prefix used to link each tab to its panel (aria-controls / aria-labelledby). */
  idPrefix?: string;
  label?: string;
  className?: string;
  /** "sm" fits narrow panels. */
  size?: 'md' | 'sm';
  /** Show counts as plain numbers instead of badges. Use it when a list has many tabs. */
  plainCounts?: boolean;
  /** Set false when the tabs switch a view but there is no separate panel to link to. */
  panels?: boolean;
}

/**
 * The one tab control for the whole app. Every tab list uses the same pill, the same count badge and the same
 * glide between tabs, which MotionEnhancers adds to any element with role="tablist".
 * Arrow keys, Home and End move between tabs.
 */
export function Tabs<T extends string = string>({
  tabs,
  value,
  onChange,
  idPrefix = 'tabs',
  label = 'Sections',
  className = '',
  size = 'md',
  plainCounts = false,
  panels = true,
}: TabsProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasSelected = tabs.some(t => t.id === value);
  const firstTab = tabs.findIndex(t => !t.editing);

  const move = (from: number, delta: number | 'start' | 'end') => {
    const n = tabs.length;
    const step = delta === 'start' || delta === 'end' ? 0 : delta;
    let next = delta === 'start' ? 0 : delta === 'end' ? n - 1 : (from + step + n) % n;
    // Skip a tab that is being renamed.
    for (let guard = 0; guard < n && tabs[next].editing; guard++) next = (next + (step || (delta === 'end' ? -1 : 1)) + n) % n;
    if (tabs[next].editing) return;
    onChange(tabs[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div role="tablist" aria-label={label} className={`nx-tabs ${size === 'sm' ? 'nx-tabs-sm' : ''} ${plainCounts ? 'nx-tabs-plain' : ''} ${className}`}>
      {tabs.map((t, i) => {
        if (t.editing) return <React.Fragment key={t.id}>{t.editing}</React.Fragment>;
        const selected = t.id === value;
        return (
          <React.Fragment key={t.id}>
            <button
              ref={el => { refs.current[i] = el; }}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${t.id}`}
              aria-selected={selected}
              aria-controls={panels ? `${idPrefix}-panel-${t.id}` : undefined}
              tabIndex={selected || (!hasSelected && i === firstTab) ? 0 : -1}
              className={`nx-tab ${selected ? 'active' : ''}`}
              onClick={() => onChange(t.id)}
              onKeyDown={e => {
                if (e.key === 'ArrowRight') { e.preventDefault(); move(i, 1); }
                else if (e.key === 'ArrowLeft') { e.preventDefault(); move(i, -1); }
                else if (e.key === 'Home') { e.preventDefault(); move(i, 'start'); }
                else if (e.key === 'End') { e.preventDefault(); move(i, 'end'); }
              }}
            >
              {t.icon}
              <span>{t.label}</span>
              {typeof t.count === 'number' && (
                <span className={`nx-tab-count ${t.countTone === 'warn' ? 'warn' : ''}`}>{t.count}</span>
              )}
            </button>
            {t.after}
          </React.Fragment>
        );
      })}
    </div>
  );
}

/** Wrap the content of the selected tab so it is linked to its tab button. */
export function TabPanel({ idPrefix = 'tabs', id, children }: { idPrefix?: string; id: string; children: React.ReactNode }) {
  return (
    <div role="tabpanel" id={`${idPrefix}-panel-${id}`} aria-labelledby={`${idPrefix}-tab-${id}`} tabIndex={0} className="focus-visible:outline-none">
      {children}
    </div>
  );
}
