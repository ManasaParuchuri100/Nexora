import { useSyncExternalStore, useState, useEffect, useMemo } from 'react';
import { effectiveApproval, readAgentConfig, Sequence } from '../components/app/agent/agentData';
import { workspaceZone, zoneForLocation, zonedParts, zonedToDate } from '../lib/timezone';

/* ==========================================================================
   FOLLOW-UP ENGINE
   --------------------------------------------------------------------------
   Single source of truth for every follow-up in the workspace (Follow-ups
   page, lead drawer, leads table, sidebar badge, overview).

   Rules (from the Tecavy product brief):
   - Follow-ups live in a scheduled "table" with a due time — never a sleep().
   - The AI only sends *approved* follow-ups. AI drafts need human approval;
     once approved, the engine sends them when they fall due.
   - Every completion records an outcome. "Sent" or "No response" schedules
     the next attempt on a temperature-based cadence (Hot 1d, Warm 3d,
     Cold 7d) up to MAX_ATTEMPTS, then the lead moves to nurture instead of
     being chased every few days.
   - A customer reply ends the sequence — qualification continues.
   - "Don't contact until…" parks a lead in nurture until the date it asked.
   - Follow-ups are always scheduled inside business hours.
   - AI-owned follow-ups pause while a human has taken over the lead.
   Status (bucket) is always computed from data, never stored.
   ========================================================================== */

export type FollowUpKind = 'call' | 'email' | 'message' | 'task';
export type FollowUpSource = 'manual' | 'auto' | 'ai';
export type FollowUpPurpose = 'follow_up' | 'meeting' | 'nurture' | 'appointment_reminder' | 'no_show' | 'reactivation';
export type MeetingPlatform = 'zoom' | 'meet' | 'teams';

export interface MeetingInfo {
  platform: MeetingPlatform;
  link: string;
  durationMins: number;
  /** A joining link that has been sent is not a booking. It is confirmed once someone checks availability and confirms. */
  confirmed?: boolean;
  /** Calendar event saved when the booking is confirmed. */
  eventId?: string;
}
export type FollowUpApproval = 'draft' | 'approved';
export type FollowUpOutcome =
  | 'sent'
  | 'replied'
  | 'no_response'
  | 'call_connected'
  | 'meeting_booked'
  | 'no_show'
  | 'not_interested'
  | 'done'
  | 'cancelled';
export type FollowUpBucket = 'done' | 'overdue' | 'today' | 'upcoming' | 'nurture';
export type Temperature = 'HOT' | 'WARM' | 'COLD';

export interface FollowUp {
  id: string;
  leadId: string;
  title: string;
  kind: FollowUpKind;
  channel?: string;
  owner: string; // 'AI' or a person's name
  dueAt: string; // ISO
  draft?: string;
  note?: string;
  createdAt: string; // ISO
  completedAt?: string; // ISO
  source: FollowUpSource;
  purpose?: FollowUpPurpose;
  /** Only meaningful for AI-owned messages/emails. */
  approval?: FollowUpApproval;
  attempt?: number;
  maxAttempts?: number;
  outcome?: FollowUpOutcome;
  outcomeNote?: string;
  snoozeCount?: number;
  /** Set when the customer replied after this follow-up was scheduled. */
  customerRepliedAt?: string;
  /** Id of the follow-up this one was created from (sequence chain). */
  previousId?: string;
  /** Present on scheduled video calls. */
  meeting?: MeetingInfo;
  /** The Agent sequence that created this, so the engine does not chain extra attempts onto a planned sequence. */
  sequenceId?: 'seq-quote';
}

export interface FollowUpCounts {
  overdue: number;
  today: number;
  upcoming: number;
  nurture: number;
  done: number;
  open: number;
  awaitingApproval: number;
  oldestOverdueDays: number;
}

export const MAX_ATTEMPTS = 3;
export const CADENCE_DAYS: Record<Temperature, number> = { HOT: 1, WARM: 3, COLD: 7 };
export const NURTURE_DAYS = 30;

export const OUTCOME_LABELS: Record<FollowUpOutcome, string> = {
  sent: 'Message sent',
  replied: 'Customer replied',
  no_response: 'No response',
  call_connected: 'Call connected',
  meeting_booked: 'Meeting booked',
  no_show: 'No-show',
  not_interested: 'Not interested',
  done: 'Completed',
  cancelled: 'Cancelled',
};

export const PURPOSE_LABELS: Record<FollowUpPurpose, string> = {
  follow_up: 'Follow-up',
  meeting: 'Scheduled call',
  nurture: 'Nurture',
  appointment_reminder: 'Appointment reminder',
  no_show: 'No-show recovery',
  reactivation: 'Reactivation',
};

const STORAGE_KEY = 'nexora_followups_v4';
const LEGACY_KEYS = ['nexora_followups_v3', 'nexora_followups_v2', 'nexora_follow_ups'];

/* --------------------------------------------------------------------------
   Time helpers
   -------------------------------------------------------------------------- */

const DAY = 24 * 60 * 60 * 1000;

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** The Engagement Agent's sending window, in minutes after midnight. Set in Agent, Automation. */
function sendingWindow(): { start: number; end: number } {
  const cfg = readAgentConfig();
  const toMins = (v: unknown, fallback: number) => {
    const m = typeof v === 'string' ? v.match(/^(\d{1,2}):(\d{2})$/) : null;
    return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
  };
  const start = toMins(cfg.workStart, 9 * 60);
  const end = toMins(cfg.workEnd, 19 * 60);
  return end > start ? { start, end } : { start: 9 * 60, end: 19 * 60 };
}

function clockLabel(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

/** For example "Mon–Sat, 9 AM–7 PM". Follows the sending window chosen for the agent. */
export function sendingWindowLabel(): string {
  const { start, end } = sendingWindow();
  return `Mon–Sat, ${clockLabel(start)}–${clockLabel(end)}`;
}

/** A sequence as set in Agent, Automation. */
function agentSequence(id: 'seq-silent' | 'seq-call' | 'seq-quote'): Sequence | undefined {
  return readAgentConfig().sequences.find(s => s.id === id);
}

/** Approval state for a message the engine creates for a sequence, following the agent's delivery setting. */
function engineApproval(id: 'seq-silent' | 'seq-call' | 'seq-quote'): 'draft' | 'approved' {
  return effectiveApproval(readAgentConfig(), agentSequence(id)) === 'auto' ? 'approved' : 'draft';
}

/* Each lead is contacted inside their own working day. The zone comes from the lead's time zone setting,
   or from where they are, and falls back to this workspace's zone. */
const leadZones = new Map<string, string>();

/** Called by the app whenever the leads change. */
export function setLeadZones(leads: Array<{ id: string; timezone?: string; location?: string }>): void {
  leadZones.clear();
  for (const l of leads) {
    const zone = l.timezone || zoneForLocation(l.location);
    if (zone) leadZones.set(l.id, zone);
  }
}

/** The time zone a lead is contacted in. */
export function leadZone(leadId?: string): string {
  return (leadId && leadZones.get(leadId)) || workspaceZone();
}

/** Moves a date into the sending window (Mon–Sat), measured on the clock in `zone`. */
export function alignToBusinessHours(input: Date, zone: string = workspaceZone()): Date {
  const { start, end } = sendingWindow();
  const p = zonedParts(input, zone);
  const mins = p.hour * 60 + p.minute;
  let { year, month, day, weekday } = p;
  let target = mins;
  if (mins >= end) {
    const next = new Date(Date.UTC(year, month, day + 1));
    year = next.getUTCFullYear(); month = next.getUTCMonth(); day = next.getUTCDate(); weekday = (weekday + 1) % 7;
    target = start;
  } else if (mins < start) {
    target = start;
  } else {
    if (weekday !== 0) return new Date(input);
  }
  if (weekday === 0) {
    const next = new Date(Date.UTC(year, month, day + 1));
    year = next.getUTCFullYear(); month = next.getUTCMonth(); day = next.getUTCDate();
    target = start;
  }
  return zonedToDate(year, month, day, Math.floor(target / 60), target % 60, zone);
}

export function isOutsideBusinessHours(d: Date, zone: string = workspaceZone()): boolean {
  const { start, end } = sendingWindow();
  const p = zonedParts(d, zone);
  const mins = p.hour * 60 + p.minute;
  return p.weekday === 0 || mins < start || mins >= end;
}

/** Date `days` from `from` at `hour`:00 on the clock in `zone`, aligned to the sending window. */
export function daysFromNowAt(days: number, hour = 10, from = new Date(), zone: string = workspaceZone()): Date {
  const p = zonedParts(from, zone);
  return alignToBusinessHours(zonedToDate(p.year, p.month, p.day + days, hour, 0, zone), zone);
}

export function nextAttemptDate(temperature: Temperature = 'WARM', from = new Date(), zone: string = workspaceZone()): Date {
  return daysFromNowAt(CADENCE_DAYS[temperature] ?? 3, 10, from, zone);
}

/** Human-friendly due label, e.g. "2 days overdue", "Today, 2:00 PM", "Tomorrow, 10:00 AM". */
export function formatDue(task: FollowUp, now = new Date()): string {
  const due = new Date(task.dueAt);
  const time = due.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (task.completedAt) {
    const done = new Date(task.completedAt);
    return sameDay(done, now)
      ? `Completed today, ${done.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
      : `Completed ${done.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  }
  const diff = due.getTime() - now.getTime();
  if (diff < 0) {
    const mins = Math.round(-diff / 60000);
    if (mins < 60) return `${mins} min overdue`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} overdue`;
    const days = Math.floor(hours / 24);
    return `${days} day${days === 1 ? '' : 's'} overdue`;
  }
  if (sameDay(due, now)) return `Today, ${time}`;
  const tomorrow = new Date(now.getTime() + DAY);
  if (sameDay(due, tomorrow)) return `Tomorrow, ${time}`;
  const days = Math.ceil(diff / DAY);
  if (days < 7) return `${due.toLocaleDateString('en-US', { weekday: 'long' })}, ${time}`;
  return `${due.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`;
}

/* --------------------------------------------------------------------------
   Status
   -------------------------------------------------------------------------- */

/** Lifecycle bucket — always computed, never stored. */
export function getBucket(task: FollowUp, now = new Date()): FollowUpBucket {
  if (task.completedAt) return 'done';
  const due = new Date(task.dueAt);
  if (due.getTime() < now.getTime()) return 'overdue';
  if (sameDay(due, now)) return 'today';
  if (task.purpose === 'nurture') return 'nurture';
  return 'upcoming';
}

export function needsApproval(task: FollowUp): boolean {
  return !task.completedAt && task.owner === 'AI' && (task.kind === 'message' || task.kind === 'email') && task.approval !== 'approved';
}

/** AI follow-ups pause while a human owns the conversation. */
export function isPausedByHandoff(task: FollowUp, leadHandlingMode?: 'AI' | 'HUMAN'): boolean {
  return !task.completedAt && task.owner === 'AI' && leadHandlingMode === 'HUMAN';
}

/* --------------------------------------------------------------------------
   Seeds — sample tasks relative to "now", tied to seed lead ids
   -------------------------------------------------------------------------- */

export function createSeedFollowUps(): FollowUp[] {
  const now = new Date();
  const at = (days: number, h: number, m = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

  return [
    {
      id: 'fu-elena-proposal',
      leadId: 'lead-elena',
      title: 'Follow up on proposal feedback',
      kind: 'message',
      channel: 'WhatsApp',
      owner: 'AI',
      purpose: 'follow_up',
      approval: 'draft',
      attempt: 2,
      maxAttempts: MAX_ATTEMPTS,
      dueAt: at(-2, 10, 30),
      draft: 'Hi Elena, checking in on the Nordic Space proposal we shared on Friday. Were you able to review it with your CFO? Happy to walk through any part of it.',
      note: 'No reply to the first proposal message.',
      createdAt: ago(5 * DAY),
      source: 'ai',
    },
    {
      id: 'fu-ananya-compliance',
      leadId: 'lead-ananya',
      title: 'Send DPDP compliance certificate',
      kind: 'email',
      channel: 'Email',
      owner: 'Sarah — Solutions',
      purpose: 'follow_up',
      attempt: 1,
      maxAttempts: MAX_ATTEMPTS,
      dueAt: at(-1, 15),
      draft: 'Hello Dr. Sen, sharing our DPDP Act compliance certificate and healthcare security whitepaper as promised.',
      note: 'Waiting on compliance clearance before clinical rollout.',
      createdAt: ago(3 * DAY),
      source: 'manual',
    },
    {
      id: 'fu-rahul-discovery',
      leadId: 'lead-rahul-sharma',
      title: 'Discovery call with Rahul Sharma',
      kind: 'call',
      channel: 'Zoom',
      owner: 'Rahul — Sales',
      purpose: 'meeting',
      meeting: { platform: 'zoom', link: 'https://zoom.us/j/84213397520', durationMins: 30 },
      dueAt: at(0, 16),
      note: 'Asked for enterprise pricing for 12 seats. Hot lead — call within the day.',
      createdAt: ago(4 * 60 * 60 * 1000),
      source: 'ai',
    },
    {
      id: 'fu-neha-ratecard',
      leadId: 'lead-neha',
      title: 'Send commercial rate card',
      kind: 'message',
      channel: 'Instagram',
      owner: 'AI',
      purpose: 'follow_up',
      approval: 'approved',
      attempt: 1,
      maxAttempts: MAX_ATTEMPTS,
      dueAt: at(0, 18),
      draft: 'Hi Neha! Here is the commercial pricing for Kavya Luxury Interiors across all 5 stores. Would a quick call tomorrow help?',
      createdAt: ago(6 * 60 * 60 * 1000),
      source: 'ai',
    },
    {
      id: 'fu-priya-replied',
      leadId: 'lead-priya',
      title: 'Check in on studio lighting brief',
      kind: 'message',
      channel: 'WhatsApp',
      owner: 'AI',
      purpose: 'follow_up',
      approval: 'approved',
      attempt: 2,
      maxAttempts: MAX_ATTEMPTS,
      dueAt: at(1, 11),
      draft: 'Hi Priya, just checking whether you had a chance to look at the brief we sent.',
      createdAt: ago(2 * DAY),
      customerRepliedAt: ago(3 * 60 * 60 * 1000),
      source: 'auto',
    },
    {
      id: 'fu-marcus-demo',
      leadId: 'lead-marcus',
      title: 'Share demo calendar link',
      kind: 'message',
      channel: 'LinkedIn',
      owner: 'Priya — AE',
      purpose: 'follow_up',
      attempt: 1,
      maxAttempts: MAX_ATTEMPTS,
      dueAt: at(2, 11, 30),
      draft: 'Hi Marcus, here is a link to book a 20-minute session for your engineering managers: cal.com/tecavy/marcus',
      createdAt: ago(1 * DAY),
      source: 'manual',
    },
    {
      id: 'fu-vanguard-reminder',
      leadId: 'lead-vanguard',
      title: 'Remind David about Thursday walkthrough',
      kind: 'message',
      channel: 'Email',
      owner: 'AI',
      purpose: 'appointment_reminder',
      approval: 'approved',
      dueAt: at(3, 9, 30),
      draft: 'Hi David, a quick reminder of our workflow walkthrough tomorrow at 11:00 AM. Reply here if you need to reschedule.',
      createdAt: ago(2 * DAY),
      source: 'auto',
    },
    {
      id: 'fu-vikram-nurture',
      leadId: 'lead-vikram',
      title: 'Revisit after Diwali, as requested',
      kind: 'message',
      channel: 'WhatsApp',
      owner: 'AI',
      purpose: 'nurture',
      approval: 'draft',
      dueAt: at(21, 10),
      draft: 'Hi Vikram, you mentioned you would revisit this after Diwali. We have two options that match your earlier requirements. Would you like me to send them?',
      note: 'Customer said: "Interested, but buying after Diwali." Do not contact before then.',
      createdAt: ago(4 * DAY),
      source: 'ai',
    },
    {
      id: 'fu-carlos-handoff',
      leadId: 'lead-carlos',
      title: 'Hand signed agreement to Customer Success',
      kind: 'task',
      owner: 'Rahul — Sales',
      purpose: 'follow_up',
      dueAt: at(-2, 12),
      completedAt: ago(1 * DAY),
      outcome: 'done',
      note: 'Contract countersigned. 12-month plan activated.',
      createdAt: ago(7 * DAY),
      source: 'auto',
    },
    {
      id: 'fu-sophie-sent',
      leadId: 'lead-sophie',
      title: 'Send portfolio and pricing',
      kind: 'message',
      channel: 'Instagram',
      owner: 'AI',
      purpose: 'follow_up',
      approval: 'approved',
      attempt: 1,
      maxAttempts: MAX_ATTEMPTS,
      dueAt: at(-1, 11),
      completedAt: ago(1 * DAY - 60 * 60 * 1000),
      outcome: 'replied',
      outcomeNote: 'Asked for a site visit next week.',
      draft: 'Hi Sophie, sharing our portfolio and pricing for boutique fit-outs.',
      createdAt: ago(3 * DAY),
      source: 'ai',
    },
  ];
}

/* --------------------------------------------------------------------------
   Persistence
   -------------------------------------------------------------------------- */

function normalise(task: FollowUp): FollowUp {
  return {
    purpose: 'follow_up',
    ...task,
    approval: task.approval ?? (task.owner === 'AI' && (task.kind === 'message' || task.kind === 'email') ? 'draft' : undefined),
    attempt: task.attempt ?? (task.purpose && task.purpose !== 'follow_up' ? undefined : task.kind === 'call' ? undefined : 1),
    maxAttempts: task.maxAttempts ?? (task.purpose && task.purpose !== 'follow_up' ? undefined : task.kind === 'call' ? undefined : MAX_ATTEMPTS),
    outcome: task.outcome ?? (task.completedAt ? 'done' : undefined),
  };
}

function loadInitialFollowUps(): FollowUp[] {
  if (typeof window === 'undefined') return createSeedFollowUps();
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed.map(normalise);
    }
    for (const key of LEGACY_KEYS) window.localStorage.removeItem(key);
  } catch {
    // storage unavailable — fall back to seeds
  }
  return createSeedFollowUps();
}

function saveFollowUps(tasks: FollowUp[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // quota / sandbox errors — keep in memory
  }
}

let followUpsStore: FollowUp[] = loadInitialFollowUps();
const listeners = new Set<() => void>();

function commit(next: FollowUp[]) {
  followUpsStore = next;
  saveFollowUps(followUpsStore);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): FollowUp[] {
  return followUpsStore;
}

const newId = () => `fu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/* --------------------------------------------------------------------------
   Actions
   -------------------------------------------------------------------------- */

export function addFollowUp(
  taskData: Omit<FollowUp, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
): FollowUp {
  const dueAt = alignToBusinessHours(new Date(taskData.dueAt), leadZone(taskData.leadId)).toISOString();
  const task = normalise({
    ...taskData,
    dueAt,
    id: taskData.id || newId(),
    createdAt: taskData.createdAt || new Date().toISOString(),
  });
  commit([task, ...followUpsStore]);
  return task;
}

export function updateFollowUp(id: string, patch: Partial<FollowUp>): void {
  commit(followUpsStore.map(t => (t.id === id ? { ...t, ...patch } : t)));
}

/** Approve an AI draft so the engine can send it when it falls due. */
export function approveFollowUp(id: string, draft?: string): void {
  commit(
    followUpsStore.map(t =>
      t.id === id ? { ...t, approval: 'approved' as const, draft: draft ?? t.draft } : t
    )
  );
}

function followUpDraft(task: FollowUp, leadFirstName?: string): string {
  const name = leadFirstName ? ` ${leadFirstName}` : '';
  return `Hi${name}, just following up on my last message. Is there anything I can clarify or send over to help you decide?`;
}

export interface CompleteOptions {
  outcome: FollowUpOutcome;
  note?: string;
  /** Used for cadence when scheduling the next attempt. */
  temperature?: Temperature;
  /** When false, the engine won't chain a next step. Defaults to true. */
  scheduleNext?: boolean;
  /** Overrides the computed next due date. */
  nextDueAt?: string;
  leadFirstName?: string;
}

export interface CompleteResult {
  completed?: FollowUp;
  next?: FollowUp;
  movedToNurture?: boolean;
}

/** Computes what the engine would schedule next for an outcome (without saving). */
export function planNextStep(
  task: FollowUp,
  outcome: FollowUpOutcome,
  temperature: Temperature = 'WARM',
  now = new Date()
): { kind: 'attempt' | 'nurture' | 'reminder' | 'no_show' | 'none'; dueAt?: Date; label: string } {
  const zone = leadZone(task.leadId);
  if (outcome === 'no_show') {
    const dueAt = alignToBusinessHours(new Date(now.getTime() + 60 * 60 * 1000), zone);
    return { kind: 'no_show', dueAt, label: 'Send a “sorry we missed you” message to rebook' };
  }
  const attempt = task.attempt ?? 1;
  const max = task.maxAttempts ?? MAX_ATTEMPTS;
  if (outcome === 'sent' || outcome === 'no_response') {
    if (task.purpose === 'nurture' || task.purpose === 'reactivation' || attempt >= max) {
      const dueAt = daysFromNowAt(NURTURE_DAYS, 10, now, zone);
      return { kind: 'nurture', dueAt, label: `Move to nurture, check back ${dueAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` };
    }
    if (task.sequenceId === 'seq-quote') {
      return { kind: 'none', label: 'The next quote follow-up is already scheduled' };
    }
    if (agentSequence('seq-silent')?.enabled === false) {
      return { kind: 'none', label: 'The “Re-engage inactive leads” sequence is turned off, so no next attempt is scheduled' };
    }
    const dueAt = nextAttemptDate(temperature, now, zone);
    return {
      kind: 'attempt',
      dueAt,
      label: `Attempt ${attempt + 1} of ${max}, ${dueAt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}, 10:00 AM`,
    };
  }
  if (outcome === 'meeting_booked') {
    return { kind: 'none', label: 'Schedule the call below — a reminder is sent automatically' };
  }
  return { kind: 'none', label: outcome === 'replied' ? 'Sequence ends — qualification continues in the conversation' : 'No further follow-up' };
}

export function completeFollowUp(id: string, options?: CompleteOptions): CompleteResult {
  const task = followUpsStore.find(t => t.id === id);
  if (!task || task.completedAt) return {};
  const opts: CompleteOptions = options ?? { outcome: 'done', scheduleNext: false };
  const nowIso = new Date().toISOString();
  const completed: FollowUp = {
    ...task,
    completedAt: nowIso,
    outcome: opts.outcome,
    outcomeNote: opts.note?.trim() || undefined,
  };

  let next: FollowUp | undefined;
  let movedToNurture = false;
  if (opts.scheduleNext !== false) {
    const plan = planNextStep(task, opts.outcome, opts.temperature);
    const dueAt = opts.nextDueAt ? alignToBusinessHours(new Date(opts.nextDueAt), leadZone(task.leadId)) : plan.dueAt;
    if (plan.kind === 'attempt' && dueAt) {
      next = normalise({
        id: newId(),
        leadId: task.leadId,
        title: task.title,
        kind: task.kind === 'call' ? 'call' : task.kind,
        channel: task.channel,
        owner: task.owner,
        purpose: 'follow_up',
        approval: task.owner === 'AI' ? engineApproval('seq-silent') : undefined,
        attempt: (task.attempt ?? 1) + 1,
        maxAttempts: task.maxAttempts ?? MAX_ATTEMPTS,
        dueAt: dueAt.toISOString(),
        draft: task.kind === 'message' || task.kind === 'email' ? followUpDraft(task, opts.leadFirstName) : undefined,
        createdAt: nowIso,
        source: 'auto',
        previousId: task.id,
      });
    } else if (plan.kind === 'nurture' && dueAt) {
      movedToNurture = true;
      next = normalise({
        id: newId(),
        leadId: task.leadId,
        title: 'Nurture check-in with something new',
        kind: 'message',
        channel: task.channel,
        owner: 'AI',
        purpose: 'nurture',
        approval: engineApproval('seq-silent'),
        dueAt: dueAt.toISOString(),
        draft: `Hi${opts.leadFirstName ? ` ${opts.leadFirstName}` : ''}, it's been a while — we have a few new options that match what you were looking for. Would you like me to share them?`,
        note: `No reply after ${task.attempt ?? MAX_ATTEMPTS} attempts. Paused active follow-ups to avoid over-messaging.`,
        createdAt: nowIso,
        source: 'auto',
        previousId: task.id,
      });
    } else if (plan.kind === 'no_show' && dueAt) {
      next = normalise({
        id: newId(),
        leadId: task.leadId,
        title: 'Rebook after missed call',
        kind: 'message',
        channel: 'WhatsApp',
        owner: 'AI',
        purpose: 'no_show',
        approval: engineApproval('seq-silent'),
        dueAt: dueAt.toISOString(),
        draft: `Hi${opts.leadFirstName ? ` ${opts.leadFirstName}` : ''}, sorry we missed you on the call today. Would you like to pick another time that suits you?`,
        createdAt: nowIso,
        source: 'auto',
        previousId: task.id,
      });
    } else if (plan.kind === 'reminder' && dueAt) {
      next = normalise({
        id: newId(),
        leadId: task.leadId,
        title: 'Send appointment reminder',
        kind: 'message',
        channel: task.channel,
        owner: 'AI',
        purpose: 'appointment_reminder',
        approval: 'approved',
        dueAt: dueAt.toISOString(),
        draft: `Hi${opts.leadFirstName ? ` ${opts.leadFirstName}` : ''}, a quick reminder of our meeting. Reply here if you need to reschedule.`,
        createdAt: nowIso,
        source: 'auto',
        previousId: task.id,
      });
    }
  }

  const rest = followUpsStore.map(t => (t.id === id ? completed : t));
  commit(next ? [next, ...rest] : rest);
  return { completed, next, movedToNurture };
}

export function reopenFollowUp(id: string): void {
  commit(
    followUpsStore.map(t =>
      t.id === id ? { ...t, completedAt: undefined, outcome: undefined, outcomeNote: undefined } : t
    )
  );
}

export type SnoozeOption = 'later' | 'tomorrow' | 'in_3_days' | 'next_week' | string;

export function snoozeTarget(option: SnoozeOption, now = new Date(), leadId?: string): Date {
  const zone = leadZone(leadId);
  if (option === 'later') {
    const d = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    return alignToBusinessHours(d, zone);
  }
  if (option === 'tomorrow') return daysFromNowAt(1, 10, now, zone);
  if (option === 'in_3_days') return daysFromNowAt(3, 10, now, zone);
  if (option === 'next_week') {
    const weekday = zonedParts(now, zone).weekday;
    const daysUntilMonday = ((1 - weekday + 7) % 7) || 7;
    return daysFromNowAt(daysUntilMonday, 10, now, zone);
  }
  const parsed = new Date(option);
  return alignToBusinessHours(isNaN(parsed.getTime()) ? new Date(now.getTime() + DAY) : parsed, zone);
}

export function snoozeFollowUp(id: string, option: SnoozeOption): Date {
  const target = snoozeTarget(option, new Date(), followUpsStore.find(t => t.id === id)?.leadId);
  commit(
    followUpsStore.map(t =>
      t.id === id
        ? { ...t, dueAt: target.toISOString(), completedAt: undefined, snoozeCount: (t.snoozeCount ?? 0) + 1 }
        : t
    )
  );
  return target;
}

/**
 * "Don't contact until…" — closes the lead's open follow-ups and parks the
 * lead in nurture until the requested date.
 */
export function holdLeadUntil(
  leadId: string,
  until: Date,
  reason: string,
  channel?: string,
  leadFirstName?: string
): FollowUp {
  const nowIso = new Date().toISOString();
  const closed = followUpsStore.map(t =>
    t.leadId === leadId && !t.completedAt
      ? { ...t, completedAt: nowIso, outcome: 'cancelled' as const, outcomeNote: `Paused: ${reason}` }
      : t
  );
  const nurture = normalise({
    id: newId(),
    leadId,
    title: 'Revisit as the customer requested',
    kind: 'message',
    channel,
    owner: 'AI',
    purpose: 'nurture',
    approval: 'draft',
    dueAt: alignToBusinessHours(until, leadZone(leadId)).toISOString(),
    draft: `Hi${leadFirstName ? ` ${leadFirstName}` : ''}, you asked us to get back in touch around now. Are you still looking for something similar?`,
    note: `Do not contact before this date. Reason: ${reason}`,
    createdAt: nowIso,
    source: 'manual',
  });
  commit([nurture, ...closed]);
  return nurture;
}

/* --------------------------------------------------------------------------
   Scheduled calls (Zoom / Google Meet / Microsoft Teams)
   Calls are follow-ups with purpose "meeting", so they appear everywhere
   follow-ups do: the Follow-ups queue, the lead panel, the Inbox lead panel
   and the team's Upcoming calls on Overview.
   -------------------------------------------------------------------------- */

function meetingLink(platform: MeetingPlatform): string {
  const r = (n: number) => Array.from({ length: n }, () => 'abcdefghijkmnopqrstuvwxyz'[Math.floor(Math.random() * 25)]).join('');
  const digits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');
  if (platform === 'zoom') return `https://zoom.us/j/${digits(11)}`;
  if (platform === 'meet') return `https://meet.google.com/${r(3)}-${r(4)}-${r(3)}`;
  return `https://teams.microsoft.com/l/meetup-join/${digits(6)}${r(6)}`;
}

const PLATFORM_NAME: Record<MeetingPlatform, string> = { zoom: 'Zoom', meet: 'Google Meet', teams: 'Microsoft Teams' };

const UNIT_MS = { minutes: 60 * 1000, hours: 60 * 60 * 1000, days: DAY } as const;

/**
 * When the automatic reminder goes out and on which channel. It follows the "Call reminders" sequence in
 * Agent, Automation: the earliest step that still leaves time to send it. None when that sequence is off.
 */
function reminderPlan(callAt: Date, now = new Date()): { when: Date; channel: string } | null {
  const seq = agentSequence('seq-call');
  if (seq?.enabled === false) return null;
  const steps = (seq?.steps?.length ? seq.steps : [{ value: 1, unit: 'days' as const, channel: 'WhatsApp' }])
    .map(st => ({ ms: st.value * (UNIT_MS[st.unit] ?? DAY), channel: st.channel }))
    .sort((a, b) => b.ms - a.ms);
  for (const st of steps) {
    const when = new Date(callAt.getTime() - st.ms);
    if (when.getTime() > now.getTime() + 60 * 60 * 1000) return { when, channel: st.channel };
  }
  return null;
}

function reminderTime(callAt: Date, now = new Date()): Date | null {
  return reminderPlan(callAt, now)?.when ?? null;
}

export interface ScheduleCallInput {
  leadId: string;
  at: Date;
  platform: MeetingPlatform;
  host: string;
  leadName?: string;
  leadFirstName?: string;
  /** Optional meeting title. A default such as "Zoom call with Priya" is used when empty. */
  title?: string;
  previousId?: string;
}

export interface CallConflicts {
  /** An open call this lead already has. */
  sameLead?: FollowUp;
  /** An open call for the same host that starts within 30 minutes of the new one. */
  sameHost?: FollowUp;
}

/** Checks a new or moved call against the calls already booked. */
export function findCallConflicts(opts: { leadId: string; host: string; at: Date; ignoreId?: string }, now = new Date()): CallConflicts {
  const open = followUpsStore.filter(
    t => t.purpose === 'meeting' && !t.completedAt && t.id !== opts.ignoreId && new Date(t.dueAt).getTime() > now.getTime() - 60 * 60 * 1000,
  );
  const WINDOW = 30 * 60 * 1000;
  return {
    sameLead: open.find(t => t.leadId === opts.leadId),
    sameHost: open.find(t => t.owner === opts.host && Math.abs(new Date(t.dueAt).getTime() - opts.at.getTime()) < WINDOW),
  };
}

/** An AI message that chases a lead for a reply. A booked call makes these pointless. */
function isAiChase(t: FollowUp): boolean {
  return (
    !t.completedAt &&
    t.owner === 'AI' &&
    (t.kind === 'message' || t.kind === 'email') &&
    (!t.purpose || t.purpose === 'follow_up' || t.purpose === 'reactivation')
  );
}

/**
 * Starts the "Quote follow-up" sequence for a lead whose quote has just gone out (the lead moved to Proposal).
 * Every step from Agent, Automation is scheduled at once, so the whole plan shows in Follow-ups and the Agenda.
 */
export function startQuoteFollowUps(lead: { id: string; name: string }, now = new Date()): FollowUp[] {
  const seq = agentSequence('seq-quote');
  if (!seq || seq.enabled === false || !seq.steps.length) return [];
  if (followUpsStore.some(t => t.leadId === lead.id && t.sequenceId === 'seq-quote' && !t.completedAt)) return [];
  const zone = leadZone(lead.id);
  const first = lead.name.split(' ')[0];
  const approval = engineApproval('seq-quote');
  const made = seq.steps.map((st, i) => {
    const dueAt = st.unit === 'days'
      ? daysFromNowAt(st.value, 10, now, zone)
      : alignToBusinessHours(new Date(now.getTime() + st.value * UNIT_MS[st.unit]), zone);
    return normalise({
      id: newId(),
      leadId: lead.id,
      title: `Quote follow-up: ${st.goal || 'Check in'}`,
      kind: st.channel === 'Email' ? 'email' as const : 'message' as const,
      channel: st.channel,
      owner: 'AI',
      purpose: 'follow_up' as const,
      approval,
      attempt: i + 1,
      maxAttempts: seq.steps.length,
      dueAt: dueAt.toISOString(),
      draft: `Hi ${first}, I wanted to check that the quote reached you. ${st.goal ? st.goal + '. ' : ''}Happy to go through anything that is unclear.`,
      createdAt: now.toISOString(),
      source: 'auto' as const,
      sequenceId: 'seq-quote' as const,
    });
  });
  commit([...made, ...followUpsStore]);
  return made;
}

/** Stops the agent chasing a lead, for example once the deal is won or lost. Cancelled items stay in Done with the reason. */
export function cancelAiFollowUps(leadId: string, reason: string): FollowUp[] {
  const stopped = followUpsStore.filter(t => t.leadId === leadId && isAiChase(t));
  if (!stopped.length) return [];
  const nowIso = new Date().toISOString();
  commit(followUpsStore.map(t => (stopped.includes(t) ? { ...t, completedAt: nowIso, outcome: 'cancelled' as const, outcomeNote: reason } : t)));
  return stopped;
}

export function scheduleCall(input: ScheduleCallInput): { call: FollowUp; reminder?: FollowUp; paused: FollowUp[] } {
  const nowIso = new Date().toISOString();
  const call = normalise({
    id: newId(),
    leadId: input.leadId,
    title: input.title?.trim() || `${PLATFORM_NAME[input.platform]} call${input.leadName ? ` with ${input.leadName}` : ''}`,
    kind: 'call',
    channel: PLATFORM_NAME[input.platform],
    owner: input.host,
    purpose: 'meeting',
    meeting: { platform: input.platform, link: meetingLink(input.platform), durationMins: 30 },
    dueAt: input.at.toISOString(),
    createdAt: nowIso,
    source: 'manual',
    previousId: input.previousId,
  });
  const plan = reminderPlan(input.at);
  // Keep the reminder inside the lead's working day when that still leaves at least half an hour before the call.
  const aligned = plan ? alignToBusinessHours(plan.when, leadZone(input.leadId)) : null;
  const when = plan ? (aligned && aligned.getTime() <= input.at.getTime() - 30 * 60 * 1000 ? aligned : plan.when) : null;
  const timeText = input.at.toLocaleString('en-US', { weekday: 'long', hour: 'numeric', minute: '2-digit' });
  const reminder = when
    ? normalise({
        id: newId(),
        leadId: input.leadId,
        title: 'Call reminder',
        kind: plan!.channel === 'Email' ? 'email' : 'message',
        channel: plan!.channel,
        owner: 'AI',
        purpose: 'appointment_reminder',
        approval: engineApproval('seq-call'),
        dueAt: when.toISOString(),
        draft: `Hi${input.leadFirstName ? ` ${input.leadFirstName}` : ''}, a quick reminder of ${input.title?.trim() ? `“${input.title.trim()}”` : `our ${PLATFORM_NAME[input.platform]} call`} on ${timeText}. Join here: ${call.meeting!.link}`,
        createdAt: nowIso,
        source: 'auto',
        previousId: call.id,
      })
    : undefined;
  // The lead has agreed to talk, so the agent stops chasing them. The cancelled items stay in Done with the reason.
  const paused = followUpsStore.filter(t => t.leadId === input.leadId && isAiChase(t));
  const rest = followUpsStore.map(t =>
    paused.includes(t)
      ? { ...t, completedAt: nowIso, outcome: 'cancelled' as const, outcomeNote: 'A call was booked, so this follow-up was cancelled.' }
      : t,
  );
  commit(reminder ? [call, reminder, ...rest] : [call, ...rest]);
  return { call, reminder, paused };
}

export function rescheduleCall(id: string, at: Date, platform: MeetingPlatform, leadFirstName?: string, title?: string): void {
  const call = followUpsStore.find(t => t.id === id);
  if (!call || !call.meeting) return;
  const samePlatform = call.meeting.platform === platform;
  const meeting: MeetingInfo = samePlatform ? call.meeting : { platform, link: meetingLink(platform), durationMins: call.meeting.durationMins };
  const when = reminderTime(at);
  const timeText = at.toLocaleString('en-US', { weekday: 'long', hour: 'numeric', minute: '2-digit' });
  let next = followUpsStore.map(t => {
    if (t.id === id) {
      return {
        ...t,
        dueAt: at.toISOString(),
        channel: PLATFORM_NAME[platform],
        title: title?.trim() || t.title.replace(/^(Zoom|Google Meet|Microsoft Teams) call/, `${PLATFORM_NAME[platform]} call`),
        // A new time has to be confirmed again.
        meeting: { ...meeting, confirmed: false, eventId: undefined },
        snoozeCount: (t.snoozeCount ?? 0) + 1,
      };
    }
    // keep the linked reminder in step with the call
    if (t.previousId === id && t.purpose === 'appointment_reminder' && !t.completedAt) {
      return when
        ? {
            ...t,
            dueAt: when.toISOString(),
            draft: `Hi${leadFirstName ? ` ${leadFirstName}` : ''}, a quick reminder of ${title?.trim() && !/^(Zoom|Google Meet|Microsoft Teams) call/.test(title) ? `“${title.trim()}”` : `our ${PLATFORM_NAME[platform]} call`} on ${timeText}. Join here: ${meeting.link}`,
          }
        : { ...t, completedAt: new Date().toISOString(), outcome: 'cancelled' as const, outcomeNote: 'Call moved too close for a reminder.' };
    }
    return t;
  });
  commit(next);
}

/** Confirms a booking after checking availability, and saves the calendar event it created. */
export function confirmCall(id: string): string | undefined {
  const call = followUpsStore.find(t => t.id === id);
  if (!call?.meeting || call.completedAt) return undefined;
  const eventId = call.meeting.eventId || `evt_${Math.random().toString(36).slice(2, 10)}`;
  commit(followUpsStore.map(t => (t.id === id ? { ...t, meeting: { ...t.meeting!, confirmed: true, eventId } } : t)));
  return eventId;
}

/** Cancels a scheduled call and its pending reminder. */
export function cancelCall(id: string, reason = 'Call cancelled'): void {
  const nowIso = new Date().toISOString();
  commit(
    followUpsStore.map(t =>
      (t.id === id || (t.previousId === id && t.purpose === 'appointment_reminder')) && !t.completedAt
        ? { ...t, completedAt: nowIso, outcome: 'cancelled' as const, outcomeNote: reason }
        : t
    )
  );
}

export function getUpcomingCalls(tasks: FollowUp[] = followUpsStore, now = new Date()): FollowUp[] {
  return tasks
    .filter(t => t.purpose === 'meeting' && !t.completedAt && new Date(t.dueAt).getTime() > now.getTime() - 60 * 60 * 1000)
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
}

export function deleteFollowUp(id: string): FollowUp | undefined {
  const found = followUpsStore.find(t => t.id === id);
  if (found) commit(followUpsStore.filter(t => t.id !== id));
  return found;
}

export function restoreFollowUp(task: FollowUp): void {
  if (!followUpsStore.some(t => t.id === task.id)) commit([task, ...followUpsStore]);
}

/**
 * Engine tick: sends approved AI follow-ups that have fallen due (unless the
 * lead is human-handled or the customer already replied) and chains the next
 * attempt. Returns the follow-ups it sent.
 */
export function runFollowUpAutomation(
  leadInfo: (leadId: string) => { handlingMode?: 'AI' | 'HUMAN'; temperature?: Temperature; firstName?: string } | undefined,
  now = new Date()
): FollowUp[] {
  const cfg = readAgentConfig();
  // The Active/Paused switch on the Agent page stops every automatic send.
  if (!cfg.on) return [];
  const due = followUpsStore.filter(
    t =>
      !t.completedAt &&
      t.owner === 'AI' &&
      t.approval === 'approved' &&
      !t.customerRepliedAt &&
      new Date(t.dueAt).getTime() <= now.getTime()
  );
  const sent: FollowUp[] = [];
  for (const task of due) {
    const info = leadInfo(task.leadId);
    if (info?.handlingMode === 'HUMAN') continue;
    // Never message someone outside their own working day. It goes out when their window opens.
    if (task.purpose !== 'appointment_reminder' && isOutsideBusinessHours(now, leadZone(task.leadId))) continue;
    // Weekly limit per lead. A held message waits and goes out once the week allows it.
    const weekAgo = now.getTime() - 7 * DAY;
    const sentThisWeek = followUpsStore.filter(
      t => t.leadId === task.leadId && t.owner === 'AI' && t.outcome === 'sent' && t.completedAt && new Date(t.completedAt).getTime() > weekAgo,
    ).length;
    if (sentThisWeek >= cfg.maxPerWeek) continue;
    completeFollowUp(task.id, {
      outcome: 'sent',
      note: 'Sent automatically by the Engagement Agent.',
      temperature: info?.temperature,
      leadFirstName: info?.firstName,
    });
    sent.push(task);
  }
  return sent;
}

/* --------------------------------------------------------------------------
   Selectors
   -------------------------------------------------------------------------- */

export function computeFollowUpCounts(tasks: FollowUp[] = followUpsStore, now = new Date()): FollowUpCounts {
  const c: FollowUpCounts = { overdue: 0, today: 0, upcoming: 0, nurture: 0, done: 0, open: 0, awaitingApproval: 0, oldestOverdueDays: 0 };
  for (const task of tasks) {
    const bucket = getBucket(task, now);
    c[bucket]++;
    if (needsApproval(task)) c.awaitingApproval++;
    if (bucket === 'overdue') {
      const days = Math.max(1, Math.floor((now.getTime() - new Date(task.dueAt).getTime()) / DAY));
      c.oldestOverdueDays = Math.max(c.oldestOverdueDays, days);
    }
  }
  c.open = c.overdue + c.today + c.upcoming + c.nurture;
  return c;
}

export function getFollowUpsForLead(leadId: string): FollowUp[] {
  return followUpsStore.filter(t => t.leadId === leadId);
}

export function getNextFollowUp(leadId: string): FollowUp | undefined {
  return followUpsStore
    .filter(t => t.leadId === leadId && !t.completedAt)
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())[0];
}

export function isLeadFollowUpOverdue(leadId: string, now = new Date()): boolean {
  return followUpsStore.some(t => t.leadId === leadId && getBucket(t, now) === 'overdue');
}

export function getOverdueLeadIdSet(now = new Date()): Set<string> {
  const set = new Set<string>();
  for (const task of followUpsStore) if (getBucket(task, now) === 'overdue') set.add(task.leadId);
  return set;
}

/* --------------------------------------------------------------------------
   Hooks
   -------------------------------------------------------------------------- */

export function useFollowUps(): FollowUp[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Recent follow-up and call events, newest first, for the activity log. Built from the real follow-ups. */
export function recentFollowUpEvents(
  tasks: FollowUp[],
  leadName: (id: string) => string | undefined,
  now = new Date(),
): Array<{ id: string; type: 'followup' | 'call'; text: string; at: Date }> {
  const out: Array<{ id: string; type: 'followup' | 'call'; text: string; at: Date }> = [];
  const dayText = (d: Date) => (sameDay(d, now) ? `today at ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }));
  for (const t of tasks) {
    const name = leadName(t.leadId);
    if (!name) continue;
    if (t.purpose === 'meeting' && t.outcome !== 'cancelled') {
      out.push({ id: `ev-call-${t.id}`, type: 'call', text: `${t.channel || 'Video'} call booked with ${name} for ${dayText(new Date(t.dueAt))}`, at: new Date(t.createdAt) });
    }
    if (t.completedAt && t.outcome === 'sent' && t.kind !== 'call') {
      out.push({ id: `ev-sent-${t.id}`, type: 'followup', text: `${t.owner === 'AI' ? 'Follow-up' : 'Message'} sent to ${name}`, at: new Date(t.completedAt) });
    }
    if (t.completedAt && t.outcome === 'cancelled' && t.outcomeNote?.startsWith('A call was booked')) {
      out.push({ id: `ev-cancel-${t.id}`, type: 'followup', text: `AI follow-up to ${name} cancelled because a call was booked`, at: new Date(t.completedAt) });
    }
  }
  return out.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 8);
}

/** AI messages waiting for a person's approval, soonest first. One list for the Follow-ups page, the Agent and the Inbox. */
export function usePendingApprovals(): FollowUp[] {
  const tasks = useFollowUps();
  return useMemo(() => tasks.filter(needsApproval).sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()), [tasks]);
}

export function useFollowUpCounts(): FollowUpCounts {
  const tasks = useFollowUps();
  const now = useNow(60000);
  return computeFollowUpCounts(tasks, now);
}

export function useNow(intervalMs = 60000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/** The meeting title when the person typed one. Auto-made titles such as "Zoom call with Priya" return undefined. */
export function customCallTitle(task: Pick<FollowUp, 'title' | 'purpose'>): string | undefined {
  if (task.purpose !== 'meeting') return undefined;
  return /^(Zoom|Google Meet|Microsoft Teams) call/.test(task.title) ? undefined : task.title;
}
