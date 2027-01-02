import React, { useState } from 'react';
import { Card, TabProps } from './shared';
import { getWorkingHours } from '../../../data/setup';

interface Faq { id: string; q: string; keys: string[]; a: string }
const FAQS: Faq[] = [
  { id: 'hours', q: 'Opening hours', keys: ['hour', 'open', 'timing', 'when are you'], a: '' },
  { id: 'delivery', q: 'Delivery', keys: ['deliver', 'ship', 'courier'], a: 'We ship across India. Delivery takes 4 to 6 days.' },
  { id: 'location', q: 'Location', keys: ['where', 'address', 'location', 'visit'], a: 'Our studio is at 14 MG Road. You are welcome to visit by appointment.' },
];
const ESCALATE = ['price', 'pricing', 'cost', 'discount', 'refund', 'complaint', 'legal'];
const BOOK = ['book', 'appointment', 'call', 'visit', 'demo', 'schedule'];

/** Try one enquiry before the agent talks to a customer. Nothing here is sent. */
export default function TestEnquiry({ cfg }: Pick<TabProps, 'cfg'>) {
  const [text, setText] = useState('What are your opening hours?');
  const [out, setOut] = useState<null | { kind: 'faq' | 'handoff' | 'book' | 'none'; faq?: Faq; reason?: string }>(null);

  const run = () => {
    const t = text.toLowerCase();
    if (ESCALATE.some(k => t.includes(k))) return setOut({ kind: 'handoff', reason: 'Pricing, refunds and complaints are not answered by the AI. A person takes over.' });
    const faq = FAQS.find(f => f.keys.some(k => t.includes(k)));
    if (BOOK.some(k => t.includes(k)) && !faq) return setOut({ kind: 'book' });
    if (faq) return setOut({ kind: 'faq', faq });
    setOut({ kind: 'none' });
  };

  return (
    <Card title="Try a test enquiry" sub="See what the agent would do before it speaks to a customer. Nothing is sent.">
      <div className="nx-create grid gap-3">
        <div className="flex flex-wrap gap-2">
          <input value={text} onChange={e => { setText(e.target.value); setOut(null); }} aria-label="Test enquiry" className="flex-1 min-w-[240px]" placeholder="Type a customer question" onKeyDown={e => e.key === 'Enter' && run()} />
          <button type="button" className="nx-btn primary" onClick={run}>Test it</button>
        </div>
        <div className="flex flex-wrap gap-[7px]">
          {['What are your opening hours?', 'Do you deliver?', 'How much does it cost?', 'Can I book a visit tomorrow?'].map(x => (
            <button key={x} type="button" className="nx-chip" onClick={() => { setText(x); setOut(null); }}>{x}</button>
          ))}
        </div>
        {out && (
          <div className="rounded-[10px] bg-surface-raised p-4 text-[14px] text-ink-2" role="status">
            {out.kind === 'faq' && out.faq && (<>
              <p className="m-0 text-[12px] text-ink-3">Answered from approved FAQ: {out.faq.q}</p>
              <p className="m-0 mt-1 text-ink">{out.faq.id === 'hours' ? `We are open ${getWorkingHours()}.` : out.faq.a} {cfg.signOff && `— ${cfg.signOff}`}</p>
              <p className="m-0 mt-2 text-[12px] text-ink-3">{cfg.on ? 'The AI would send this reply.' : 'AI replies are paused, so this would wait for a person.'}</p>
            </>)}
            {out.kind === 'handoff' && (<>
              <p className="m-0 font-medium text-ink">Handed to a person</p>
              <p className="m-0 mt-1">{out.reason}</p>
            </>)}
            {out.kind === 'book' && (<>
              <p className="m-0 font-medium text-ink">Booking preview</p>
              <p className="m-0 mt-1">The agent would offer open slots. A booking link sent is not a confirmed appointment, so it stays "link sent" until the customer confirms.</p>
            </>)}
            {out.kind === 'none' && (<>
              <p className="m-0 font-medium text-ink">No approved answer found</p>
              <p className="m-0 mt-1">The agent would not guess. It hands the chat to a person.</p>
            </>)}
          </div>
        )}
      </div>
    </Card>
  );
}
