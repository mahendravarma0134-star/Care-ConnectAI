import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Globe, LogOut, Menu, User, X } from 'lucide-react';
import { BrandMark } from './BrandMark.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'AI Assistant', to: '/ai-assistant' },
  { label: 'Hospitals', to: '/hospitals' },
  { label: 'Doctors', to: '/doctors' },
  { label: 'Appointments', to: '/appointments' },
  { label: 'Reports', to: '/reports' },
  { label: 'Emergency', to: '/emergency-services' },
];

export function PublicHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, signOut } = useAuth();
  const { language, setLanguage } = useLanguage();

  return (
    <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link aria-label="Care Connect AI home" to="/" className="shrink-0">
          <BrandMark />
        </Link>

        <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded-lg px-2.5 py-2 text-sm font-medium transition-colors hover:bg-secondary hover:text-navy ${
                  isActive ? 'bg-secondary/70 text-primary' : 'text-muted-foreground'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 xl:flex">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'te' : 'en')}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-semibold text-navy hover:bg-accent"
            title="Switch Language (English / Telugu)"
          >
            <Globe className="size-3.5" aria-hidden="true" />
            {language === 'en' ? 'EN / తెలుగు' : 'తెలుగు / EN'}
          </button>

          {user ? (
            <>
              <Link
                to="/profile"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm font-medium text-navy hover:bg-accent"
              >
                <User className="size-4" aria-hidden="true" />
                Profile
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-secondary px-3 text-sm font-medium text-navy hover:bg-secondary/80"
              >
                <LogOut className="size-4" aria-hidden="true" />
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link
                className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                to="/login"
              >
                Login
              </Link>
              <Link
                className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
                to="/register"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setMobileOpen(true)}
          className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg border border-input bg-background text-navy xl:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 xl:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 z-50 w-72 overflow-y-auto border-l bg-card p-6 shadow-xl">
            <button
              type="button"
              aria-label="Close"
              onClick={() => setMobileOpen(false)}
              className="absolute right-4 top-4 cursor-pointer rounded-sm opacity-70 transition-opacity hover:opacity-100"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
            <nav className="mt-8 flex flex-col gap-1" aria-label="Mobile">
              {[
                ...NAV_ITEMS,
                { label: 'About Us', to: '/about' },
                { label: 'Services', to: '/services' },
                { label: 'Symptom Analyzer', to: '/symptom-analyzer' },
                { label: 'Medical History', to: '/medical-history' },
                { label: 'First Aid', to: '/first-aid' },
                { label: 'Profile', to: '/profile' },
                { label: 'Settings', to: '/settings' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2 text-sm font-medium text-ink hover:bg-secondary"
                >
                  {item.label}
                </Link>
              ))}

              <button
                type="button"
                onClick={() => setLanguage(language === 'en' ? 'te' : 'en')}
                className="mt-3 flex items-center justify-center gap-2 rounded-md border border-input px-4 py-2 text-sm font-medium"
              >
                <Globe className="size-4" aria-hidden="true" />
                {language === 'en' ? 'Switch to తెలుగు' : 'Switch to English'}
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    setMobileOpen(false);
                  }}
                  className="mt-2 rounded-md bg-secondary px-4 py-2.5 text-center text-sm font-medium text-navy"
                >
                  Sign Out
                </button>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="mt-2 rounded-md border border-input bg-background px-4 py-2.5 text-center text-sm font-medium"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="mt-2 rounded-md bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground"
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
