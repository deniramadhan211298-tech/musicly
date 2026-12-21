import React from 'react';

export function QuickGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] sm:gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex h-14 items-center gap-3 overflow-hidden rounded-lg bg-white/[0.04] pr-3">
          <div className="h-14 w-14 shrink-0 skeleton-shimmer" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-4/5 rounded skeleton-shimmer" />
            <div className="h-2.5 w-1/2 rounded skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(168px,1fr))]">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl bg-white/[0.03] p-3">
          <div className="mb-3 aspect-square w-full rounded-lg skeleton-shimmer" />
          <div className="mb-2 h-3.5 w-4/5 rounded skeleton-shimmer" />
          <div className="h-3 w-3/5 rounded skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function TrackListSkeleton({ count = 8 }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-xl px-3 py-2.5">
          <div className="h-11 w-11 shrink-0 rounded-lg skeleton-shimmer" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-2/5 rounded skeleton-shimmer" />
            <div className="h-3 w-1/4 rounded skeleton-shimmer" />
          </div>
          <div className="h-3 w-10 rounded skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}
