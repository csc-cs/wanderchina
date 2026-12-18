'use client';

/**
 * Page-level hydration skeleton for auth pages.
 * Rendered while useAuth().hydrated === false; replaced by the real form on next render.
 * Same outer dimensions as the real page so there's no layout shift.
 */
export function PageSkeleton() {
  return (
    <main
      className="min-h-screen flex items-center justify-center bg-brand-surface px-4 py-12"
      data-testid="page-skeleton"
      aria-hidden="true"
    >
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <div className="h-8 w-40 rounded bg-slate-200 animate-pulse" />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-5">
          <div className="space-y-2">
            <div className="h-3 w-12 rounded bg-slate-200 animate-pulse" />
            <div className="h-10 w-full rounded-lg bg-slate-200 animate-pulse" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-16 rounded bg-slate-200 animate-pulse" />
            <div className="h-10 w-full rounded-lg bg-slate-200 animate-pulse" />
          </div>
          <div className="h-10 w-full rounded-full bg-slate-200 animate-pulse" />
          <div className="h-3 w-3/4 mx-auto rounded bg-slate-200 animate-pulse" />
        </div>
      </div>
    </main>
  );
}
