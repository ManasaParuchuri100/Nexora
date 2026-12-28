import React from 'react';
import { MagneticButton } from './ui/motion/MagneticButton';

interface FeaturesProps {
  onOpenApp: () => void;
}

const FEATURES = [
  { title: 'Answer instantly', body: 'Reply to enquiries on WhatsApp, Instagram, email and your website using only the answers you approved. Hand over to a person when it matters.' },
  { title: 'Follow up on time', body: 'Overdue, today and upcoming follow-ups in one queue, with AI drafts that wait for your approval and calls booked on Zoom, Meet or Teams.' },
  { title: 'Create and schedule', body: 'Turn a short brief into drafts, edit and approve them, then drag them across a calendar to publish at the right time.' },
  { title: 'Plan campaigns', body: 'Choose the goal, audience, offer and channels. Get a roadmap, a content plan and clear next steps in one place.' },
  { title: 'See what works', body: 'Leads, channels and funnel in one view, with insights that show their evidence instead of just a score.' },
  { title: 'Stay ahead of the market', body: 'Public competitor changes and rising searches become recommendations you can approve, act on and measure.' },
];

export default function Features({ onOpenApp }: FeaturesProps) {
  return (
    <section id="features" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
      <div className="max-w-[640px]">
        <h2 className="text-[32px] sm:text-[36px] leading-[1.15] font-semibold tracking-[-0.025em] text-ink">One workspace from first message to won deal.</h2>
        <p className="mt-4 text-[16px] leading-[1.6] text-ink-2">Everything a small team needs to capture, qualify and convert, without stitching tools together.</p>
      </div>
      <dl className="mt-12 grid gap-x-16 gap-y-10 md:grid-cols-2 m-0">
        {FEATURES.map(f => (
          <div key={f.title}>
            <dt className="text-[17px] font-semibold text-ink">{f.title}</dt>
            <dd className="mt-2 ml-0 text-[15px] leading-[1.65] text-ink-2 max-w-[520px]">{f.body}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-12">
        <MagneticButton onClick={onOpenApp} className="primary">Start setting up</MagneticButton>
      </div>
    </section>
  );
}
