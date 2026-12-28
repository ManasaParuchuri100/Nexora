import React, { useState } from 'react';
import { Card, TabProps } from './shared';
import { setGlobalConversations, getConversations } from '../../../data/conversations';
import { LogItem, LogStatus, QueueItem } from './agentData';
import { ProgressButton } from '../../ui/motion/ProgressButton';

const STATUS_TONE: Record<LogStatus, string> = {
  Replied: 'text-ok font-medium',
  Delivered: 'text-ink-2',
  Sent: 'text-ink-2',
  Skipped: 'text-ink-3',
  Rejected: 'text-danger font-medium',
  'Held for off hours': 'text-warn font-medium',
};

export default function ActivityTab({ cfg, setCfg, onNotify }: TabProps) {
  const [filter, setFilter] = useState<'All' | LogStatus>('All');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const resolve = (q: QueueItem, status: LogStatus, text = q.text) => {
    if (status === 'Rejected') {
      setCfg(prev => ({ ...prev, queue: prev.queue.filter(x => x.id !== q.id), log: [{ id: `l-${Date.now()}`, when: 'Just now', lead: q.lead, channel: q.channel, kind: q.kind, text, status }, ...prev.log] }));
      onNotify?.('Message rejected', `The ${q.kind.toLowerCase()} to ${q.lead} will not be sent.`);
      return;
    }
    // Sending puts the message into the customer's conversation, so it shows in the Inbox and lead history.
    const convo = getConversations().find(c => c.name.toLowerCase() === q.lead.toLowerCase() && c.channel === q.channel);
    if (convo?.optedOut) {
      onNotify?.('Not sent', `${q.lead} opted out of messages. Skip this one instead.`);
      return;
    }
    if (convo) {
      setGlobalConversations(prev => prev.map(c => c.id !== convo.id ? c : {
        ...c,
        snippet: text,
        messages: [...c.messages, { id: `m-${Date.now()}`, sender: 'ai' as const, senderName: 'AI', text, time: 'Just now' }],
      }));
    }
    const entry: LogItem = { id: `l-${Date.now()}`, when: 'Just now', lead: q.lead, channel: q.channel, kind: q.kind, text, status: 'Sent' };
    setCfg(prev => ({ ...prev, queue: prev.queue.filter(x => x.id !== q.id), log: [entry, ...prev.log] }));
    onNotify?.('Message sent', convo ? `${q.kind} to ${q.lead} was added to their ${convo.channel} conversation in the Inbox.` : `${q.kind} to ${q.lead} on ${q.channel} was sent.`);
  };
  /** Skip leaves the message for later: it moves to the end of the queue and nothing is sent or logged. */
  const skip = (q: QueueItem) => {
    setCfg(prev => ({ ...prev, queue: [...prev.queue.filter(x => x.id !== q.id), q] }));
    onNotify?.('Skipped for now', `The ${q.kind.toLowerCase()} to ${q.lead} is still waiting for approval.`);
  };
  const filters: Array<'All' | LogStatus> = ['All', 'Replied', 'Delivered', 'Sent', 'Held for off hours', 'Rejected', 'Skipped'];
  const rows = cfg.log.filter(l => filter === 'All' || l.status === filter);

  return (
    <div className="grid gap-[16px]">
      <Card title="Pending approval" sub={cfg.queue.length ? 'Messages are held until you approve them.' : 'No messages are pending approval.'}>
        {cfg.queue.length > 0 && (
          <div className="border-t border-line-subtle">
            {cfg.queue.map(q => (
              <div key={q.id} className="py-5 border-b border-line-subtle last:border-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                  <p className="m-0 text-[14px] text-ink"><strong>{q.lead}</strong><span className="text-ink-3">, {q.kind} on {q.channel}</span></p>
                  <span className="text-[12px] text-ink-3">Scheduled {q.when}</span>
                </div>
                {editing === q.id ? (
                  <textarea rows={4} value={draft} onChange={e => setDraft(e.target.value)} aria-label={`Edit message to ${q.lead}`} className="mb-3" />
                ) : (
                  <p className="m-0 mb-3 text-[14px] leading-[1.65] text-ink-2 whitespace-pre-wrap bg-surface-raised rounded-[10px] p-3.5">{q.text}</p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  {editing === q.id ? (
                    <>
                      <button type="button" className="nx-btn primary sm" onClick={() => { resolve(q, 'Sent', draft.trim() || q.text); setEditing(null); }}>Save and send</button>
                      <button type="button" className="nx-btn ghost sm" onClick={() => setEditing(null)}>Cancel</button>
                    </>
                  ) : (
                    <>
                      <ProgressButton className="primary sm" doneLabel="Sent" durationMs={900} onRun={() => resolve(q, 'Sent')}>Approve and send</ProgressButton>
                      <button type="button" className="nx-btn sm" onClick={() => { setEditing(q.id); setDraft(q.text); }}>Edit</button>
                      <button type="button" className="nx-btn sm" onClick={() => resolve(q, 'Rejected')}>Reject</button>
                      <button type="button" className="nx-btn ghost sm" onClick={() => skip(q)}>Skip</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Delivery log" sub="All messages sent by the agent, most recent first.">
        <div className="flex flex-wrap items-center gap-6 border-b border-line-subtle" role="tablist" aria-label="Filter messages">
          {filters.map(f => (
            <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
              className={`min-h-0! p-0! py-2.5! bg-transparent! border-0! rounded-none! border-b-2! text-[13px] cursor-pointer flex items-center gap-1.5 ${filter === f ? 'border-b-brand! text-ink font-semibold' : 'border-b-transparent! text-ink-3 font-medium hover:text-ink'}`}>
              {f}
              <span className="text-xs tabular-nums font-normal text-ink-3">{f === 'All' ? cfg.log.length : cfg.log.filter(l => l.status === f).length}</span>
            </button>
          ))}
        </div>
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
