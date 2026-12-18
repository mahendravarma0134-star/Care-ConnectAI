import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';

const SERVICES = [
  {
    title: 'AI Health Assistant',
    desc: 'Conversational symptom & health information assistant with conservative safety escalation.',
    to: '/ai-assistant',
  },
  {
    title: 'Symptom Analyzer',
    desc: 'Structured symptom evaluation with immediate Red Emergency Alert checks.',
    to: '/symptom-analyzer',
  },
  {
    title: 'Nearby Hospital Discovery',
    desc: 'Live device location + Google Places API (New) search with interactive map and Google Maps directions.',
    to: '/hospitals',
  },
  {
    title: 'Emergency & First-Aid Guidance',
    desc: 'Indian emergency numbers (112, 108, 102, 1098, 181) and educational first-aid steps.',
    to: '/emergency-services',
  },
  {
    title: 'Doctors & Appointments',
    desc: 'Browse specialties, reserve slots without duplicates, and opt into reminders.',
    to: '/appointments',
  },
  {
    title: 'Medical Reports & History',
    desc: 'Upload private medical reports, track prescribed schedules, and review symptom logs.',
    to: '/reports',
  },
];

export function ServicesPage() {
  useEffect(() => {
    document.title = 'Services — Care Connect AI';
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-extrabold text-navy">Care Connect AI Services</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          All patient support modules work together while keeping your health records
          private and never replacing a licensed physician.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((svc) => (
            <Link
              key={svc.to}
              to={svc.to}
              className="rounded-3xl border bg-card p-6 shadow-soft transition-all hover:-translate-y-1 hover:shadow-lift"
            >
              <h2 className="text-lg font-bold text-navy">{svc.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{svc.desc}</p>
            </Link>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
