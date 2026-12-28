import React from 'react';

/** A placeholder for content that is still loading. The shimmer is a moving band, and stops for reduced motion. */
export function Skeleton({ className = '', lines = 1 }: { className?: string; lines?: number }) {
  return (
    <div className={`grid gap-2 ${className}`} role="status" aria-label="Loading">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={`h-3.5 nx-shimmer ${i === lines - 1 && lines > 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}

/** A table shaped placeholder: a header strip and rows of bars. */
export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-hidden="true">
      <div className="flex items-center gap-6 px-6 py-[18px]">
        {[96, 64, 56, 80, 72, 56].map((w, i) => <div key={i} className="h-3 nx-shimmer" style={{ width: w }} />)}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-6 px-6 py-[20px]">
          <div className="w-4 h-4 nx-shimmer shrink-0" />
          <div className="grid gap-1.5 w-[200px] shrink-0">
            <div className="h-4 w-32 nx-shimmer" />
            <div className="h-3 w-20 nx-shimmer" />
          </div>
          <div className="h-5 w-16 nx-shimmer rounded-full" />
          <div className="h-5 w-14 nx-shimmer" />
          <div className="h-5 w-24 nx-shimmer rounded-full" />
          <div className="h-4 w-16 nx-shimmer ml-auto" />
        </div>
      ))}
    </div>
  );
}
