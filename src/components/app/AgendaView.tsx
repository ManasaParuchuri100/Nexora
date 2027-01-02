import React, { useMemo, useState } from 'react';
import { Lead, NavCategory, ScheduledPost, SubCategory } from '../../types';
import { PageHeader, Tabs } from '../ui';
import { FollowUp, formatDue, needsApproval, useFollowUps, useNow } from '../../data/followUps';
import { postDate } from '../../data/schedule';

type Filter = 'all' | 'followup' | 'call' | 'post';
type Kind = 'followup' | 'call' | 'post';

interface Item {
  id: string;
  kind: Kind;
  at: Date;
  title: string;
  /** Who or where it is for. */
  meta: string;
  /** Short status in words. */
  status: string;
  /** Status needs attention. */
  attention: boolean;
  go: { category: NavCategory; sub: SubCategory };
}

const KIND_LABEL: Record<Kind, string> = { followup: 'Follow-up', call: 'Call', post: 'Post' };

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const timeLabel = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

function groupOf(at: Date, now: Date): string {
  const today = startOfDay(now).getTime();
  const days = Math.round((startOfDay(at).getTime() - today) / 86400000);
  if (at.getTime() < now.getTime() && days < 0) return 'Overdue';
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days < 7) return at.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  if (days < 14) return 'Next week';
  return at.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function followUpStatus(t: FollowUp, now: Date): { text: string; attention: boolean } {
  if (t.purpose === 'meeting') {
    return t.meeting?.confirmed ? { text: 'Confirmed', attention: false } : { text: 'Not confirmed yet', attention: true };
  }
  if (new Date(t.dueAt).getTime() < now.getTime()) return { text: formatDue(t, now), attention: true };
  if (needsApproval(t)) return { text: 'Needs your approval', attention: true };
  if (t.owner === 'AI') return { text: 'Approved, sends automatically', attention: false };
  return { text: `For ${t.owner}`, attention: false };
}

export default function AgendaView({
  leads,
  scheduledPosts,
  campaigns,
  onNavigate,
}: {
  leads: Lead[];
  scheduledPosts: ScheduledPost[];
  campaigns: Array<{ id: string; name: string }>;
  onNavigate: (category: NavCategory, sub?: SubCategory) => void;
}) {
  const tasks = useFollowUps();
  const now = useNow(30000);
  const [filter, setFilter] = useState<Filter>('all');

  const items = useMemo<Item[]>(() => {
    const leadName = (id: string) => leads.find(l => l.id === id);
    const out: Item[] = [];

    for (const t of tasks) {
      const lead = leadName(t.leadId);
      if (t.completedAt || !lead) continue;
      const isCall = t.purpose === 'meeting';
      const st = followUpStatus(t, now);
      out.push({
        id: `fu-${t.id}`,
        kind: isCall ? 'call' : 'followup',
        at: new Date(t.dueAt),
        title: t.title,
        meta: isCall
          ? `${lead.name}${lead.company ? `, ${lead.company}` : ''}, ${t.channel || 'Video call'}, host ${t.owner}`
          : `${lead.name}${lead.company ? `, ${lead.company}` : ''}${t.channel ? `, ${t.channel}` : ''}, ${t.owner === 'AI' ? 'Engagement Agent' : t.owner}`,
        status: st.text,
        attention: st.attention,
        go: { category: 'leads', sub: 'follow-ups' },
      });
    }

    for (const p of scheduledPosts) {
      const at = postDate(p);
      if (!at || p.status === 'Dispatched') continue;
      const campaign = p.campaignId ? campaigns.find(c => c.id === p.campaignId)?.name : undefined;
      out.push({
        id: `post-${p.id}`,
        kind: 'post',
        at,
        title: p.title,
        meta: `${p.platforms.join(', ')}${campaign ? `, campaign ${campaign}` : ''}`,
        status: at.getTime() < now.getTime() ? 'Time has passed, not published' : p.status === 'Draft Review' ? 'Needs review' : p.status,
        attention: at.getTime() < now.getTime() || p.status === 'Draft Review',
        go: { category: 'content', sub: 'schedule' },
      });
    }

    return out.sort((a, b) => a.at.getTime() - b.at.getTime());
  }, [tasks, scheduledPosts, leads, campaigns, now]);

  const count = (k: Filter) => (k === 'all' ? items.length : items.filter(i => i.kind === k).length);
  const shown = items.filter(i => filter === 'all' || i.kind === filter);

  // Overdue first, then by day.
  const groups = useMemo(() => {
    const map = new Map<string, Item[]>();
    for (const it of shown) {
      const g = groupOf(it.at, now);
      map.set(g, [...(map.get(g) || []), it]);
    }
    const entries = [...map.entries()];
    entries.sort(([ga, a], [gb, b]) => {
      if (ga === 'Overdue') return -1;
      if (gb === 'Overdue') return 1;
      return a[0].at.getTime() - b[0].at.getTime();
    });
    return entries;
  }, [shown, now]);

  return (
    <div className="w-full animate-fadeIn space-y-[18px] pb-12">
      <PageHeader
        compact
        title="Agenda"
        subtitle="Everything coming up in one list: follow-ups, calls and scheduled posts."
        actions={
          <>
            <button type="button" className="nx-btn" onClick={() => onNavigate('content', 'schedule')}>Post calendar</button>
            <button type="button" className="nx-btn primary" onClick={() => onNavigate('leads', 'follow-ups')}>Add a follow-up or call</button>
          </>
        }
      />

      <Tabs<Filter>
        label="Agenda filter"
        idPrefix="agenda"
        panels={false}
        value={filter}
        onChange={setFilter}
        tabs={[
          { id: 'all', label: 'All', count: count('all') },
          { id: 'followup', label: 'Follow-ups', count: count('followup') },
          { id: 'call', label: 'Calls', count: count('call') },
          { id: 'post', label: 'Posts', count: count('post') },
        ]}
      />

      <section className="nx-panel nx-pad">
        {groups.length === 0 ? (
          <p className="text-[13px] text-ink-3 py-8 text-center m-0">
            {filter === 'all' ? 'Nothing is scheduled yet.' : `No ${KIND_LABEL[filter as Kind].toLowerCase()}s are scheduled.`}
          </p>
        ) : (
          groups.map(([group, list]) => (
            <div key={group}>
              <div className="nx-groupHead">{group}</div>
              {list.map(it => (
                <div key={it.id} className="nx-row flex-wrap sm:flex-nowrap items-start">
                  <div className="w-[78px] sm:w-[92px] shrink-0 pt-px">
                    <div className="text-[13px] font-semibold text-ink tabular-nums">{timeLabel(it.at)}</div>
                    <div className="text-[12px] text-ink-3 mt-0.5">{KIND_LABEL[it.kind]}</div>
                  </div>
                  <div className="flex-1 min-w-0 basis-[calc(100%-100px)] sm:basis-auto">
                    <strong>{it.title}</strong>
                    <p>{it.meta}</p>
                  </div>
                  <div className="flex items-center justify-between gap-3 w-full pl-[92px] sm:w-auto sm:pl-0 sm:justify-end shrink-0">
                    <span className={`text-[13px] sm:max-w-[200px] sm:text-right ${it.attention ? 'text-warn font-medium' : 'text-ink-3'}`}>{it.status}</span>
                    <button
                      type="button"
                      className="nx-btn ghost sm shrink-0"
                      aria-label={`Open ${it.title}`}
                      onClick={() => onNavigate(it.go.category, it.go.sub)}
                    >
                      Open
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
