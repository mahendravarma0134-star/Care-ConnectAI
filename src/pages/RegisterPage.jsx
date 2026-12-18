import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function RegisterPage() {
  const { signUp, configured } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    dateOfBirth: '',
    gender: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    document.title = 'Create Account — Care Connect AI';
  }, []);

  const updateField = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email.trim() || !form.password) {
      setNotice('Email and password are required.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setNotice('Passwords do not match.');
      return;
    }
    if (!configured) {
      setNotice(
        'Supabase Auth is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.'
      );
      return;
    }

    setSubmitting(true);
    setNotice('');
    const { data, error } = await signUp({
      email: form.email.trim(),
      password: form.password,
      metadata: {
        full_name: form.fullName,
        date_of_birth: form.dateOfBirth,
        gender: form.gender,
        phone: form.phone,
      },
    });
    setSubmitting(false);

    if (error) {
      setNotice(error.message || 'Sign up failed.');
      return;
    }

    if (data?.session) {
      navigate('/dashboard');
    } else {
      setNotice('Account created. Check your email to verify your address before logging in.');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link aria-label="Care Connect AI home" to="/">
        <BrandMark />
      </Link>

      <div className="mt-6 w-full max-w-md rounded-3xl border bg-card p-6 shadow-soft sm:p-8">
        <h1 className="text-2xl font-extrabold text-navy">Create your account</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your details stay private and are only visible to you.
        </p>

        <div className="mt-6">
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <div>
              <label className="text-sm font-medium leading-none" htmlFor="fullName">
                Full Name
              </label>
              <input
                className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                id="fullName"
                autoComplete="name"
                name="fullName"
                value={form.fullName}
                onChange={updateField('fullName')}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-medium leading-none" htmlFor="dateOfBirth">
                  Date of Birth
                </label>
                <input
                  className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                  id="dateOfBirth"
                  max="2026-12-17"
                  type="date"
                  name="dateOfBirth"
                  value={form.dateOfBirth}
                  onChange={updateField('dateOfBirth')}
                />
              </div>

              <div>
                <label className="text-sm font-medium leading-none" htmlFor="gender">
                  Gender (optional)
                </label>
                <select
                  id="gender"
                  name="gender"
                  value={form.gender}
                  onChange={updateField('gender')}
                  className="mt-1.5 flex h-9 w-full cursor-pointer items-center justify-between rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus:outline-hidden focus:ring-1 focus:ring-ring"
                >
                  <option value="">Select</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                  <option value="prefer-not-to-say">Prefer not to say</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium leading-none" htmlFor="email">
                Email
              </label>
              <input
                className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                id="email"
                autoComplete="email"
                type="email"
                name="email"
                value={form.email}
                onChange={updateField('email')}
              />
            </div>

            <div>
              <label className="text-sm font-medium leading-none" htmlFor="phone">
                Phone
              </label>
              <input
                className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                id="phone"
                autoComplete="tel"
                placeholder="+91 98765 43210"
                type="tel"
                name="phone"
                value={form.phone}
                onChange={updateField('phone')}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-medium leading-none" htmlFor="password">
                  Password
                </label>
                <input
                  className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                  id="password"
                  autoComplete="new-password"
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={updateField('password')}
                />
              </div>
              <div>
                <label
                  className="text-sm font-medium leading-none"
                  htmlFor="confirmPassword"
                >
                  Confirm Password
                </label>
                <input
                  className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                  id="confirmPassword"
                  autoComplete="new-password"
                  type="password"
                  name="confirmPassword"
                  value={form.confirmPassword}
                  onChange={updateField('confirmPassword')}
                />
              </div>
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
              {submitting ? 'Creating account...' : 'Sign Up'}
            </button>
          </form>
        </div>
      </div>

      <div className="mt-5 text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link className="font-semibold text-primary hover:underline" to="/login">
          Log in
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
