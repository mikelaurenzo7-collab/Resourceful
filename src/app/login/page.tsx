'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import Button from '@/components/ui/Button';
import Wordmark from '@/components/ui/Wordmark';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirect') || '/dashboard';
  const redirect = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/dashboard';
  const callbackError = searchParams.get('error');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(() => {
    if (callbackError === 'link_expired') return 'Your sign-in link has expired. Please request a new one or sign in with your password.';
    if (callbackError === 'missing_code') return 'Invalid sign-in link. Please try again or sign in with your password.';
    return '';
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !supabaseKey) {
        throw new Error('Supabase is not configured. Run the setup script first.');
      }

      const supabase = createBrowserClient(supabaseUrl, supabaseKey);

      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        if (authError.message.includes('schema') || authError.message.includes('relation')) {
          throw new Error('A temporary system error occurred. Please try again in a few minutes.');
        }
        if (authError.message.includes('Email not confirmed')) {
          throw new Error('Please check your email and confirm your account before signing in.');
        }
        if (authError.message.includes('Invalid login credentials')) {
          throw new Error('Invalid email or password. Please try again.');
        }
        throw new Error('Unable to sign in. Please check your credentials and try again.');
      }

      router.push(redirect);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-deep">
      <div className="mx-auto grid min-h-screen max-w-5xl lg:grid-cols-2">
        <section className="flex flex-col justify-center px-6 py-12 sm:px-10">
          <a href="/" className="mb-8 inline-flex">
            <Wordmark className="text-base" />
          </a>
          <p className="rf-kicker">Case file access</p>
          <h1 className="mt-3 font-display text-4xl text-cream">Open the file and see the next step.</h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-cream/60">
            Sign in to see where the case stands, the deadline, missing evidence, and what happens after the next action.
          </p>
          <dl className="mt-8 space-y-3 text-sm">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold">Where is my case</dt>
              <dd className="mt-1 text-cream/70">One dashboard for the current file and earlier cases.</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold">What happens next</dt>
              <dd className="mt-1 text-cream/70">Workfile review, filing proof, hearing prep, and the decision.</dd>
            </div>
          </dl>
        </section>

        <section className="flex items-center px-6 py-12 sm:px-10">
          <div className="w-full">
            <form onSubmit={handleSubmit} className="rounded-file border border-gold/15 bg-navy-light/40 p-6 space-y-5 sm:p-8">
              {error && (
                <div role="alert" className="rounded-lg border border-red-500/20 bg-red-900/20 p-3 text-sm text-red-400">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-medium text-cream/80">
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                  className="w-full rounded-md border border-gold/20 bg-navy-deep/60 px-4 py-3 text-cream placeholder:text-cream/30 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/15"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor="password" className="block text-sm font-medium text-cream/80">
                    Password
                  </label>
                  <a href="/auth/reset-password" className="text-xs text-gold/70 hover:text-gold">
                    Forgot password?
                  </a>
                </div>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  className="w-full rounded-md border border-gold/20 bg-navy-deep/60 px-4 py-3 text-cream placeholder:text-cream/30 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/15"
                />
              </div>

              <Button type="submit" size="lg" fullWidth loading={loading}>
                Sign in to the case file
              </Button>
            </form>

            <p className="mt-6 text-sm text-cream/40">
              Don&apos;t have an account?{' '}
              <a href="/signup" className="font-medium text-gold hover:text-gold-light">
                Create one
              </a>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-navy-deep">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gold/30 border-t-gold" />
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
