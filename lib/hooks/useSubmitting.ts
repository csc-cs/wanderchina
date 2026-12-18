'use client';

import { useCallback, useState } from 'react';

/**
 * Shared "is this form submission in flight?" hook used by the auth pages.
 * Returns { submitting, run } — `run` sets submitting=true, awaits fn, then resets
 * to false unless the component unmounts before completion (in which case the
 * setter is a no-op via React's mounted check).
 */
export function useSubmitting() {
  const [submitting, setSubmitting] = useState(false);

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (submitting) return undefined;
    setSubmitting(true);
    try {
      return await fn();
    } finally {
      setSubmitting(false);
    }
  }, [submitting]);

  return { submitting, run } as const;
}
