import React from 'react';
import { Card, Switch, TabProps } from './shared';
import { GOALS, MESSAGE_CHANNELS, MessageChannel, Sequence, SequenceStep } from './agentData';

const uid = () => Math.random().toString(36).slice(2, 8);

export default function FollowUpsTab({ cfg, setCfg, onNotify }: TabProps) {
  const patch = (p: Partial<typeof cfg>) => setCfg(prev => ({ ...prev, ...p }));
  const upSeq = (id: string, p: Partial<Sequence>) => setCfg(prev => ({ ...prev, sequences: prev.sequences.map(s => (s.id === id ? { ...s, ...p } : s)) }));
  const upStep = (sid: string, stepId: string, p: Partial<SequenceStep>) =>
    setCfg(prev => ({ ...prev, sequences: prev.sequences.map(s => (s.id === sid ? { ...s, steps: s.steps.map(st => (st.id === stepId ? { ...st, ...p } : st)) } : s)) }));
  const addStep = (s: Sequence) => {
    if (s.steps.length >= 6) return;
    const last = s.steps[s.steps.length - 1];
    upSeq(s.id, { steps: [...s.steps, { id: uid(), value: (last?.value ?? 1) + 2, unit: last?.unit ?? 'days', channel: last?.channel ?? 'WhatsApp', goal: 'Friendly check-in' }] });
  };
  const removeStep = (s: Sequence, stepId: string) => upSeq(s.id, { steps: s.steps.filter(x => x.id !== stepId) });

  return (
    <div className="grid gap-[16px]">
      <Card title="Follow-up rules" sub="Applies to every sequence below.">
        <div className="nx-create grid gap-x-10 gap-y-2 md:grid-cols-3">
          <div className="nx-field">
            <label>Before sending</label>
            <div className="flex flex-wrap gap-[7px]" role="group" aria-label="Before sending">
              {([['ask', 'Ask me first'], ['auto', 'Send automatically']] as const).map(([v, l]) => (
                <button key={v} type="button" aria-pressed={cfg.approvalDefault === v} className={`nx-chip ${cfg.approvalDefault === v ? 'active' : ''}`} onClick={() => patch({ approvalDefault: v })}>{l}</button>
              ))}
            </div>
            <p className="text-[12px] text-ink-3 mt-2 mb-0">Sequences can override this below.</p>
          </div>
          <div className="nx-field">
            <label>Only send between</label>
            <div className="flex items-center gap-2">
              <input type="time" value={cfg.workStart} onChange={e => patch({ workStart: e.target.value })} aria-label="Sending window start" />
              <span className="text-ink-3 text-[13px]">and</span>
              <input type="time" value={cfg.workEnd} onChange={e => patch({ workEnd: e.target.value })} aria-label="Sending window end" />
            </div>
            <p className="text-[12px] text-ink-3 mt-2 mb-0">In the lead's local time.</p>
          </div>
          <div className="nx-field">
            <label>Most messages per lead each week</label>
            <select value={cfg.maxPerWeek} onChange={e => patch({ maxPerWeek: Number(e.target.value) })} aria-label="Most messages per lead each week">
              {[1, 2, 3, 4, 5, 7].map(n => <option key={n} value={n}>{n} {n === 1 ? 'message' : 'messages'}</option>)}
            </select>
            <p className="text-[12px] text-ink-3 mt-2 mb-0">Sequences stop when a lead replies, books a call or opts out.</p>
          </div>
        </div>
      </Card>

      {cfg.sequences.map(s => (
        <section key={s.id} className={`nx-panel ${s.enabled ? '' : 'opacity-70'}`}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-6 py-5 border-b border-line-subtle">
            <div className="flex-1 min-w-[220px]">
              <p className="m-0 text-[16px] font-semibold text-ink">{s.name}</p>
              <p className="m-0 text-[13px] text-ink-3 mt-0.5">Starts when: {s.trigger}</p>
            </div>
            <label className="flex items-center gap-2 text-[13px] text-ink-3">
              Messages
              <select value={s.approval} onChange={e => upSeq(s.id, { approval: e.target.value as any })} aria-label={`${s.name} approval`} className="bg-transparent! border-0! w-auto! text-ink font-medium text-[13px] min-h-0! h-8 pl-1 pr-2 cursor-pointer">
                <option value="ask">need my approval</option>
                <option value="auto">send automatically</option>
              </select>
            </label>
            <Switch on={s.enabled} onChange={v => { upSeq(s.id, { enabled: v }); onNotify?.(v ? 'Sequence on' : 'Sequence off', `${s.name} is ${v ? 'running' : 'paused'}.`); }} label={`${s.name} enabled`} />
          </div>

          <ol className="list-none m-0 p-0 px-6 py-2">
            {s.steps.map((st, i) => (
              <li key={st.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 border-b border-line-subtle last:border-0">
                <span className="w-6 h-6 rounded-full bg-brand-soft text-brand text-[12px] font-semibold grid place-items-center shrink-0">{i + 1}</span>
                <div className="flex items-center gap-2">
                  <input type="number" min={1} max={60} value={st.value} onChange={e => upStep(s.id, st.id, { value: Math.max(1, Math.min(60, Number(e.target.value) || 1)) })} aria-label={`Step ${i + 1} delay`} className="w-[72px]" />
                  <select value={st.unit} onChange={e => upStep(s.id, st.id, { unit: e.target.value as any })} aria-label={`Step ${i + 1} unit`} className="w-auto">
                    <option value="hours">hours</option>
                    <option value="days">days</option>
                  </select>
                  <span className="text-[13px] text-ink-3">{s.anchor === 'after' ? 'later' : 'before the call'}</span>
                </div>
                <span className="text-[13px] text-ink-3">on</span>
                <select value={st.channel} onChange={e => upStep(s.id, st.id, { channel: e.target.value as MessageChannel })} aria-label={`Step ${i + 1} channel`} className="w-auto">
                  {MESSAGE_CHANNELS.map(c => <option key={c}>{c}</option>)}
                </select>
                <select value={st.goal} onChange={e => upStep(s.id, st.id, { goal: e.target.value })} aria-label={`Step ${i + 1} message`} className="w-auto flex-1 min-w-[180px]">
                  {[...GOALS, ...(GOALS.includes(st.goal) ? [] : [st.goal])].map(g => <option key={g}>{g}</option>)}
                </select>
                <button type="button" onClick={() => removeStep(s, st.id)} disabled={s.steps.length <= 1} aria-label={`Remove step ${i + 1}`} className="min-h-0! p-1.5 text-[13px] text-ink-3 hover:text-danger bg-transparent! border-0! cursor-pointer disabled:opacity-30">Remove</button>
              </li>
            ))}
          </ol>
          <div className="px-6 pb-5 pt-1">
            <button type="button" className="nx-btn ghost sm" onClick={() => addStep(s)} disabled={s.steps.length >= 6}>+ Add a step</button>
            {s.steps.length >= 6 && <span className="text-[12px] text-ink-3 ml-2">Up to 6 steps</span>}
          </div>
        </section>
      ))}
    </div>
  );
}
