// Auth-page copy + social proof + step labels.
// Centralizes strings previously hardcoded across app/login, app/register,
// app/verify-email so brand-aligned rewrites can iterate without grepping
// three files. Same brand numbers as Hero (see components/homepage/Hero.tsx).
//
// All `title` values are plain strings — AuthPageShell accepts string
// (React.ReactNode is a superset of string), so no React import needed here.

export const PAGE_TITLES = {
  login: {
    title: 'Welcome back to China',
    subtitle: 'Sign in to keep exploring — guides, stories, and your AI travel planner.',
  },
  register: {
    title: 'Start your China journey',
    subtitle: 'Two minutes to set up. We\'ll send a 6-digit code to verify your email.',
  },
  verifyEmail: {
    title: 'Almost there',
    subtitle: 'Enter the 6-digit code we just sent to your inbox.',
  },
} as const;

export const PAGE_CHIP = 'For English-speaking travelers';

// Reuses the same numbers shown in components/homepage/Hero.tsx social proof
// block — single source of brand truth.
export const SOCIAL_PROOF = {
  rating: '4.9',
  travelers: '12,000+',
  cities: '50+',
  line: 'Trusted by travelers · 4.9 ★ · 12,000+ explorers · 50+ cities',
} as const;

export const STEP_LABELS = ['Create account', 'Verify email'] as const;