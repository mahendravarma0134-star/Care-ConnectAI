import { useEffect } from 'react';
import { Accessibility, Eye, Globe } from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

export function SettingsPage() {
  const {
    language,
    setLanguage,
    largeText,
    setLargeText,
    highContrast,
    setHighContrast,
    t,
  } = useLanguage();

  useEffect(() => {
    document.title = 'Settings & Accessibility — Care Connect AI';
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-extrabold text-navy">
          Accessibility &amp; Language Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Customize text readability, high-contrast colors, and Telugu / English support.
        </p>

        <div className="mt-6 space-y-4">
          <section className="rounded-3xl border bg-card p-6 shadow-soft">
            <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
              <Globe className="size-5 text-primary" />
              {t('languageLabel')} (English / తెలుగు)
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Applies to the AI Assistant replies and key emergency / hospital UI
              labels.
            </p>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold ${
                  language === 'en'
                    ? 'bg-primary text-white'
                    : 'border border-input bg-background text-navy'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('te')}
                className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold ${
                  language === 'te'
                    ? 'bg-primary text-white'
                    : 'border border-input bg-background text-navy'
                }`}
              >
                తెలుగు (Telugu)
              </button>
            </div>
          </section>

          <section className="space-y-4 rounded-3xl border bg-card p-6 shadow-soft">
            <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
              <Accessibility className="size-5 text-primary" />
              Patient Accessibility
            </h2>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4">
              <div>
                <p className="font-semibold text-navy">{t('largeText')}</p>
                <p className="text-xs text-muted-foreground">
                  Increases base font scale for easier reading on all pages.
                </p>
              </div>
              <input
                type="checkbox"
                checked={largeText}
                onChange={(e) => setLargeText(e.target.checked)}
                className="size-5 accent-primary"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4">
              <div className="flex items-start gap-2">
                <Eye className="mt-0.5 size-4 text-primary" />
                <div>
                  <p className="font-semibold text-navy">{t('highContrast')}</p>
                  <p className="text-xs text-muted-foreground">
                    Increases foreground text and border contrast across cards and forms.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={highContrast}
                onChange={(e) => setHighContrast(e.target.checked)}
                className="size-5 accent-primary"
              />
            </label>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
