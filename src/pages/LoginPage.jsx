import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { BrandMark } from '../components/BrandMark.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function LoginPage() {
  const { signIn, configured } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    document.title = 'Login — Care Connect AI';
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password.trim()) {
      setNotice('Please enter your email or mobile number and password.');
      return;
    }

    if (!configured) {
      setNotice(
        'Supabase Auth is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local to sign in.'
      );
      return;
    }

    setSubmitting(true);
    setNotice('');
    const { error } = await signIn(identifier.trim(), password);
    setSubmitting(false);

    if (error) {
      setNotice(error.message || 'Unable to sign in. Please verify your credentials.');
      return;
    }

    navigate('/dashboard');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link aria-label="Care Connect AI home" to="/">
        <BrandMark />
      </Link>

      <div className="mt-6 w-full max-w-md rounded-3xl border bg-card p-6 shadow-soft sm:p-8">
        <h1 className="text-2xl font-extrabold text-navy">Welcome back</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Log in to continue to your dashboard.
        </p>

        <div className="mt-6">
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <div>
              <label className="text-sm font-medium leading-none" htmlFor="identifier">
                Email or mobile number
              </label>
              <input
                className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                id="identifier"
                inputMode="email"
                autoComplete="username"
                placeholder="you@example.com or 98765 43210"
                type="text"
                name="identifier"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Use the email or mobile number saved in your profile, with your usual
                password.
              </p>
            </div>

            <div>
              <label className="text-sm font-medium leading-none" htmlFor="password">
                Password
              </label>
              <input
                className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                id="password"
                autoComplete="current-password"
                type="password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={rememberMe}
                  onClick={() => setRememberMe((v) => !v)}
                  className={`grid size-4 shrink-0 cursor-pointer place-content-center rounded-sm border border-primary shadow focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring ${
                    rememberMe ? 'bg-primary text-primary-foreground' : 'bg-transparent'
                  }`}
                >
                  {rememberMe && <Check className="size-3.5" aria-hidden="true" />}
                </button>
                Remember Me
              </label>

              <Link
                className="text-sm font-medium text-primary hover:underline"
                to="/forgot-password"
              >
                Forgot Password?
              </Link>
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
              {submitting ? 'Signing in...' : 'Login'}
            </button>
          </form>
        </div>
      </div>

      <div className="mt-5 text-sm text-muted-foreground">
        New here?{' '}
        <Link className="font-semibold text-primary hover:underline" to="/register">
          Create an account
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
