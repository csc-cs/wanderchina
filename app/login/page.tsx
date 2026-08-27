'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { LogIn } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';
import { AuthInput } from '@/components/auth/AuthInput';
import { AuthPageShell } from '@/components/auth/AuthPageShell';
import { AuthSubmitButton } from '@/components/auth/AuthSubmitButton';
import { PageSkeleton } from '@/components/auth/PageSkeleton';
import { SocialProofLine } from '@/components/auth/SocialProofLine';
import { login, safeRedirectTarget } from '@/lib/api/auth';
import { useSubmitting } from '@/lib/hooks/useSubmitting';
import { PAGE_CHIP, PAGE_TITLES } from '@/config/auth';

export default function LoginPage() {
  // useSearchParams() in Next.js 14 returns null during SSR when not wrapped in
  // <Suspense>, which would mismatch the initial render after hydration. Wrapping
  // the form in Suspense opts the route into client-aware SSR for this subtree
  // and gives us a consistent first paint.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { signIn, isAuthenticated, hydrated } = useAuth();
  const verified = params.get('verified') === '1';
  const redirectTo = safeRedirectTarget(params.get('redirect'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(
    verified ? 'Email verified! Please sign in.' : null,
  );

  const { submitting, run } = useSubmitting();

  // Already-authenticated users bounce home (only after hydration so we don't
  // falsely redirect on first paint).
  useEffect(() => {
    if (hydrated && isAuthenticated) {
      router.replace('/');
    }
  }, [hydrated, isAuthenticated, router]);

  function clearErrors() {
    setFormError(null);
    setEmailError(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    clearErrors();
    await run(async () => {
      const res = await login({ email, password });
      if (res.ok && res.body.data) {
        // JWT was set as httpOnly cookie by the backend; we only need to persist the user.
        signIn(res.body.data.user);
        router.replace(redirectTo ?? '/');
        return;
      }
      // Map API errors to user-friendly messages.
      if (res.status === 400) {
        setFormError(res.body.message);
      } else if (res.status === 401) {
        setFormError('Invalid email or password.');
      } else if (res.status === 403) {
        setFormError('Email not verified. Please check your inbox.');
      } else if (res.status === 423) {
        setFormError(
          `Account locked. Try again in ${Math.ceil((res.retryAfter ?? 1800) / 60)} minutes.`,
        );
      } else if (res.status === 429) {
        setFormError('Too many attempts. Please slow down.');
      } else {
        setFormError(res.body.message || 'Login failed. Please try again.');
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
          Welcome back to{' '}
          <span className="bg-gradient-to-r from-brand-accent to-amber-300 bg-clip-text text-transparent">
            China
          </span>
        </>
      }
      subtitle={PAGE_TITLES.login.subtitle}
      footer={
        <>
          New to WanderChina?{' '}
          <Link
            href="/register"
            className="text-brand-primary hover:underline font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded"
          >
            Create an account
          </Link>
        </>
      }
      ariaLabel="Sign in"
    >
      <form
        onSubmit={onSubmit}
        className="space-y-5"
        aria-label="Sign in form"
        noValidate
      >
        {successMsg && (
          <AuthErrorBanner variant="success" message={successMsg} onDismiss={() => setSuccessMsg(null)} />
        )}

        {formError && <AuthErrorBanner variant="error" message={formError} />}

        <AuthInput
          id="email"
          label="Email"
          type="email"
          value={email}
          onChange={(v) => {
            setEmail(v);
            if (emailError) setEmailError(null);
          }}
          autoComplete="email"
          inputMode="email"
          required
          disabled={submitting}
          placeholder="you@example.com"
          error={emailError}
          hint="We'll never share your email."
        />

        <AuthInput
          id="password"
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          required
          disabled={submitting}
          placeholder="••••••••"
        />

        <AuthSubmitButton submitting={submitting} submittingText="Signing in…" icon={<LogIn size={16} />}>
          Sign in
        </AuthSubmitButton>
      </form>

      <SocialProofLine />
    </AuthPageShell>
  );
}