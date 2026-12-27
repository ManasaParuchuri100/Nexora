import React, { useState } from 'react';
import { Check, RefreshCw, CalendarClock } from 'lucide-react';

export const PUBLISH_CHANNELS = ['LinkedIn', 'X (Twitter)', 'Instagram', 'Facebook', 'Email', 'Substack'];

export type ReviewStage = 'review' | 'accepted' | 'scheduled';

const toDateInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const QUICK_SLOTS: Array<{ label: string; at: () => Date }> = [
  { label: 'Tomorrow, 9:00 AM', at: () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d; } },
  { label: 'In 3 days, 12:00 PM', at: () => { const d = new Date(); d.setDate(d.getDate() + 3); d.setHours(12, 0, 0, 0); return d; } },
  { label: 'Next Monday, 9:00 AM', at: () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); d.setHours(9, 0, 0, 0); return d; } },
];

interface Props {
  versionLabel: string;
  defaultChannel: string;
  stage: ReviewStage;
  isGenerating: boolean;
  scheduledSummary?: string;
  onAccept: () => void;
  onRegenerate: () => void;
  onSchedule: (channel: string, when: Date) => void;
  onViewCalendar: () => void;
  onCreateAnother: () => void;
}

/** What happens after a draft is generated: accept or regenerate, then pick a channel, date and time. */
export default function ReviewAndSchedule({
  versionLabel, defaultChannel, stage, isGenerating, scheduledSummary,
  onAccept, onRegenerate, onSchedule, onViewCalendar, onCreateAnother,
}: Props) {
  const [channel, setChannel] = useState(PUBLISH_CHANNELS.includes(defaultChannel) ? defaultChannel : PUBLISH_CHANNELS[0]);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('09:00');
  const [error, setError] = useState('');

  const submit = () => {
    if (!date) return setError('Choose a date.');
    if (!time) return setError('Choose a time.');
    const when = new Date(`${date}T${time}`);
    if (Number.isNaN(when.getTime()) || when.getTime() < Date.now()) return setError('Pick a time in the future.');
    setError('');
    onSchedule(channel, when);
  };

  const pickQuick = (d: Date) => {
    setDate(toDateInput(d));
    setTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    setError('');
  };

  if (stage === 'scheduled') {
    return (
      <div className="mt-6 pt-6 border-t border-line-subtle animate-fadeIn">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-brand-soft text-brand grid place-items-center shrink-0"><CalendarClock className="w-4 h-4" /></span>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-ink m-0">Scheduled</p>
            <p className="text-[13px] text-ink-3 mt-1 mb-0">{scheduledSummary}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 mt-4">
          <button type="button" className="nx-btn primary sm" onClick={onViewCalendar}>View in calendar</button>
          <button type="button" className="nx-btn ghost sm" onClick={onCreateAnother}>Create another</button>
        </div>
      </div>
    );
  }

  if (stage === 'accepted') {
    return (
      <div className="mt-6 pt-6 border-t border-line-subtle animate-fadeIn">
        <p className="text-[15px] font-semibold text-ink m-0 flex items-center gap-2">
          <Check className="w-4 h-4 text-ok" /> {versionLabel} accepted
        </p>
        <p className="text-[13px] text-ink-3 mt-1 mb-5">Choose where and when to publish it.</p>

        <div className="nx-field">
          <label>Channel</label>
          <div className="flex flex-wrap gap-[7px]">
            {PUBLISH_CHANNELS.map(c => (
              <button key={c} type="button" aria-pressed={channel === c} className={`nx-chip ${channel === c ? 'active' : ''}`} onClick={() => setChannel(c)}>
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="nx-field">
          <label>Date and time <span className="font-normal text-ink-3">for {channel}</span></label>
          <div className="grid grid-cols-2 gap-[10px]">
            <input type="date" value={date} min={toDateInput(new Date())} onChange={e => { setDate(e.target.value); setError(''); }} aria-label="Publish date" />
            <input type="time" value={time} onChange={e => { setTime(e.target.value); setError(''); }} aria-label="Publish time" />
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2.5">
            {QUICK_SLOTS.map(s => (
              <button key={s.label} type="button" onClick={() => pickQuick(s.at())} className="min-h-0! p-0! bg-transparent! border-0! text-[13px] text-brand font-medium hover:underline cursor-pointer">
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-[13px] text-danger m-0 mb-3" role="alert">{error}</p>}
        <div className="flex items-center justify-between gap-3">
          <button type="button" className="nx-btn ghost sm" onClick={onRegenerate} disabled={isGenerating}>
            <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} /> Regenerate instead
          </button>
          <button type="button" className="nx-btn primary" onClick={submit}>Schedule on {channel}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6 pt-6 border-t border-line-subtle animate-fadeIn">
      <p className="text-[15px] font-semibold text-ink m-0">Happy with {versionLabel}?</p>
      <p className="text-[13px] text-ink-3 mt-1 mb-4">Accept it to schedule, or generate a fresh set of drafts.</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="nx-btn primary" onClick={onAccept}>
          <Check className="w-4 h-4" /> Accept {versionLabel}
        </button>
        <button type="button" className="nx-btn" onClick={onRegenerate} disabled={isGenerating}>
          <RefreshCw className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} /> Regenerate
        </button>
      </div>
    </div>
  );
}
