import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Phone,
  Siren,
} from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import './DashboardPage.css';

const DASHBOARD_CARDS = [
  {
    title: 'AI Health Assistant',
    desc: 'Ask symptom questions in English or Telugu with automatic red-flag checks.',
    to: '/ai-assistant',
    iconSrc: '/assets/dashboard-icon-ai.png',
  },
  {
    title: 'Symptom Analyzer',
    desc: 'Structured triage check with immediate red emergency alert detection.',
    to: '/symptom-analyzer',
    iconSrc: '/assets/dashboard-icon-symptom.png',
  },
  {
    title: 'Find Nearby Hospitals',
    desc: 'Device geolocation + Google Places API (New) list & interactive map.',
    to: '/hospitals',
    iconSrc: '/assets/dashboard-icon-hospital.png',
  },
  {
    title: 'Doctors & Appointments',
    desc: 'Browse doctors, book slots, reschedule, and set email reminders.',
    to: '/appointments',
    iconSrc: '/assets/calendar-3d.webp',
  },
  {
    title: 'Medical Reports',
    desc: 'Upload PDFs or images and request educational terminology explanations.',
    to: '/reports',
    iconSrc: '/assets/dashboard-icon-reports.png',
  },
  {
    title: 'Symptom History & Meds',
    desc: 'Patient-reported symptom logs and prescribed medication tracking.',
    to: '/medical-history',
    iconSrc: '/assets/dashboard-icon-history.png',
  },
  {
    title: 'Emergency Profile & Contacts',
    desc: 'Allergies, conditions, blood group, and consent-based trusted contacts.',
    to: '/profile',
    iconSrc: '/assets/siren-3d.webp',
  },
  {
    title: 'Accessibility & Language',
    desc: 'English / Telugu language, large text mode, and high-contrast settings.',
    to: '/settings',
    iconSrc: '/assets/dashboard-icon-accessibility.png',
  },
];

export function DashboardPage() {
  const { user } = useAuth();
  const [healthStatus, setHealthStatus] = useState(null);

  useEffect(() => {
    document.title = 'Dashboard — Care Connect AI';
    apiRequest('/api/health').then((res) => {
      if (res.ok && res.data?.services) {
        setHealthStatus(res.data.services);
      }
    });
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />

      <main className="dash3d-stage flex-1 py-8 sm:py-12">
        {/* Realistic modern hospital background */}
        <img
          src="/assets/dashboard-hospital-bg.jpg"
          alt=""
          aria-hidden="true"
          className="dash3d-bg-photo"
        />
        <div className="dash3d-bg-scrim" aria-hidden="true" />
        <div className="dash3d-ambient-left" aria-hidden="true" />
        <div className="dash3d-ambient-right" aria-hidden="true" />

        <div className="dash3d-hud-wrap mx-auto w-full max-w-7xl px-4 sm:px-6">
          {/* Floating Transparent Glassmorphism Dashboard Frame */}
          <div className="dash3d-hud p-5 sm:p-7 lg:p-8">
            {/* Header Strip */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_2px_14px_rgba(34,211,238,0.45)]">
                  Patient Dashboard
                </h1>
                <p className="mt-1.5 text-sm sm:text-base font-medium text-sky-100/95">
                  {user
                    ? `Signed in as ${user.email}`
                    : 'Previewing Care Connect AI modules — sign in to save personal records, reports, and appointments.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  to="/emergency-services"
                  className="dash3d-emergency-guide inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold"
                >
                  <Siren className="size-4 text-rose-600" aria-hidden="true" />
                  Emergency Guide
                </Link>
                <a
                  href="tel:112"
                  className="dash3d-call-btn inline-flex h-10 items-center gap-2 rounded-xl px-4.5 text-sm font-extrabold"
                >
                  <Phone className="size-4" aria-hidden="true" />
                  Call 112
                </a>
              </div>
            </div>

            {/* Live Backend & API Integration Status */}
            {healthStatus && (
              <section
                aria-label="Live Backend and API Integration Status"
                className="dash3d-status-bar mt-6 px-4 py-3.5 sm:px-5"
              >
                <h2 className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
                  <span
                    className="inline-block size-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]"
                    aria-hidden="true"
                  />
                  Live Backend &amp; API Integration Status
                </h2>

                <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                  {[
                    ['Supabase DB/Auth', healthStatus.supabase],
                    ['Google Gemini AI', healthStatus.gemini],
                    ['Google Places API (New)', healthStatus.googlePlaces],
                    ['Resend Email Alerts', healthStatus.resendEmail],
                  ].map(([label, ok]) => (
                    <span
                      key={label}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${
                        ok ? 'dash3d-pill-ok' : 'dash3d-pill-warn'
                      }`}
                    >
                      {ok ? (
                        <CheckCircle2 className="size-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="size-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                      )}
                      {label}: {ok ? 'Configured' : 'Not Configured (.env.local)'}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* 8 Photorealistic 3D Frosted Neon Glass Cards */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {DASHBOARD_CARDS.map((card) => (
                <Link key={card.to} to={card.to} className="dash3d-card group p-5">
                  <div>
                    <div className="dash3d-icon-stage">
                      <img
                        src={card.iconSrc}
                        alt=""
                        aria-hidden="true"
                        className="dash3d-icon-img"
                      />
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2.5">
                      <h2 className="text-base font-extrabold leading-snug text-white drop-shadow-[0_1px_6px_rgba(4,16,38,0.65)]">
                        {card.title}
                      </h2>
                      <span className="dash3d-arrow-btn" aria-hidden="true">
                        <ArrowRight className="size-4" />
                      </span>
                    </div>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-sky-100/90">
                    {card.desc}
                  </p>
                </Link>
              ))}
            </div>
          </div>

          {/* Neon Glass Floor Reflection Halo */}
          <div className="dash3d-floor-reflection" aria-hidden="true" />
        </div>
      </main>

      <Footer />
    </div>
  );
}
