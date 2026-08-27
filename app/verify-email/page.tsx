'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';
import { AuthInput } from '@/components/auth/AuthInput';
import { AuthPageShell } from '@/components/auth/AuthPageShell';
import { AuthStepIndicator } from '@/components/auth/AuthStepIndicator';
import { AuthSubmitButton } from '@/components/auth/AuthSubmitButton';
import { PageSkeleton } from '@/components/auth/PageSkeleton';
import { SocialProofLine } from '@/components/auth/SocialProofLine';
import { verifyEmail } from '@/lib/api/auth';
import { useSubmitting } from '@/lib/hooks/useSubmitting';
import { PAGE_CHIP, PAGE_TITLES, STEP_LABELS } from '@/config/auth';

export default function VerifyEmailPage() {
  // useSearchParams() in Next.js 14 returns null during SSR when not wrapped in
  // <Suspense>, which would mismatch the initial render after hydration. Wrapping
  // the form in Suspense keeps the search params consistent across SSR and CSR.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <VerifyEmailForm />
    </Suspense>
  );
}

function VerifyEmailForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { hydrated } = useAuth();
  const { submitting, run } = useSubmitting();
  const initialEmail = params.get('email') ?? '';
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [showRegisterCta, setShowRegisterCta] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setShowRegisterCta(false);

    await run(async () => {
      const res = await verifyEmail({ email, verificationCode: code });
      if (res.ok) {
        router.push('/login?verified=1');
        return;
      } else if (res.status === 401) {
        setFormError('Invalid code. Please try again.');
      } else if (res.status === 410) {
        setFormError('Verification code expired.');
        setShowRegisterCta(true);
      } else if (res.status === 423) {
        setFormError(
          `Account locked. Try again in ${Math.ceil((res.retryAfter ?? 1800) / 60)} minutes.`,
        );
      } else if (res.status === 429) {
        setFormError('Too many attempts. Please slow down.');
      } else {
        setFormError(res.body.message || 'Verification failed.');
      }
    });
  }

  if (!hydrated) {
    return <PageSkeleton />;
  }

  return (
    <AuthPageShell
      chip={PAGE_CHIP}
      title={
        <>
          Almost{' '}
          <span className="bg-gradient-to-r from-brand-accent to-amber-300 bg-clip-text text-transparent">
            there
          </span>
        </>
      }
      subtitle={PAGE_TITLES.verifyEmail.subtitle}
      footer={
        <>
          Already verified?{' '}
          <Link
            href="/login"
            className="text-brand-primary hover:underline font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded"
          >
            Sign in
          </Link>
        </>
      }
      ariaLabel="Verify email"
    >
      <AuthStepIndicator currentStep={2} labels={STEP_LABELS} />

      <form
        onSubmit={onSubmit}
        className="space-y-5"
        aria-label="Verify email form"
        noValidate
      >
        {formError && (
          <AuthErrorBanner
            variant="error"
            message={formError}
            cta={
              showRegisterCta
                ? { label: 'Register Again', href: '/register' }
                : undefined
            }
          />
        )}

        <AuthInput
          id="email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          inputMode="email"
          required
          disabled={submitting}
          placeholder="you@example.com"
        />

        <AuthInput
          id="code"
          label="6-digit code"
          type="text"
          value={code}
          onChange={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          disabled={submitting}
          placeholder="000000"
          isCode
        />

        <AuthSubmitButton submitting={submitting} submittingText="Verifying…" icon={<KeyRound size={16} />}>
          Verify email
        </AuthSubmitButton>
      </form>

      <SocialProofLine />
    </AuthPageShell>
  );
}