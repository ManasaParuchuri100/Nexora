import React from 'react';
import { SubCategory } from '../../types';

export type ContentTab = 'create' | 'schedule' | 'library';

export const contentTabFor = (sub: SubCategory): ContentTab => {
  if (sub === 'library' || sub === 'content-library' || sub === 'generated-assets') return 'library';
  if (sub === 'create' || sub === 'ai-content') return 'create';
  return 'schedule';
};

const TAB_TARGET: Record<ContentTab, SubCategory> = {
  create: 'create',
  schedule: 'calendar',
  library: 'library',
};

/** The three local tabs of the Content destination: Create, Schedule and Library. */
export default function ContentTabs({
  active,
  onNavigate,
  libraryCount,
}: {
  active: ContentTab;
  onNavigate: (sub: SubCategory) => void;
  libraryCount?: number;
}) {
  const tabs: Array<{ id: ContentTab; label: string; count?: number }> = [
    { id: 'create', label: 'Create' },
    { id: 'schedule', label: 'Schedule' },
    { id: 'library', label: 'Library', count: libraryCount },
  ];
  return (
    <div className="flex items-center gap-7 border-b border-line-subtle" role="tablist" aria-label="Content sections">
      {tabs.map(t => {
        const on = active === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`content-tab-${t.id}`}
            aria-selected={on}
            aria-controls={`content-panel-${t.id}`}
            onClick={() => onNavigate(TAB_TARGET[t.id])}
            className={`min-h-0! p-0! py-3! bg-transparent! border-0! rounded-none! border-b-2! text-[14px] cursor-pointer transition-colors flex items-center gap-1.5 ${
              on ? 'border-b-brand! text-ink font-semibold' : 'border-b-transparent! text-ink-3 font-medium hover:text-ink'
            }`}
          >
            {t.label}
            {t.count !== undefined && <span className="text-xs tabular-nums font-normal text-ink-3">{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
