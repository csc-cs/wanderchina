import Link from 'next/link';
import type { ReactNode } from 'react';

export interface AuthPageShellProps {
  /** Top chip copy (e.g. "For English-speaking travelers"). */
  chip: string;
  /** Hero-style large title; may include an inline <span> for accent gradient. */
  title: ReactNode;
  subtitle?: string;
  /** Form content rendered inside the white card. */
  children: ReactNode;
  /** Optional footer line below the form (e.g. "New to WanderChina? Create an account"). */
  footer?: ReactNode;
  /** ARIA label for the inner form region. */
  ariaLabel: string;
}

/**
 * Shared layout shell for the 3 auth pages (login / register / verify-email).
 * Provides:
 *   - soft brand-tinted gradient background (NOT Hero's dark gradient —
 *     auth pages are "focus on form", bright background keeps the white
 *     card visually anchored)
 *   - top pill chip with brand-primary/10 background
 *   - hero-style large title with optional accent-gradient <span>
 *   - subtitle
 *   - white rounded-2xl card wrapper with motion-safe slide-up
 *   - footer slot for "New to X?" / "Already have an account?" links
 *
 * ponytail: AuthPageShell uses a soft gradient (from-brand-surface to
 * indigo-50), not Hero's dark gradient — auth pages stay focused on form.
 * Future dark mode / story version: replace bg-gradient classes here only.
 */
export function AuthPageShell({ chip, title, subtitle, children, footer, ariaLabel }: AuthPageShellProps) {
  return (
    <main
      className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-surface via-white to-indigo-50 px-4 py-12"
      aria-label={ariaLabel}
    >
      <div className="w-full max-w-md">
        {/* Top chip — echoes Hero's "For English-speaking travelers" badge */}
        <div className="mb-6 flex justify-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-primary/10 backdrop-blur-sm border border-brand-primary/20 px-4 py-1.5 text-xs sm:text-sm text-brand-primary animate-fade-in motion-reduce:animate-none">
            <span aria-hidden="true">🌏</span>
            <span>{chip}</span>
          </span>
        </div>

        {/* Hero-style title with optional accent gradient */}
        <h1 className="text-center text-[28px] sm:text-4xl md:text-5xl font-bold text-brand-ink tracking-tight mb-3 animate-slide-up motion-reduce:animate-none">
          {title}
        </h1>

        {subtitle && (
          <p className="text-center text-base sm:text-lg text-brand-muted max-w-md mx-auto mb-8 animate-slide-up motion-reduce:animate-none">
            {subtitle}
          </p>
        )}

        {/* White card wrapper */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm space-y-5 animate-slide-up motion-reduce:animate-none">
          {children}
        </div>

        {footer && (
          <div className="mt-6 text-center text-sm text-brand-muted">{footer}</div>
        )}

        {/* WanderChina logo at the bottom — small, unobtrusive link home */}
        <div className="mt-10 text-center">
          <Link
            href="/"
            className="text-sm font-bold tracking-tight text-brand-muted hover:text-brand-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 rounded"
          >
            <span className="text-brand-primary">Wander</span>China
          </Link>
        </div>
      </div>
    </main>
  );
}