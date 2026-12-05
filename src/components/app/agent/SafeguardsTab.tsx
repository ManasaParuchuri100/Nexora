import React from 'react';
import { Card, Switch, TabProps } from './shared';

const RESPONSIBILITIES: Array<{ title: string; detail: string; review?: boolean }> = [
  { title: 'Respond to incoming enquiries', detail: 'Use approved answers from business knowledge' },
  { title: 'Qualify and score leads', detail: 'Capture requirements, budget, timeline and intent' },
  { title: 'Follow up with consent', detail: 'Use the cadence and channel permissions you set', review: true },
  { title: 'Hand off to a person', detail: 'Pause for pricing exceptions, uncertainty or request' },
];

export default function SafeguardsTab({ cfg, setCfg, onNavigate }: TabProps) {
  return (
    <div className="nx-grid nx-two">
      <Card title="What the agent does" sub="The agent focuses on reliable lead engagement.">
        <div className="border-t border-line">
          {RESPONSIBILITIES.map((r, i) => (
            <div key={r.title} className="nx-row">
              <div className="nx-alerticon text-[16px]">{i + 1}</div>
              <div className="flex-1 min-w-0">
                <strong>{r.title}</strong>
                <p>{r.detail}</p>
              </div>
              <span className={`nx-tag ${r.review && cfg.approvalDefault === 'ask' ? 'amber' : 'green'}`}>{r.review && cfg.approvalDefault === 'ask' ? 'Review required' : 'Enabled'}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Human control and safeguards" sub="Automation must be observable and reversible.">
        {cfg.safeguards.map(s => (
          <div key={s.id} className="nx-kv">
            <span>{s.label}</span>
            <Switch on={s.on} onChange={v => setCfg(p => ({ ...p, safeguards: p.safeguards.map(x => (x.id === s.id ? { ...x, on: v } : x)) }))} label={s.label} />
          </div>
        ))}
        <div className="nx-split" />
        <h3 className="font-display text-[14px] font-semibold text-ink m-0">Opt-outs and consent</h3>
        <p className="text-[13px] text-ink-3 my-2">The agent stops messaging anyone who writes STOP, UNSUBSCRIBE or asks not to be contacted. This is always on.</p>
        <div className="nx-split" />
        <h3 className="font-display text-[14px] font-semibold text-ink m-0">Escalation conditions</h3>
        <p className="text-[13px] text-ink-3 my-2">Customer asks for a human · AI is uncertain · pricing exception · sensitive request</p>
        <button type="button" className="nx-btn sm" onClick={() => onNavigate('settings', 'ai-automation')}>Edit rules →</button>
      </Card>
    </div>
  );
}
