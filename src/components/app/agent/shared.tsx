import React from 'react';
import { AgentConfig } from './agentData';
import { NavCategory, SubCategory } from '../../../types';

export interface TabProps {
  cfg: AgentConfig;
  setCfg: (next: AgentConfig | ((prev: AgentConfig) => AgentConfig)) => void;
  onNavigate: (category: NavCategory, sub?: SubCategory) => void;
  onNotify?: (title: string, desc: string) => void;
}

export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      className={`nx-toggle ${on ? 'on' : ''} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      onClick={() => onChange(!on)}
    />
  );
}

export function Card({ title, sub, action, children, className = '' }: { title?: string; sub?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`nx-panel nx-pad ${className}`}>
      {title && (
        <div className="nx-sectionhead">
          <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** One question with a quiet set of choices. */
export function Choice<T extends string>({ label, hint, options, value, onChange }: { label: string; hint?: string; options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="nx-field">
      <label>{label}{hint && <span> · {hint}</span>}</label>
      <div className="flex flex-wrap gap-[7px]" role="group" aria-label={label}>
        {options.map(o => (
          <button key={o} type="button" aria-pressed={value === o} className={`nx-chip ${value === o ? 'active' : ''}`} onClick={() => onChange(o)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

export const channelDot = (status: string) => (status === 'Connected' ? 'bg-ok' : status === 'Setup Required' ? 'bg-warn' : 'bg-ink-3');
