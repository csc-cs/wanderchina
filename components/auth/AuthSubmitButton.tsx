'use client';

import type { ReactNode } from 'react';

export interface AuthSubmitButtonProps {
  children: ReactNode;
  submitting: boolean;
  /** Text shown while submitting (e.g. "Signing in…"). */
  submittingText: string;
  /** Optional leading icon (emoji string or lucide-react component). */
  icon?: ReactNode;
  /** Optional className override. */
  className?: string;
}

export function AuthSubmitButton({
  children,
  submitting,
  submittingText,
  icon,
  className,
}: AuthSubmitButtonProps) {
  const classes = [
    'w-full min-h-[44px] rounded-full bg-brand-primary px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-all hover:scale-[1.02] motion-reduce:hover:scale-100',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type="submit" disabled={submitting} aria-busy={submitting} className={classes}>
      <span className="inline-flex items-center justify-center gap-2">
        {icon && <span aria-hidden="true">{icon}</span>}
        <span>{submitting ? submittingText : children}</span>
      </span>
    </button>
  );
}