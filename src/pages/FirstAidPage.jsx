import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Phone, ShieldAlert } from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';
import { FIRST_AID_TOPICS } from './EmergencyPage.jsx';

export function FirstAidPage() {
  useEffect(() => {
    document.title = 'First-Aid Guidance — Care Connect AI';
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-emergency p-6 text-white shadow-soft sm:p-8">
          <div>
            <h1 className="flex items-center gap-2.5 text-3xl font-extrabold">
              <ShieldAlert className="size-8 shrink-0" aria-hidden="true" />
              First-Aid Guidance
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-white/95">
              Educational guidance only — never delay calling emergency services. If someone
              is in danger or unresponsive, call 112 immediately.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="tel:112"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-extrabold text-emergency shadow hover:bg-white/90"
            >
              <Phone className="size-4" />
              Call 112 Now
            </a>
            <Link
              to="/hospitals?emergency=1"
              className="inline-flex h-11 items-center rounded-xl border border-white/50 bg-black/20 px-4 text-sm font-bold text-white hover:bg-black/30"
            >
              Find Nearest Hospital
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {FIRST_AID_TOPICS.map((topic) => (
            <article
              key={topic.id}
              className="rounded-3xl border bg-card p-6 shadow-soft"
            >
              <h2 className="text-xl font-extrabold text-navy">{topic.title}</h2>
              <p className="mt-3 rounded-xl bg-emergency-soft px-4 py-3 text-xs font-semibold text-emergency">
                {topic.alert}
              </p>
              <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-ink">
                {topic.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
