import React from 'react';
import { Tabs } from '../ui';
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
    <Tabs<ContentTab>
      label="Content sections"
      idPrefix="content"
      value={active}
      onChange={id => onNavigate(TAB_TARGET[id])}
      tabs={tabs}
    />
  );
}
