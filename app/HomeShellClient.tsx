'use client';

import { useEffect, useState } from 'react';
import { Hero } from '@/components/homepage/Hero';
import { FeatureNav } from '@/components/homepage/FeatureNav';
import { CityQuickEntry } from '@/components/homepage/CityQuickEntry';
import { HotPosts } from '@/components/homepage/HotPosts';
import { HotSpots } from '@/components/homepage/HotSpots';
import { Explore } from '@/components/homepage/Explore';
import { AiEntry } from '@/components/homepage/AiEntry';
import { AiAssistantModal } from '@/components/homepage/AiAssistantModal';
import { Footer } from '@/components/layout/Footer';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';

/**
 * Translation-safe hydration strategy.
 *
 * Problem: when the browser auto-translates the page (e.g. Chrome with Chinese
 * locale auto-translating an English page), it rewrites text/attribute values
 * in the SSR HTML before React can hydrate. React then sees the translated DOM
 * (alt="中国风景") against its own render (alt="China landscape") and aborts
 * hydration at the root.
 *
 * Fix: defer real content rendering to AFTER the first client mount via a
 * `mounted` flag. Both SSR and the first client render produce an empty
 * placeholder, so hydration always matches; React only renders the actual UI
 * after `useEffect` runs, by which point React owns the DOM and any further
 * translation passes are non-destructive (no hydration check fires).
 *
 * Trade-off: a brief (~50–150ms) blank-screen flash on first paint, in
 * exchange for full compatibility with browser auto-translation.
 */
export function HomeShellClient() {
  const [mounted, setMounted] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    // SSR + first hydration frame: same empty shell on both sides → no mismatch.
    return <div className="min-h-screen bg-white" aria-hidden="true" />;
  }

  return (
    <>
      <Hero onAiClick={() => setAiOpen(true)} />
      <main className="bg-brand-surface">
        <ErrorBoundary>
          <FeatureNav />
        </ErrorBoundary>
        <ErrorBoundary>
          <CityQuickEntry />
        </ErrorBoundary>
        <ErrorBoundary>
          <HotPosts />
        </ErrorBoundary>
        <ErrorBoundary>
          <HotSpots />
        </ErrorBoundary>
        <ErrorBoundary>
          <Explore />
        </ErrorBoundary>
      </main>
      <Footer />
      <AiEntry onOpen={() => setAiOpen(true)} />
      <AiAssistantModal open={aiOpen} onClose={() => setAiOpen(false)} />
    </>
  );
}