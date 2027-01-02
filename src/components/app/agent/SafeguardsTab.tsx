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
      <Card title="Agent responsibilities" sub="The scope of the agent's automated activity.">
        <div className="border-t border-line">
          {RESPONSIBILITIES.map(r => (
            <div key={r.title} className="nx-row">
              <div className="flex-1 min-w-0">
                <strong>{r.title}</strong>
                <p>{r.detail}</p>
              </div>
              <span className={`nx-tag ${r.review && cfg.approvalDefault === 'ask' ? 'amber' : 'green'}`}>{r.review && cfg.approvalDefault === 'ask' ? 'Review required' : 'Enabled'}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Oversight and safeguards" sub="Automation remains visible and reversible.">
        {cfg.safeguards.map(s => (
          <div key={s.id} className="nx-kv">
            <span>{s.label}</span>
            {/* Sending follow-ups without asking is the same choice as "Send automatically" in Automation rules. */}
            <Switch
              on={s.id === 'followup' ? cfg.approvalDefault === 'auto' : s.on}
              onChange={v => setCfg(p => ({
                ...p,
                ...(s.id === 'followup' ? { approvalDefault: v ? 'auto' as const : 'ask' as const } : {}),
                safeguards: p.safeguards.map(x => (x.id === s.id ? { ...x, on: v } : x)),
              }))}
              label={s.label}
            />
          </div>
        ))}
        <div className="nx-split" />
        <h3 className="font-display text-[14px] font-semibold text-ink m-0">Consent and opt-outs</h3>
        <p className="text-[13px] text-ink-3 my-2">The agent stops contacting anyone who replies STOP or UNSUBSCRIBE, or asks not to be contacted. This setting is always on.</p>
        <div className="nx-split" />
        <h3 className="font-display text-[14px] font-semibold text-ink m-0">Escalation rules</h3>
        <p className="text-[13px] text-ink-3 my-2">Customer asks for a human, AI is uncertain, pricing exception, sensitive request</p>
        <button type="button" className="nx-btn sm" onClick={() => onNavigate('settings', 'ai-automation')}>Edit escalation rules</button>
      </Card>
    </div>
  );
}
