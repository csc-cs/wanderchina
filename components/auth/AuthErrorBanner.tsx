'use client';

import { X } from 'lucide-react';

export type AuthBannerVariant = 'error' | 'info' | 'success';

export interface AuthErrorBannerProps {
  variant: AuthBannerVariant;
  message: string;
  onDismiss?: () => void;
  testId?: string;
  cta?: { label: string; onClick?: () => void; href?: string };
}

const VARIANT_STYLES: Record<AuthBannerVariant, { container: string; role: string }> = {
  error: {
    container: 'bg-rose-50 border-rose-200 text-rose-800',
    role: 'alert',
  },
  info: {
    container: 'bg-amber-50 border-amber-200 text-amber-900',
    role: 'status',
  },
  success: {
    container: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    role: 'status',
  },
};

export function AuthErrorBanner({
  variant,
  message,
  onDismiss,
  testId,
  cta,
}: AuthErrorBannerProps) {
  const style = VARIANT_STYLES[variant];

  return (
    <div
      role={style.role}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      data-testid={testId}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${style.container}`}
    >
      <span className="flex-1">
        {message}
        {cta && (
          <>
            {' '}
            {cta.href ? (
              <a
                href={cta.href}
                className="font-medium underline underline-offset-2 hover:no-underline"
              >
                {cta.label}
              </a>
            ) : (
              <button
                type="button"
                onClick={cta.onClick}
                className="font-medium underline underline-offset-2 hover:no-underline"
              >
                {cta.label}
              </button>
            )}
          </>
        )}
      </span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="shrink-0 rounded-md p-0.5 opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
