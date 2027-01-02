import React, { useState, useEffect } from 'react';
import { Lead, NavCategory, SubCategory } from '../../types';
import { formatDue, needsApproval, useFollowUps, usePendingApprovals } from '../../data/followUps';
import { useConversations } from '../../data/conversations';
import { PageHeader, Tabs } from '../ui';
import { Card, Switch, TabProps, channelDot } from './agent/shared';
import { MESSAGE_CHANNELS, composePreview, useAgent, useConnectedChannels } from './agent/agentData';
import ToneTab from './agent/ToneTab';
import ChannelsTab from './agent/ChannelsTab';
import FollowUpsTab from './agent/FollowUpsTab';
import SafeguardsTab from './agent/SafeguardsTab';
import ActivityTab from './agent/ActivityTab';
import TestEnquiry from './agent/TestEnquiry';

interface AgentViewProps {
  onNavigate: (category: NavCategory, subCategory?: SubCategory) => void;
  onNotify?: (title: string, desc: string) => void;
  /** Opens a specific tab, for example the activity log from the Inbox approvals notice. */
  initialTab?: string;
  /** Leads, so queued messages can show who they are for. */
  leads?: Lead[];
}

type AgentTab = 'overview' | 'tone' | 'channels' | 'followups' | 'safeguards' | 'activity';

function Overview({ cfg, setCfg, onNavigate, go, leads = [] }: TabProps & { go: (t: AgentTab) => void }) {
  const [conversations] = useConversations();
  // Queued messages are the AI follow-ups from the Follow-ups page, so both places always agree.
  const pendingCount = usePendingApprovals().length;
  const allFollowUps = useFollowUps();
  const nameOf = (id: string) => leads.find(l => l.id === id)?.name ?? 'A lead';
  const queued = allFollowUps
    .filter(t => !t.completedAt && t.owner === 'AI' && (t.kind === 'message' || t.kind === 'email') && leads.some(l => l.id === t.leadId))
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
  const info = useConnectedChannels();
  const total = Math.max(1, conversations.length);
  const aiHandling = conversations.filter(c => c.status === 'ai_handling').length;
  const needsYou = conversations.filter(c => c.status === 'needs_you').length;
  const paused = conversations.filter(c => Boolean(c.aiAlert?.isPaused)).length;
  const aiShare = Math.round(((total - needsYou) / total) * 100);
  const live = MESSAGE_CHANNELS.filter(c => cfg.channels[c].enabled && info(c).status === 'Connected');
  const sample = composePreview(cfg, live[0] === 'Email' ? 'Email' : 'WhatsApp', 'followup');
  const activeSeqs = cfg.sequences.filter(s => s.enabled);

  const stats = [
    { label: 'Messages sent', value: '184', delta: '↑ 12% vs last week', tone: '', onClick: () => go('activity') },
    { label: 'Reply rate', value: '42%', delta: '↑ 5 points vs last week', tone: '', onClick: () => go('activity') },
    { label: 'AI-handled conversations', value: `${aiShare}%`, delta: `${aiHandling} in autopilot right now`, tone: '', onClick: () => onNavigate('inbox', 'inbox') },
    { label: 'Human handoffs', value: String(needsYou), delta: `${paused} paused by AI`, tone: needsYou > 0 ? 'warn' : '', onClick: () => onNavigate('inbox', 'waiting-human') },
    { label: 'Pending approval', value: String(pendingCount), delta: pendingCount ? 'Review before delivery' : 'No messages pending', tone: pendingCount ? 'warn' : '', onClick: () => go('activity') },
  ];

  return (
    <div className="grid gap-[16px]">
      {/* Status */}
      <section className="nx-panel flex flex-wrap items-center gap-x-6 gap-y-3 px-6 py-5">
        <span className={`w-3 h-3 rounded-full shrink-0 ${cfg.on ? 'bg-ok' : 'bg-ink-3'}`} aria-hidden="true" />
        <div className="flex-1 min-w-[240px]">
          <p className="m-0 text-[16px] font-semibold text-ink">{cfg.on ? 'Agent status: Active' : 'Agent status: Paused'}</p>
          <p className="m-0 mt-0.5 text-[13px] text-ink-3">
            {cfg.on
              ? `Responding and following up on ${live.length ? live.join(', ') : 'no channels yet'} in a ${cfg.tone.toLowerCase()} tone.`
              : 'Inbound messages are routed to your team. No automated follow-ups are sent.'}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {stats.map(m => (
          <button key={m.label} type="button" onClick={m.onClick} className="nx-panel nx-metric text-left">
            <div className="nx-label">{m.label}</div>
            <div className="nx-number tabular-nums">{m.value}</div>
            <div className={`nx-delta ${m.tone}`}>{m.delta}</div>
          </button>
        ))}
      </div>

      <div className="grid gap-[16px] lg:grid-cols-2">
        <Card title="Communication style" sub={`${cfg.tone} tone, ${cfg.formality}, ${cfg.length} messages, emoji ${cfg.emoji.toLowerCase()}`} action={<button type="button" className="nx-btn ghost sm" onClick={() => go('tone')}>Edit style</button>}>
          <p className="text-[12px] text-ink-3 m-0 mb-2">Sample message</p>
          <div className="rounded-[12px] bg-brand-soft p-4 text-[14px] leading-[1.65] text-ink whitespace-pre-wrap">{sample}</div>
          {cfg.instructions.trim() && (
            <>
              <p className="text-[12px] text-ink-3 mt-4 mb-1.5">Custom instructions</p>
              <ul className="m-0 pl-4 list-disc text-[13px] text-ink-2 space-y-0.5">
                {cfg.instructions.split('\n').filter(Boolean).slice(0, 3).map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </>
          )}
        </Card>

        <Card title="Delivery channels" sub={live.length ? `${live.length} active channel${live.length === 1 ? '' : 's'}` : 'No active channels'} action={<button type="button" className="nx-btn ghost sm" onClick={() => go('channels')}>Manage</button>}>
          <div className="border-t border-line-subtle">
            {MESSAGE_CHANNELS.map(c => {
              const meta = info(c);
              const on = cfg.channels[c].enabled && meta.status === 'Connected';
              return (
                <div key={c} className="flex items-center gap-3 py-3 border-b border-line-subtle last:border-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${channelDot(meta.status)}`} aria-hidden="true" />
                  <div className="flex-1 min-w-0">
                    <p className="m-0 text-[14px] font-medium text-ink">{c}</p>
                    <p className="m-0 text-[12px] text-ink-3 truncate">{meta.status === 'Connected' ? meta.handle : meta.status}</p>
                  </div>
                  <span className={`text-[13px] ${on ? 'text-ok font-medium' : 'text-ink-3'}`}>{on ? 'Active' : meta.status === 'Connected' ? 'Inactive' : 'Not connected'}</span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <TestEnquiry cfg={cfg} />

      <div className="grid gap-[16px] lg:grid-cols-2">
        <Card title="Automated sequences" sub={`${activeSeqs.length} of ${cfg.sequences.length} active, ${cfg.approvalDefault === 'ask' ? 'Approval required before sending' : 'Sent automatically'}`} action={<button type="button" className="nx-btn ghost sm" onClick={() => go('followups')}>Edit</button>}>
          <div className="border-t border-line-subtle">
            {cfg.sequences.map(s => (
              <div key={s.id} className="flex items-center gap-3 py-3 border-b border-line-subtle last:border-0">
                <div className="flex-1 min-w-0">
                  <p className="m-0 text-[14px] font-medium text-ink">{s.name}</p>
                  <p className="m-0 text-[12px] text-ink-3">{s.steps.length} steps, {Array.from(new Set(s.steps.map(x => x.channel))).join(', ')}</p>
                </div>
                <Switch on={s.enabled} onChange={v => setCfg(p => ({ ...p, sequences: p.sequences.map(x => (x.id === s.id ? { ...x, enabled: v } : x)) }))} label={`${s.name} enabled`} />
              </div>
            ))}
          </div>
        </Card>

        <Card title="Scheduled messages" sub="AI messages waiting to go out. These are your follow-ups." action={<button type="button" className="nx-btn ghost sm" onClick={() => onNavigate('leads', 'follow-ups')}>Open follow-ups</button>}>
          <div className="border-t border-line-subtle">
            {queued.length === 0 && <p className="text-[13px] text-ink-3 py-6 text-center m-0">No AI messages are scheduled.</p>}
            {queued.slice(0, 5).map(t => (
              <div key={t.id} className="py-3 border-b border-line-subtle last:border-0">
                <p className="m-0 text-[14px] text-ink"><strong>{nameOf(t.leadId)}</strong><span className="text-ink-3">, {t.title}{t.channel ? ` on ${t.channel}` : ''}</span></p>
                <p className="m-0 mt-0.5 text-[12px] text-ink-3">{formatDue(t)}, {needsApproval(t) ? 'needs your approval' : 'approved, sends automatically'}</p>
              </div>
            ))}
            {queued.length > 5 && <p className="m-0 pt-3 text-[12px] text-ink-3">{queued.length - 5} more in Follow-ups.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function AgentView({ onNavigate, onNotify, initialTab, leads }: AgentViewProps) {
  const [cfg, setCfg] = useAgent();
  const pendingCount = usePendingApprovals().length;
  const [tab, setTab] = useState<AgentTab>(initialTab === 'activity' ? 'activity' : 'overview');
  useEffect(() => { if (initialTab === 'activity') setTab('activity'); }, [initialTab]);
  const tabs: Array<{ id: AgentTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'tone', label: 'Communication style' },
    { id: 'channels', label: 'Channels' },
    { id: 'followups', label: 'Automation' },
    { id: 'safeguards', label: 'Controls' },
    { id: 'activity', label: 'Activity', count: pendingCount || undefined },
  ];
  const props: TabProps = { cfg, setCfg, onNavigate, onNotify, leads };

  return (
    <div className="w-full animate-fadeIn space-y-[18px] pb-12">
      <PageHeader
        compact
        title="Engagement Agent"
        subtitle="Configure communication style, delivery channels and follow-up automation."
        actions={
          <>
            <label className="inline-flex items-center gap-2.5 text-[13px] text-ink-2">
              {cfg.on ? 'Active' : 'Paused'}
              <Switch on={cfg.on} onChange={v => { setCfg(p => ({ ...p, on: v })); onNotify?.(v ? 'Agent active' : 'Agent paused', v ? 'The agent is responding and following up again.' : 'Inbound messages will be routed to your team.'); }} label="Agent active" />
            </label>
            <button type="button" className="nx-btn primary" onClick={() => onNavigate('inbox', 'inbox')}>Test in inbox</button>
          </>
        }
      />

      <Tabs<AgentTab>
        label="Engagement agent sections"
        idPrefix="agent"
        value={tab}
        onChange={setTab}
        tabs={tabs.map(t => ({ ...t, countTone: 'warn' as const }))}
      />

      <div role="tabpanel" id={`agent-panel-${tab}`} aria-labelledby={`agent-tab-${tab}`}>
        {tab === 'overview' && <Overview {...props} go={setTab} />}
        {tab === 'tone' && <ToneTab {...props} />}
        {tab === 'channels' && <ChannelsTab {...props} />}
        {tab === 'followups' && <FollowUpsTab {...props} />}
        {tab === 'safeguards' && <SafeguardsTab {...props} />}
        {tab === 'activity' && <ActivityTab {...props} />}
      </div>
    </div>
  );
}
