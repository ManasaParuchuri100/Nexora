import { Lead } from '../types';
import { ConversationItem } from '../data/conversations';
import { FollowUp, OUTCOME_LABELS, formatDue } from '../data/followUps';

export type HistoryKind = 'source' | 'message' | 'ai' | 'handoff' | 'owner' | 'booking' | 'followup' | 'outcome' | 'note';

export interface HistoryEvent {
  id: string;
  t: number;
  /** Shown to the person: the exact time when it is known, otherwise how long ago. */
  when: string;
  kind: HistoryKind;
  title: string;
  detail?: string;
}

const clip = (s: string, n = 140) => (s.length > n ? `${s.slice(0, n).trim()}…` : s);

/**
 * One history per customer: where they came from, what was said, what the AI decided, who owns them,
 * and what happened next. The original source is kept even when the conversation moves to WhatsApp.
 */
export function buildCustomerHistory(lead: Lead, convo: ConversationItem | undefined, followUps: FollowUp[], logged: Array<{ id: string; at?: string; time: string; title: string; description?: string; type: string }>): HistoryEvent[] {
  const events: HistoryEvent[] = [];
  const now = Date.now();
  const created = lead.createdAt ? new Date(lead.createdAt).getTime() : NaN;
  const msgs = convo?.messages ?? [];
  const lastT = convo?.timestampRaw ?? (Number.isNaN(created) ? now - 60 * 60 * 1000 : created + 3600 * 1000);
  // Messages only carry a clock label, so their order is what we rely on.
  const msgTime = (i: number) => lastT - (msgs.length - 1 - i) * 2 * 60 * 1000;
  const startT = Math.min(Number.isNaN(created) ? Infinity : created, msgs.length ? msgTime(0) - 60 * 1000 : Infinity, lastT - 3600 * 1000);

  const channel = convo?.channel;
  events.push({
    id: 'src',
    t: startT,
    when: lead.createdAt ? new Date(lead.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'First contact',
    kind: 'source',
    title: `Came in from ${lead.source}`,
    detail: channel && channel !== lead.source ? `Original source is kept. The conversation is now on ${channel}.` : 'Original source is kept for reporting.',
  });
  if (lead.assignee?.name) {
    events.push({ id: 'owner', t: startT + 1, when: '', kind: 'owner', title: `Assigned to ${lead.assignee.name}`, detail: lead.assignee.role });
  }

  let firstAi = true;
  let firstHuman = true;
  msgs.forEach((m, i) => {
    const t = msgTime(i);
    if (m.sender === 'customer') {
      events.push({ id: `m-${m.id}`, t, when: m.time, kind: 'message', title: `${m.senderName || lead.name} wrote`, detail: clip(m.text) });
    } else if (m.sender === 'ai') {
      const ack = firstAi;
      firstAi = false;
      events.push({ id: `m-${m.id}`, t, when: m.time, kind: 'ai', title: ack ? 'Automated acknowledgement' : 'AI replied', detail: clip(m.text) });
    } else if (m.note) {
      events.push({ id: `m-${m.id}`, t, when: m.time, kind: 'note', title: 'Internal note', detail: clip(m.text) });
    } else {
      const first = firstHuman;
      firstHuman = false;
      events.push({ id: `m-${m.id}`, t, when: m.time, kind: 'message', title: first ? `First human reply · ${m.senderName}` : `${m.senderName} replied`, detail: clip(m.text) });
    }
  });
  if (convo?.aiAlert?.isPaused) {
    events.push({ id: 'ai-pause', t: lastT + 1, when: convo.time ? `${convo.time} ago` : '', kind: 'handoff', title: 'AI paused for a person', detail: convo.aiAlert.reason });
  }
  if (convo?.humanControl) {
    events.push({ id: 'takeover', t: lastT + 2, when: '', kind: 'handoff', title: 'A person took over', detail: 'The AI will not reply until it is handed back.' });
  }
  if (convo?.optedOut) {
    events.push({ id: 'optout', t: lastT + 3, when: '', kind: 'handoff', title: 'Customer opted out', detail: 'Replies and follow-ups are blocked.' });
  }

  followUps.forEach(f => {
    const isCall = f.purpose === 'meeting' && !!f.meeting;
    if (f.completedAt) {
      const label = f.outcome === 'call_connected' && isCall ? 'Attended' : f.outcome ? OUTCOME_LABELS[f.outcome] : 'Done';
      events.push({
        id: `f-${f.id}`,
        t: new Date(f.completedAt).getTime(),
        when: new Date(f.completedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
        kind: 'outcome',
        title: `${f.title}: ${label}`,
        detail: f.outcomeNote,
      });
    } else {
      events.push({
        id: `f-${f.id}`,
        t: new Date(f.dueAt).getTime(),
        when: formatDue(f),
        kind: isCall ? 'booking' : 'followup',
        title: isCall ? `${f.title} · ${f.meeting?.confirmed ? 'confirmed' : 'link sent, not confirmed'}` : f.title,
        detail: f.owner === 'AI' ? 'Scheduled by the Engagement Agent' : `Owner: ${f.owner}`,
      });
    }
  });

  logged.forEach(l => {
    events.push({
      id: `l-${l.id}`,
      t: l.at ? new Date(l.at).getTime() : startT + 2,
      when: l.at ? new Date(l.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : l.time,
      kind: l.type === 'assignment' ? 'owner' : l.type === 'handoff' ? 'handoff' : l.type === 'ai_action' ? 'ai' : l.type === 'message' ? 'message' : 'followup',
      title: l.title,
      detail: l.description,
    });
  });

  return events.sort((a, b) => b.t - a.t);
}
