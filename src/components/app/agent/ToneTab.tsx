import React, { useState } from 'react';
import { Choice, Card, Switch, TabProps } from './shared';
import { Emoji, Formality, Length, MESSAGE_CHANNELS, MessageChannel, Scenario, TONES, Tone, composePreview } from './agentData';

const SCENARIOS: Array<{ id: Scenario; label: string }> = [
  { id: 'first', label: 'First reply' },
  { id: 'followup', label: 'Follow-up' },
  { id: 'reminder', label: 'Call reminder' },
];

export default function ToneTab({ cfg, setCfg, onNotify }: TabProps) {
  const [scenario, setScenario] = useState<Scenario>('first');
  const [channel, setChannel] = useState<MessageChannel>('WhatsApp');
  const patch = (p: Partial<typeof cfg>) => setCfg(prev => ({ ...prev, ...p }));
  const text = composePreview(cfg, channel, scenario);

  return (
    <div className="nx-create grid gap-[16px] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-start">
      <Card title="How the agent sounds" sub="These settings apply to every reply and follow-up, on every channel.">
        <div className="nx-field">
          <label>Tone</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5" role="group" aria-label="Tone">
            {TONES.map(t => {
              const on = cfg.tone === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => patch({ tone: t.id as Tone })}
                  className={`min-h-0! text-left rounded-[10px]! px-3.5 py-3 cursor-pointer border transition-colors ${on ? 'border-brand bg-brand-soft shadow-[0_0_0_1px_var(--primary)_inset]' : 'border-line-subtle bg-surface-raised hover:bg-surface-hover'}`}
                >
                  <span className={`block text-[14px] font-semibold ${on ? 'text-brand' : 'text-ink'}`}>{t.id}</span>
                  <span className="block text-[12px] text-ink-3 mt-0.5">{t.hint}</span>
                </button>
              );
            })}
          </div>
        </div>
        <Choice<Formality> label="Formality" options={['Casual', 'Balanced', 'Formal']} value={cfg.formality} onChange={v => patch({ formality: v })} />
        <Choice<Length> label="Message length" options={['Short', 'Medium', 'Detailed']} value={cfg.length} onChange={v => patch({ length: v })} />
        <Choice<Emoji> label="Emoji" options={['None', 'Light', 'Often']} value={cfg.emoji} onChange={v => patch({ emoji: v })} />

        <div className="nx-field">
          <label>Signs off as</label>
          <input value={cfg.signOff} onChange={e => patch({ signOff: e.target.value })} placeholder="e.g. Maya from Acme Studio" />
          <p className="text-[12px] text-ink-3 mt-1.5 mb-0">Used at the end of emails. Chat messages stay short and skip the sign-off.</p>
        </div>

        <div className="nx-field">
          <label>Your own rules <span>· always and never</span></label>
          <textarea rows={4} value={cfg.instructions} onChange={e => patch({ instructions: e.target.value })} placeholder="e.g. Never promise a discount. Always offer a call after pricing." />
          <p className="text-[12px] text-ink-3 mt-1.5 mb-0">One rule per line. The agent follows these before anything else.</p>
        </div>

        <div className="flex items-center justify-between gap-4 py-2">
          <div>
            <p className="m-0 text-[14px] font-medium text-ink">Reply in the customer's language</p>
            <p className="m-0 text-[12px] text-ink-3">If someone writes in Hindi, the agent answers in Hindi.</p>
          </div>
          <Switch on={cfg.matchLanguage} onChange={v => patch({ matchLanguage: v })} label="Reply in the customer's language" />
        </div>
        <div className="flex justify-end pt-2">
          <button type="button" className="nx-btn primary" onClick={() => onNotify?.('Tone saved', `The agent now sounds ${cfg.tone.toLowerCase()} and ${cfg.formality.toLowerCase()}.`)}>Save tone</button>
        </div>
      </Card>

      <Card title="Live preview" sub="A sample message with your current settings." className="lg:sticky lg:top-[88px]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line-subtle mb-4" role="tablist" aria-label="Message type">
          {SCENARIOS.map(s => (
            <button key={s.id} type="button" role="tab" aria-selected={scenario === s.id} onClick={() => setScenario(s.id)}
              className={`min-h-0! p-0! py-2.5! bg-transparent! border-0! rounded-none! border-b-2! text-[13px] cursor-pointer ${scenario === s.id ? 'border-b-brand! text-ink font-semibold' : 'border-b-transparent! text-ink-3 font-medium hover:text-ink'}`}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 mb-3 text-[13px] text-ink-3">
          Sent on
          <select value={channel} onChange={e => setChannel(e.target.value as MessageChannel)} aria-label="Preview channel" className="bg-transparent! border-0! w-auto! text-ink font-medium text-[13px] min-h-0! h-8 pl-1 pr-2 cursor-pointer">
            {MESSAGE_CHANNELS.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className={`rounded-[12px] p-4 text-[14px] leading-[1.65] text-ink whitespace-pre-wrap ${channel === 'Email' ? 'bg-surface-raised border border-line-subtle' : 'bg-brand-soft'}`}>
          {text}
        </div>
        <p className="text-[12px] text-ink-3 mt-3 mb-0">Sample for a lead named {`Rahul`}. Real messages use the lead's name, history and your approved knowledge.</p>
      </Card>
    </div>
  );
}
