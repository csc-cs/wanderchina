import { SOCIAL_PROOF } from '@/config/auth';

/**
 * Social proof strip reused on the 3 auth pages. Same numbers shown in
 * components/homepage/Hero.tsx (4.9 ★ / 12,000+ / 50+) — kept in sync via
 * config/auth.ts SOCIAL_PROOF so brand voice stays consistent.
 */
export function SocialProofLine() {
  return (
    <p className="mt-6 text-center text-xs text-brand-muted">
      <span aria-hidden="true" className="text-brand-accent">★</span>{' '}
      <span className="font-semibold text-brand-ink">{SOCIAL_PROOF.rating}</span>{' '}
      · Trusted by {SOCIAL_PROOF.travelers} travelers · {SOCIAL_PROOF.cities} cities covered
    </p>
  );
}