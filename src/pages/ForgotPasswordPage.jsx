import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function ForgotPasswordPage() {
  const { resetPassword, configured } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    document.title = 'Forgot Password — Care Connect AI';
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setNotice('Please enter your account email address.');
      return;
    }
    if (!configured) {
      setNotice(
        'Supabase Auth is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.'
      );
      return;
    }
    setSubmitting(true);
    const { error } = await resetPassword(email.trim());
    setSubmitting(false);
    setNotice(
      error
        ? error.message || 'Could not send reset email.'
        : 'Password reset link sent if an account exists for this email.'
    );
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link aria-label="Care Connect AI home" to="/">
        <BrandMark />
      </Link>

      <div className="mt-6 w-full max-w-md rounded-3xl border bg-card p-6 shadow-soft sm:p-8">
        <h1 className="text-2xl font-extrabold text-navy">Forgot your password?</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter your email and we&apos;ll send you a link to set a new one.
        </p>

        <div className="mt-6">
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <div>
              <label className="text-sm font-medium leading-none" htmlFor="email">
                Email
              </label>
              <input
                type="email"
                className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                id="email"
                autoComplete="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {notice && (
              <p className="rounded-xl bg-secondary px-3 py-2 text-xs text-secondary-foreground">
                {notice}
              </p>
            )}

            <button
              disabled={submitting}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-6 text-base font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 disabled:opacity-60"
              type="submit"
            >
              {submitting ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
        </div>
      </div>

      <div className="mt-5 text-sm text-muted-foreground">
        <Link className="font-semibold text-primary hover:underline" to="/login">
          Back to login
        </Link>
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        In an emergency call{' '}
        <a href="tel:112" className="font-semibold text-emergency">
          112
        </a>
        .
      </p>
    </div>
  );
}
