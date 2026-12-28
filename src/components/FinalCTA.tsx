import React from 'react';
import { MagneticButton } from './ui/motion/MagneticButton';

interface FinalCTAProps {
  onGetStarted: () => void;
}

export default function FinalCTA({ onGetStarted }: FinalCTAProps) {
  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pb-20 sm:pb-28 text-center">
      <h2 className="text-[28px] sm:text-[36px] leading-[1.15] font-semibold tracking-[-0.025em] text-ink max-w-[640px] mx-auto">Give every enquiry a fast, correct answer.</h2>
      <p className="mt-4 text-[16px] text-ink-2 max-w-[520px] mx-auto leading-[1.6]">Set up in minutes. Nothing reaches a customer until you say so.</p>
      <div className="mt-8"><MagneticButton onClick={onGetStarted} className="primary h-12 px-6 text-[15px]">Get started</MagneticButton></div>
    </section>
  );
}
