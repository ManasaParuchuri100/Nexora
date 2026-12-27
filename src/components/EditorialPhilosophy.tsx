import React from 'react';

const POINTS = [
  { title: 'Approved knowledge only', body: 'The AI answers from what you approved. When it is not sure, it says so and hands over to a person.' },
  { title: 'People stay in charge', body: 'A conversation is owned by the AI or by a person, never both. Taking over pauses the AI straight away.' },
  { title: 'Everything is recorded', body: 'Every reply, follow-up and change is logged, so you can see what happened and why.' },
];

export default function EditorialPhilosophy() {
  return (
    <section id="about" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
      <div className="max-w-[640px]">
        <h2 className="text-[32px] sm:text-[36px] leading-[1.15] font-semibold tracking-[-0.025em] text-ink">Automation you can explain to a customer.</h2>
        <p className="mt-4 text-[16px] leading-[1.6] text-ink-2">Speed matters, but so does being right. Nexora is built so you always know what it will say and who is responsible.</p>
      </div>
      <dl className="mt-12 grid gap-y-8 m-0">
        {POINTS.map(p => (
          <div key={p.title} className="grid gap-2 md:grid-cols-[280px_1fr] md:gap-12">
            <dt className="text-[17px] font-semibold text-ink">{p.title}</dt>
            <dd className="m-0 text-[15px] leading-[1.65] text-ink-2 max-w-[560px]">{p.body}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
