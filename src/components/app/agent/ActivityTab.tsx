import React, { useState } from 'react';
import { Card, TabProps } from './shared';
import { LogItem, LogStatus, QueueItem } from './agentData';

const STATUS_TONE: Record<LogStatus, string> = {
  Replied: 'text-ok font-medium',
  Delivered: 'text-ink-2',
  Sent: 'text-ink-2',
  Skipped: 'text-ink-3',
  'Held for quiet hours': 'text-warn font-medium',
};

export default function ActivityTab({ cfg, setCfg, onNotify }: TabProps) {
  const [filter, setFilter] = useState<'All' | LogStatus>('All');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const resolve = (q: QueueItem, status: LogStatus, text = q.text) => {
    const entry: LogItem = { id: `l-${Date.now()}`, when: 'Just now', lead: q.lead, channel: q.channel, kind: q.kind, text, status };
    setCfg(prev => ({ ...prev, queue: prev.queue.filter(x => x.id !== q.id), log: [entry, ...prev.log] }));
    onNotify?.(status === 'Sent' ? 'Message sent' : 'Message skipped', status === 'Sent' ? `${q.kind} to ${q.lead} on ${q.channel} was sent.` : `The ${q.kind.toLowerCase()} to ${q.lead} will not be sent.`);
  };
  const filters: Array<'All' | LogStatus> = ['All', 'Replied', 'Delivered', 'Sent', 'Held for quiet hours', 'Skipped'];
  const rows = cfg.log.filter(l => filter === 'All' || l.status === filter);

  return (
    <div className="grid gap-[16px]">
      <Card title="Waiting for your approval" sub={cfg.queue.length ? 'The agent will not send these until you approve them.' : 'Nothing is waiting. Messages that need approval appear here.'}>
        {cfg.queue.length > 0 && (
          <div className="border-t border-line-subtle">
            {cfg.queue.map(q => (
              <div key={q.id} className="py-5 border-b border-line-subtle last:border-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                  <p className="m-0 text-[14px] text-ink"><strong>{q.lead}</strong> <span className="text-ink-3">· {q.kind} on {q.channel}</span></p>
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
                      <button type="button" className="nx-btn primary sm" onClick={() => resolve(q, 'Sent')}>Approve and send</button>
                      <button type="button" className="nx-btn sm" onClick={() => { setEditing(q.id); setDraft(q.text); }}>Edit</button>
                      <button type="button" className="nx-btn ghost sm" onClick={() => resolve(q, 'Skipped')}>Skip</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Message log" sub="Everything the agent has sent, newest first.">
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
              <p className="m-0 text-[14px] text-ink"><strong>{l.lead}</strong> <span className="text-ink-3">· {l.kind} on {l.channel}</span></p>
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
