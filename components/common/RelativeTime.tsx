'use client';

import { useEffect, useState } from 'react';
import { formatRelativeTime } from '@/lib/utils/time';

/**
 * Client-only relative-time renderer. Solves a Next.js 14 App Router hydration
 * mismatch where:
 *
 *   - The parent component is a Server Component (or a Client Component
 *     pre-rendered during SSR/RSC streaming) that produces text via
 *     `formatRelativeTime(iso)` — calling `Date.now()` on the server.
 *   - The Client Component hydrates a few hundred milliseconds later and
 *     re-evaluates `formatRelativeTime(iso)` — calling `Date.now()` again,
 *     potentially crossing a minute/hour boundary and producing different
 *     text ("2h ago" vs "1h ago", or "59m ago" vs "1h ago").
 *
 * Strategy: render an EMPTY span during SSR + first hydration frame, then
 *     populate text on `useEffect` (which only runs on the client). Server
 *     and client agree on the empty placeholder, so React's hydration check
 *     passes; the actual text appears after hydration without mismatching.
 */
export function RelativeTime({ iso }: { iso: string }) {
  const [text, setText] = useState<string>('');

  useEffect(() => {
    setText(formatRelativeTime(iso));
  }, [iso]);

  // suppressHydrationWarning is belt-and-suspenders in case the first effect
  // tick fires before React's hydration diff completes (rare but possible on
  // concurrent rendering with Suspense streaming).
  return <span suppressHydrationWarning>{text}</span>;
}