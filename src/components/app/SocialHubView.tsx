import React, { useState } from 'react';
import { Calendar as CalendarIcon, Plus } from 'lucide-react';
import { SocialAccount, SubCategory, ScheduledPost } from '../../types';
import { INITIAL_SCHEDULED_POSTS } from '../../data/mockData';
import ContentTabs from './ContentTabs';
import ContentCalendar from './ContentCalendar';
import { PageHeader } from '../ui';

interface SocialHubViewProps {
  activeSubCategory: SubCategory;
  accounts: SocialAccount[];
  scheduledPosts?: ScheduledPost[];
  libraryCount?: number;
  onNavigateSub: (sub: SubCategory) => void;
  onSchedulePostSuccess: () => void;
  onAddScheduledPost?: (post: ScheduledPost) => void;
  onDeleteScheduledPost?: (id: string) => void;
  onUpdateScheduledPost?: (post: ScheduledPost) => void;
  campaigns?: Array<{ id: string; name: string }>;
  isFirstRun?: boolean;
}


export default function SocialHubView({
  activeSubCategory,
  accounts,
  scheduledPosts,
  onNavigateSub,
  onSchedulePostSuccess,
  onAddScheduledPost,
  onDeleteScheduledPost,
  onUpdateScheduledPost,
  campaigns,
  isFirstRun = false,
  libraryCount
}: SocialHubViewProps) {
  const currentTab = 'calendar' as const;

  // Fallback local queue if not provided via props
  const [localQueue, setLocalQueue] = useState<ScheduledPost[]>(INITIAL_SCHEDULED_POSTS);
  const queue = scheduledPosts || localQueue;

  return (
    <div className="w-full animate-fadeIn space-y-[16px]">
      <PageHeader
        title="Content"
        subtitle="Create, schedule and reuse your marketing content."
      />
      <ContentTabs active="schedule" onNavigate={onNavigateSub} libraryCount={libraryCount} />

      {currentTab === 'calendar' && (
        <ContentCalendar
          posts={queue}
          campaigns={campaigns}
          onUpdate={post => (onUpdateScheduledPost ? onUpdateScheduledPost(post) : setLocalQueue(prev => prev.map(x => (x.id === post.id ? post : x))))}
          onAdd={post => (onAddScheduledPost ? onAddScheduledPost(post) : setLocalQueue(prev => [post, ...prev]))}
          onDelete={id => (onDeleteScheduledPost ? onDeleteScheduledPost(id) : setLocalQueue(prev => prev.filter(x => x.id !== id)))}
        />
      )}

      {/* First-Run Empty State (Image 6 spec) */}
      {isFirstRun && (
        <div className="p-8 sm:p-12 rounded-[8px] bg-surface-raised border border-emerald-500/40 text-center space-y-4 max-w-xl mx-auto my-6 animate-fadeIn shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-ok">
            <CalendarIcon className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-display font-semibold text-xl sm:text-2xl font-normal text-ink">
              Nothing scheduled.
            </h3>
            <p className="text-xs text-ink-2 font-normal max-w-md mx-auto leading-relaxed">
              Plan and automate social publications across connected brand accounts.
            </p>
          </div>
          <div>
            <button
              type="button"
              id="schedule-create-post-btn"
              onClick={() => onNavigateSub('calendar')}
              className="px-6 py-2.5 bg-brand text-on-brand hover:bg-brand-hover text-xs font-mono font-bold uppercase tracking-wider rounded-[8px] transition-colors inline-flex items-center space-x-2 cursor-pointer shadow-md"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Open the calendar</span>
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

