import React from 'react';
import { MagneticButton } from './ui/motion/MagneticButton';

interface HowItWorksProps {
  onOpenApp: () => void;
}

const STEPS = [
  { title: 'Tell us about your business', body: 'Your name, what you sell and where you are. It takes about two minutes.' },
  { title: 'Approve what the AI may say', body: 'Nexora drafts answers from your details. Nothing is used until you approve it.' },
  { title: 'Connect a channel and test', body: 'Start with WhatsApp or email. Ask the AI a few questions before customers do.' },
  { title: 'Activate and stay in control', body: 'Turn it on when you are ready. Pause it any time, and take over any conversation.' },
];

export default function HowItWorks({ onOpenApp }: HowItWorksProps) {
  return (
    <section id="how-it-works" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
      <div className="max-w-[640px]">
        <h2 className="text-[32px] sm:text-[36px] leading-[1.15] font-semibold tracking-[-0.025em] text-ink">Ready in four steps, on your terms.</h2>
      </div>
      <ol className="mt-10 grid gap-x-16 gap-y-8 md:grid-cols-2 p-0 m-0 list-none">
        {STEPS.map(s => (
          <li key={s.title}>
            <h3 className="text-[17px] font-semibold text-ink m-0">{s.title}</h3>
            <p className="mt-2 mb-0 text-[15px] leading-[1.65] text-ink-2 max-w-[520px]">{s.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-10">
        <MagneticButton onClick={onOpenApp} className="primary">Get started</MagneticButton>
      </div>
    </section>
  );
}
