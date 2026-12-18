'use client';

// PostListSkeleton — loading placeholder for the public list page.
// Matches the dimensions of `PostCard` (aspect-[16/10] cover + text blocks)
// so the page doesn't shift when real cards mount.

export function PostListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true" aria-label="Loading posts">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-2xl bg-white border border-slate-100 animate-pulse"
        >
          <div className="aspect-[16/10] w-full bg-slate-200" />
          <div className="space-y-3 p-5">
            <div className="flex justify-between">
              <div className="h-4 w-16 rounded-full bg-slate-200" />
              <div className="h-4 w-24 rounded-full bg-slate-200" />
            </div>
            <div className="h-5 w-3/4 rounded bg-slate-200" />
            <div className="h-5 w-1/2 rounded bg-slate-200" />
            <div className="flex items-center gap-3 pt-2">
              <div className="h-8 w-8 rounded-full bg-slate-200" />
              <div className="space-y-1.5">
                <div className="h-3 w-20 rounded bg-slate-200" />
                <div className="h-2.5 w-14 rounded bg-slate-200" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}