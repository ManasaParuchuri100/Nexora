import React, { useMemo, useState } from 'react';
import { Card, TabProps } from './shared';
import { LogStatus } from './agentData';
import { usePendingApprovals, useNow } from '../../../data/followUps';
import { FollowUpRow, FollowUpModals, AnyFollowUpModal } from '../followups/FollowUpKit';

import { Tabs } from '../../ui';
const STATUS_TONE: Record<LogStatus, string> = {
  Replied: 'text-ok font-medium',
  Delivered: 'text-ink-2',
  Sent: 'text-ink-2',
  Skipped: 'text-ink-3',
  Rejected: 'text-danger font-medium',
  'Held for off hours': 'text-warn font-medium',
};

export default function ActivityTab({ cfg, onNavigate, onNotify, leads = [] }: TabProps) {
  const [filter, setFilter] = useState<'All' | LogStatus>('All');
  // Pending approvals are the follow-ups awaiting approval, the same list as on the Follow-ups page.
  const pending = usePendingApprovals();
  const now = useNow(30000);
  const [modal, setModal] = useState<AnyFollowUpModal>(null);
  const leadMap = useMemo(() => new Map(leads.map(l => [l.id, l])), [leads]);
  const filters: Array<'All' | LogStatus> = ['All', 'Replied', 'Delivered', 'Sent', 'Held for off hours', 'Rejected', 'Skipped'];
  const rows = cfg.log.filter(l => filter === 'All' || l.status === filter);

  return (
    <div className="grid gap-[16px]">
      <Card
        title="Pending approval"
        sub={pending.length ? 'AI messages are held until you approve them. This is the same list as on the Follow-ups page.' : 'No messages are pending approval.'}
        action={<button type="button" className="nx-btn ghost sm" onClick={() => onNavigate('leads', 'follow-ups')}>Open follow-ups</button>}
      >
        {pending.length > 0 && (
          <div className="border-t border-line-subtle">
            {pending.map(task => (
              <React.Fragment key={task.id}>
                <FollowUpRow task={task} lead={leadMap.get(task.leadId)} now={now} onOpenModal={setModal} onNotify={onNotify} />
              </React.Fragment>
            ))}
          </div>
        )}
      </Card>
      <FollowUpModals modal={modal} leads={leads} onClose={() => setModal(null)} onNotify={onNotify} setModal={setModal} />

      <Card title="Delivery log" sub="All messages sent by the agent, most recent first.">
        <Tabs
          label="Filter messages"
          panels={false}
          className="mb-1"
          value={filter}
          onChange={setFilter}
          tabs={filters.map(f => ({ id: f, label: f, count: f === 'All' ? cfg.log.length : cfg.log.filter(l => l.status === f).length }))}
        />
        {rows.map(l => (
          <div key={l.id} className="grid grid-cols-[64px_minmax(0,1fr)_auto] gap-x-4 items-start py-4 border-b border-line-subtle last:border-0">
            <span className="text-[12px] text-ink-3 pt-0.5 tabular-nums">{l.when}</span>
            <div className="min-w-0">
              <p className="m-0 text-[14px] text-ink"><strong>{l.lead}</strong><span className="text-ink-3">, {l.kind} on {l.channel}</span></p>
              <p className="m-0 mt-1 text-[13px] text-ink-3 line-clamp-2 whitespace-pre-line">{l.text}</p>
            </div>
            <span className={`text-[13px] ${STATUS_TONE[l.status]}`}>{l.status}</span>
          </div>
        ))}
        {rows.length === 0 && <p className="text-[13px] text-ink-3 py-6 text-center m-0">No messages with this status.</p>}
      </Card>
    </div>
  );
}
