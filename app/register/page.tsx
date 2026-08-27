'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserPlus, KeyRound } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';
import { AuthInput } from '@/components/auth/AuthInput';
import { AuthPageShell } from '@/components/auth/AuthPageShell';
import { AuthStepIndicator } from '@/components/auth/AuthStepIndicator';
import { AuthSubmitButton } from '@/components/auth/AuthSubmitButton';
import { SocialProofLine } from '@/components/auth/SocialProofLine';
import { register, verifyEmail } from '@/lib/api/auth';
import { useSubmitting } from '@/lib/hooks/useSubmitting';
import { PAGE_CHIP, PAGE_TITLES, STEP_LABELS } from '@/config/auth';

type Step = 'register' | 'verify';

export default function RegisterPage() {
  const router = useRouter();
  const { hydrated } = useAuth();
  const { submitting, run } = useSubmitting();
  const [step, setStep] = useState<Step>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);

  // Hydrated unified to useAuth().hydrated (was local useState previously).
  // AuthProvider's hydration flag also gates /me rehydration so the form
  // waits for the same condition as Header / login page.
  const isHydrated = hydrated;

  async function onSubmitStep1(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setInfo(null);

    if (password !== confirm) {
      setFormError('Passwords do not match.');
      return;
    }

    await run(async () => {
      const res = await register({ email, password });
      if (res.ok) {
        setInfo('A 6-digit code was sent to your email. Enter it below to activate your account.');
        setStep('verify');
      } else if (res.status === 400) {
        setFormError(res.body.message);
      } else if (res.status === 429) {
        setFormError('Too many attempts. Please slow down.');
      } else {
        setFormError(res.body.message || 'Registration failed.');
      }
    });
  }

  async function onSubmitStep2(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setCodeError(null);

    await run(async () => {
      const res = await verifyEmail({ email, verificationCode: code });
      if (res.ok) {
        setInfo('Email verified! Redirecting to sign in…');
        router.push('/login?verified=1');
        return;
      } else if (res.status === 401) {
        setFormError('Invalid code. Please try again.');
      } else if (res.status === 410) {
        setFormError('Verification code expired. Please start over.');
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

  function resetToStep1() {
    setStep('register');
    setCode('');
    setFormError(null);
    setInfo(null);
  }

  if (!isHydrated) {
    // Reuse PageSkeleton for first paint (same dimensions as AuthPageShell).
    return null; // AuthPageShell handles layout; useAuth() still loading
  }

  return (
    <AuthPageShell
      chip={PAGE_CHIP}
      title={
        <>
          Start your{' '}
          <span className="bg-gradient-to-r from-brand-accent to-amber-300 bg-clip-text text-transparent">
            China
          </span>{' '}
          journey
        </>
      }
      subtitle={PAGE_TITLES.register.subtitle}
      footer={
        <>
          Already have an account?{' '}
          <Link
            href="/login"
            className="text-brand-primary hover:underline font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded"
          >
            Sign in
          </Link>
        </>
      }
      ariaLabel="Create account"
    >
      <AuthStepIndicator currentStep={step === 'register' ? 1 : 2} labels={STEP_LABELS} />

      {step === 'register' ? (
        <form
          onSubmit={onSubmitStep1}
          className="space-y-5"
          aria-label="Create account form"
          noValidate
        >
          {formError && <AuthErrorBanner variant="error" message={formError} />}
          {info && <AuthErrorBanner variant="info" message={info} />}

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
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            required
            disabled={submitting}
            placeholder="At least 8 characters"
            hint="8–64 chars, must include uppercase and lowercase letters."
          />

          <AuthInput
            id="confirm"
            label="Confirm password"
            type="password"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
            required
            disabled={submitting}
            placeholder="Re-enter your password"
          />

          <AuthSubmitButton submitting={submitting} submittingText="Creating account…" icon={<UserPlus size={16} />}>
            Create account
          </AuthSubmitButton>
        </form>
      ) : (
        <form
          onSubmit={onSubmitStep2}
          className="space-y-5"
          aria-label="Email verification form"
          noValidate
        >
          {formError && <AuthErrorBanner variant="error" message={formError} />}
          {info && <AuthErrorBanner variant="info" message={info} />}

          <p className="text-sm text-brand-muted">
            We sent a 6-digit code to{' '}
            <strong className="text-brand-ink">{email}</strong>. Enter it below to activate your account.
          </p>

          <AuthInput
            id="code"
            label="Verification code"
            type="text"
            value={code}
            onChange={(v) => {
              setCode(v.replace(/\D/g, '').slice(0, 6));
              if (codeError) setCodeError(null);
            }}
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            disabled={submitting}
            placeholder="000000"
            error={codeError}
            isCode
          />

          <AuthSubmitButton submitting={submitting} submittingText="Verifying…" icon={<KeyRound size={16} />}>
            Verify email
          </AuthSubmitButton>

          <p className="text-center text-xs text-brand-muted">
            Wrong email?{' '}
            <button
              type="button"
              onClick={resetToStep1}
              className="text-brand-primary hover:underline font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded"
            >
              Start over
            </button>
          </p>
        </form>
      )}

      <SocialProofLine />
    </AuthPageShell>
  );
}