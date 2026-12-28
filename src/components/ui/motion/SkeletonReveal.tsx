import React, { useEffect, useRef, useState } from 'react';

interface SkeletonRevealProps {
  loading: boolean;
  /** Placeholder shown while loading. */
  skeleton: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Hands a skeleton over to its content with no hard swap. A band of shimmer sweeps across: behind
 * it the skeleton is wiped away and the content is uncovered by the same sweep.
 */
export function SkeletonReveal({ loading, skeleton, children, className = '' }: SkeletonRevealProps) {
  const [phase, setPhase] = useState<'loading' | 'reveal' | 'done'>(loading ? 'loading' : 'done');
  const prev = useRef(loading);

  useEffect(() => {
    if (prev.current && !loading) {
      setPhase('reveal');
      const t = window.setTimeout(() => setPhase('done'), 900);
      prev.current = loading;
      return () => window.clearTimeout(t);
    }
    if (!prev.current && loading) setPhase('loading');
    prev.current = loading;
  }, [loading]);

  if (phase === 'done') return <div className={className}>{children}</div>;

  return (
    <div className={`nx-reveal ${className}`} aria-busy={phase === 'loading' || undefined}>
      {phase === 'reveal' && <div className="nx-reveal-in">{children}</div>}
      <div className={`nx-reveal-skel ${phase === 'reveal' ? 'nx-reveal-out' : ''}`} role="status" aria-label="Loading">{skeleton}</div>
      {phase === 'reveal' && <div className="nx-reveal-band" aria-hidden="true" />}
    </div>
  );
}
