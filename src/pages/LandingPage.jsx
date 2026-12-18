import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Heart,
  HeartPulse,
  Menu,
  PersonStanding,
  Phone,
  Play,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { Footer } from '../components/Footer.jsx';
import { DemoModal } from '../components/DemoModal.jsx';
import { Caduceus3D } from '../components/Caduceus3D.jsx';

const FEATURE_CARDS = [
  {
    to: '/ai-assistant',
    img: '/assets/robot-3d.webp',
    width: 420,
    height: 503,
    title: 'AI Health Assistant',
    subtitle: 'Ask. Get Answers.',
    delay: '0.25s',
  },
  {
    to: '/appointments',
    img: '/assets/calendar-3d.webp',
    width: 420,
    height: 410,
    title: 'Book Doctor Appointments',
    subtitle: 'Care Made Easy.',
    delay: '0.33s',
  },
  {
    to: '/emergency-services',
    img: '/assets/siren-3d.webp',
    width: 420,
    height: 415,
    title: 'Emergency Alerts',
    subtitle: 'Be Safe, Always.',
    delay: '0.41s',
  },
  {
    to: '/dashboard',
    img: '/assets/heart-ecg.webp',
    width: 420,
    height: 393,
    title: 'Health Monitoring',
    subtitle: 'Track. Stay Healthy.',
    delay: '0.49s',
  },
];

const QUICK_LINKS = [
  { label: 'Symptom Analyzer', to: '/symptom-analyzer' },
  { label: 'Medical Reports', to: '/reports' },
  { label: 'Find Hospitals', to: '/hospitals' },
  { label: 'Medical History', to: '/medical-history' },
];

const FLOATING_PLUS_ITEMS = [
  {
    id: 'gap-upper',
    position: 'left-[43%] top-28 hidden size-14 md:block lg:size-16',
    opacity: 'opacity-75',
    floatAnim: 'plus-float-a',
    floatDur: '8.5s',
    floatDelay: '0s',
    spinAnim: 'plus-tilt-a',
    spinDur: '15s',
    spinDelay: '-2s',
    blur: '0px',
  },
  {
    id: 'top-right',
    position: 'right-4 top-24 size-9 sm:right-[5%] sm:top-24 sm:size-12',
    opacity: 'opacity-65',
    floatAnim: 'plus-float-b',
    floatDur: '10.2s',
    floatDelay: '-1.8s',
    spinAnim: 'plus-tilt-b',
    spinDur: '17s',
    spinDelay: '-5s',
    blur: '0.4px',
  },
  {
    id: 'left-upper',
    position: 'left-2 top-[22%] hidden size-7 sm:block sm:left-[2%] sm:top-44 sm:size-11',
    opacity: 'opacity-45',
    floatAnim: 'plus-float-c',
    floatDur: '11.8s',
    floatDelay: '-3.4s',
    spinAnim: 'plus-tilt-c',
    spinDur: '19s',
    spinDelay: '-1s',
    blur: '1.8px',
  },
  {
    id: 'gap-lower',
    position: 'left-[46%] top-[53%] hidden size-10 lg:block',
    opacity: 'opacity-60',
    floatAnim: 'plus-float-b',
    floatDur: '7.8s',
    floatDelay: '-2.6s',
    spinAnim: 'plus-tilt-c',
    spinDur: '14s',
    spinDelay: '-4s',
    blur: '0.8px',
  },
  {
    id: 'right-mid',
    position: 'right-3 top-[46%] size-8 sm:right-[3%] sm:top-[48%] sm:size-12',
    opacity: 'opacity-55',
    floatAnim: 'plus-float-a',
    floatDur: '9.6s',
    floatDelay: '-4.2s',
    spinAnim: 'plus-tilt-a',
    spinDur: '18s',
    spinDelay: '-6s',
    blur: '1px',
  },
  {
    id: 'lower-left',
    position: 'left-3 bottom-24 size-8 sm:left-[2%] sm:bottom-28 sm:size-14',
    opacity: 'opacity-50',
    floatAnim: 'plus-float-c',
    floatDur: '12.4s',
    floatDelay: '-5.5s',
    spinAnim: 'plus-tilt-b',
    spinDur: '21s',
    spinDelay: '-3s',
    blur: '1.5px',
  },
  {
    id: 'lower-right',
    position: 'right-[6%] bottom-16 hidden size-16 md:block',
    opacity: 'opacity-40',
    floatAnim: 'plus-float-a',
    floatDur: '13.2s',
    floatDelay: '-6.8s',
    spinAnim: 'plus-tilt-c',
    spinDur: '22s',
    spinDelay: '-7s',
    blur: '2.2px',
  },
];

const CROSS_PATH =
  'M23 7C23 5.34315 24.3431 4 26 4H38C39.6569 4 41 5.34315 41 7V23H57C58.6569 23 60 24.3431 60 26V38C60 39.6569 58.6569 41 57 41H41V57C41 58.6569 39.6569 60 38 60H26C24.3431 60 23 58.6569 23 57V41H7C5.34315 41 4 39.6569 4 38V26C4 24.3431 5.34315 23 7 23H23V7Z';

export function LandingPage() {
  const [demoOpen, setDemoOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const heroVisualRef = useRef(null);

  useEffect(() => {
    document.title = 'Care Connect AI — Smart Healthcare. Brighter Tomorrow.';
  }, []);

  const handleMouseMove = (e) => {
    const el = heroVisualRef.current;
    if (!el) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const py = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    el.style.setProperty('--px', px.toFixed(3));
    el.style.setProperty('--py', py.toFixed(3));
  };

  const handleMouseLeave = () => {
    const el = heroVisualRef.current;
    if (!el) return;
    el.style.setProperty('--px', '0');
    el.style.setProperty('--py', '0');
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Floating Glass Header */}
      <header className="fixed inset-x-0 top-3 z-40 px-3 sm:px-6">
        <div className="glass mx-auto grid h-16 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-3xl px-3 sm:gap-3 sm:px-6 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
          <Link
            aria-label="SWASTHYA home"
            className="flex min-w-0 items-center gap-2.5"
            to="/"
          >
            <img
              src="/assets/heart-ecg.webp"
              alt=""
              width="420"
              height="393"
              className="heart-beat h-8 w-auto shrink-0 sm:h-9"
            />
            <span className="swasthya-nav-3d truncate text-lg sm:text-2xl">
              <span aria-hidden="true" className="swasthya-nav-3d-extrude">
                SWASTHYA
              </span>
              <span className="swasthya-nav-3d-face">SWASTHYA</span>
            </span>
          </Link>

          <nav className="hidden items-center justify-center gap-1 lg:flex" aria-label="Main">
            <Link
              className="rounded-full bg-electric px-4 py-2 text-sm font-medium text-primary-foreground shadow-glow transition-colors"
              to="/"
            >
              Home
            </Link>
            <a
              className="rounded-full px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-card/70 hover:text-electric"
              href="/#features"
            >
              Features
            </a>
            <Link
              className="rounded-full px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-card/70 hover:text-electric"
              to="/about"
            >
              About
            </Link>
            <Link
              className="rounded-full px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-card/70 hover:text-electric"
              to="/doctors"
            >
              Doctors
            </Link>
            <Link
              className="rounded-full px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-card/70 hover:text-electric"
              to="/hospitals"
            >
              Hospitals
            </Link>
            <a
              className="rounded-full px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-card/70 hover:text-electric"
              href="/#contact"
            >
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              className="inline-flex h-10 items-center gap-2 rounded-full bg-card/80 px-3 text-sm font-semibold text-electric shadow-soft transition-all hover:-translate-y-0.5 hover:bg-card sm:px-4"
              to="/login"
            >
              <User className="size-4 fill-current" aria-hidden="true" />
              Login
            </Link>
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full bg-card/80 text-ink shadow-soft lg:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 z-50 w-72 border-l bg-card p-6 shadow-xl">
            <button
              type="button"
              aria-label="Close"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-4 top-4 cursor-pointer rounded-sm opacity-70 transition-opacity hover:opacity-100"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
            <nav className="mt-10 flex flex-col gap-1 px-4" aria-label="Mobile">
              <Link
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-secondary"
                to="/"
                onClick={() => setMobileMenuOpen(false)}
              >
                Home
              </Link>
              <a
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-secondary"
                href="/#features"
                onClick={() => setMobileMenuOpen(false)}
              >
                Features
              </a>
              <Link
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-secondary"
                to="/about"
                onClick={() => setMobileMenuOpen(false)}
              >
                About
              </Link>
              <Link
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-secondary"
                to="/doctors"
                onClick={() => setMobileMenuOpen(false)}
              >
                Doctors
              </Link>
              <Link
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-secondary"
                to="/hospitals"
                onClick={() => setMobileMenuOpen(false)}
              >
                Hospitals
              </Link>
              <a
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-secondary"
                href="/#contact"
                onClick={() => setMobileMenuOpen(false)}
              >
                Contact
              </a>
              <Link
                className="mt-4 rounded-full bg-electric px-4 py-2.5 text-center text-sm font-semibold text-primary-foreground shadow-glow"
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
              >
                Sign Up
              </Link>
            </nav>
          </div>
        </div>
      )}

      <main className="flex-1">
        <div
          className="relative isolate overflow-hidden"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          <img
            src="/assets/lobby-bg.webp"
            alt=""
            width="1792"
            height="1008"
            fetchPriority="high"
            className="absolute inset-0 -z-20 size-full object-cover"
          />
          {/* Enhanced soft blue gradient lighting & curved background glow */}
          <div className="absolute inset-0 -z-10 bg-linear-to-r from-background/75 via-sky-50/35 to-transparent" />
          <div className="pointer-events-none absolute -left-24 top-16 -z-10 size-96 rounded-full bg-cyan-300/25 blur-3xl" />
          <div className="pointer-events-none absolute left-1/3 top-8 -z-10 h-80 w-[32rem] rounded-full bg-sky-300/20 blur-3xl" />
          <div className="absolute inset-x-0 bottom-0 -z-10 h-56 bg-linear-to-b from-transparent to-background" />

          {/* Smooth curved background wave & subtle 3D medical crosses */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 600"
            fill="none"
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-full w-full opacity-60"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="hero-curve-1" x1="0" y1="0" x2="1440" y2="300" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
                <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="hero-curve-2" x1="0" y1="150" x2="1440" y2="480" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.32" />
                <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M-60 220 C 320 60, 680 320, 1480 110 L 1480 0 L -60 0 Z"
              fill="url(#hero-curve-1)"
            />
            <path
              d="M-40 420 C 360 250, 820 490, 1480 280"
              stroke="url(#hero-curve-2)"
              strokeWidth="3"
            />
            <path
              d="M-40 470 C 420 310, 880 540, 1480 340"
              stroke="url(#hero-curve-1)"
              strokeWidth="1.5"
            />
          </svg>

          {/* Floating 3D Glossy Medical Plus (+) Background Symbols */}
          <div
            aria-hidden="true"
            className="plus-3d-field pointer-events-none absolute inset-0 -z-10 overflow-hidden"
          >
            {FLOATING_PLUS_ITEMS.map((item) => (
              <div
                key={item.id}
                className={`plus-3d-anchor absolute ${item.position} ${item.opacity}`}
                style={{
                  '--float-anim': item.floatAnim,
                  '--float-dur': item.floatDur,
                  '--float-delay': item.floatDelay,
                }}
              >
                <div
                  className="plus-3d-rotor"
                  style={{
                    '--spin-anim': item.spinAnim,
                    '--spin-dur': item.spinDur,
                    '--spin-delay': item.spinDelay,
                    '--plus-blur': item.blur,
                  }}
                >
                  {/* Back 3D extruded depth plane */}
                  <svg viewBox="0 0 64 64" className="plus-3d-layer plus-3d-back" fill="none">
                    <path d={CROSS_PATH} fill="#0c2f78" fillOpacity="0.62" />
                  </svg>
                  {/* Mid bevel plane */}
                  <svg viewBox="0 0 64 64" className="plus-3d-layer plus-3d-mid" fill="none">
                    <path d={CROSS_PATH} fill="#0369a1" fillOpacity="0.72" />
                  </svg>
                  {/* Front glossy metallic surface with cyan glowing edge */}
                  <svg viewBox="0 0 64 64" className="plus-3d-layer plus-3d-front" fill="none">
                    <defs>
                      <linearGradient
                        id={`plus-surf-${item.id}`}
                        x1="8"
                        y1="6"
                        x2="56"
                        y2="58"
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop offset="0%" stopColor="#ecfeff" stopOpacity="0.96" />
                        <stop offset="28%" stopColor="#67e8f9" stopOpacity="0.88" />
                        <stop offset="64%" stopColor="#0284c7" stopOpacity="0.82" />
                        <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.86" />
                      </linearGradient>
                    </defs>
                    <path
                      d={CROSS_PATH}
                      fill={`url(#plus-surf-${item.id})`}
                      stroke="#67e8f9"
                      strokeWidth="1.75"
                      strokeLinejoin="round"
                    />
                  </svg>
                  {/* Top-left specular highlight sheen */}
                  <svg viewBox="0 0 64 64" className="plus-3d-layer plus-3d-sheen" fill="none">
                    <defs>
                      <linearGradient
                        id={`plus-sheen-${item.id}`}
                        x1="10"
                        y1="6"
                        x2="44"
                        y2="38"
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.72" />
                        <stop offset="48%" stopColor="#cffafe" stopOpacity="0.18" />
                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d={CROSS_PATH} fill={`url(#plus-sheen-${item.id})`} />
                  </svg>
                </div>
              </div>
            ))}
          </div>

          <section className="relative z-10 mx-auto grid max-w-7xl items-center gap-8 px-5 pt-28 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-4 lg:pt-36">
            <div className="fade-up">
              <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-electric">
                <ShieldCheck
                  className="size-5 fill-electric text-card"
                  aria-hidden="true"
                />
                AI-Powered Healthcare
              </span>

              {/* Main Hero Heading: Thick Royal-Blue 3D Metallic SWASTHYA + 3D Caduceus Emblem */}
              <h1 className="mt-5 flex flex-wrap items-center gap-3.5 text-[2.75rem] font-black sm:flex-nowrap sm:text-6xl lg:text-[3.5rem] xl:text-[4.35rem]">
                <span className="swasthya-3d-stage">
                  <span aria-hidden="true" className="swasthya-3d-extrude">
                    SWASTHYA
                  </span>
                  <span aria-hidden="true" className="swasthya-3d-rim">
                    SWASTHYA
                  </span>
                  <span className="swasthya-3d-face">SWASTHYA</span>
                </span>
                <Caduceus3D className="size-16 sm:size-20 xl:size-24" />
              </h1>

              {/* Quote directly below the main hero title */}
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-card/85 px-4 py-1.5 font-display text-lg font-bold italic text-navy shadow-soft sm:text-xl">
                <Heart className="size-4 fill-emergency text-emergency" aria-hidden="true" />
                &ldquo;Your health, Our Priority&rdquo;
              </p>

              <p className="mt-5 font-display text-3xl font-bold leading-tight text-ink sm:text-4xl">
                Smart Healthcare.
                <br />
                Brighter Tomorrow.
              </p>

              <p className="mt-5 max-w-md text-lg text-ink/80">
                Get AI-powered health insights, consult doctors, track your health and stay
                safe — all in one place.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a
                  className="btn-3d-cyan inline-flex h-14 items-center justify-center gap-2 rounded-full px-8 text-base font-semibold text-white transition-all hover:-translate-y-0.5 hover:brightness-110"
                  href="/#features"
                >
                  Explore Features
                  <ArrowRight className="size-5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => setDemoOpen(true)}
                  className="glass inline-flex h-14 cursor-pointer items-center justify-center gap-2 rounded-full border-electric/60 px-8 text-base font-semibold text-ink transition-all hover:-translate-y-0.5 hover:text-electric"
                >
                  <Play className="size-4 fill-current" aria-hidden="true" />
                  Watch Demo
                </button>
              </div>

              <p className="mt-5 text-xs text-ink/70">
                General health information only, not a substitute for a doctor. In an
                emergency call 112.
              </p>
            </div>

            {/* Right Column: 3D Doctor + Floating Holographic Cards */}
            <div
              ref={heroVisualRef}
              className="fade-up relative mx-auto w-full max-w-[19rem] sm:max-w-sm lg:max-w-[29rem]"
              style={{ animationDelay: '0.15s' }}
            >
              <div className="absolute inset-x-0 top-[12%] -z-10 mx-auto aspect-square w-[85%] rounded-full bg-electric-glow/40 blur-3xl" />

              <div
                className="transition-[translate] duration-500 ease-out"
                style={{
                  translate: 'calc(var(--px, 0) * -10px) calc(var(--py, 0) * -6px)',
                }}
              >
                <img
                  src="/assets/doctor-3d.webp"
                  alt="A friendly 3D doctor in a white coat holding a tablet"
                  width="955"
                  height="1519"
                  fetchPriority="high"
                  className="relative w-full drop-shadow-2xl"
                />
              </div>

              <div
                className="absolute -left-3 top-[15%] transition-[translate] duration-500 ease-out sm:-left-10"
                style={{
                  translate: 'calc(var(--px, 0) * 22px) calc(var(--py, 0) * 14px)',
                }}
              >
                <div className="holo float-slow flex size-20 -rotate-6 items-center justify-center rounded-3xl sm:size-28">
                  <HeartPulse
                    className="heart-beat size-10 sm:size-14"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="absolute -left-14 top-[36%] hidden sm:block">
                <div className="holo float-fast grid h-28 w-24 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-2xl p-2.5">
                  <PersonStanding
                    className="size-12"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <div className="space-y-1.5">
                    <span className="block h-1 rounded-full bg-card/90" />
                    <span className="block h-1 w-2/3 rounded-full bg-card/70" />
                    <span className="block h-1 rounded-full bg-card/90" />
                    <span className="block h-1 w-1/2 rounded-full bg-card/70" />
                  </div>
                </div>
              </div>

              <div
                className="absolute -right-2 top-0 transition-[translate] duration-500 ease-out sm:-right-8"
                style={{
                  translate: 'calc(var(--px, 0) * 26px) calc(var(--py, 0) * 16px)',
                }}
              >
                <div className="holo float-fast flex size-20 rotate-6 items-center justify-center rounded-3xl sm:size-28">
                  <svg
                    viewBox="0 0 48 48"
                    className="size-11 sm:size-16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M18 5h12v13h13v12H30v13H18V30H5V18h13z"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>

              <div
                className="absolute -right-3 top-[25%] transition-[translate] duration-500 ease-out sm:-right-10"
                style={{
                  translate: 'calc(var(--px, 0) * 18px) calc(var(--py, 0) * 12px)',
                }}
              >
                <p className="holo float-slow rounded-2xl rounded-bl-sm px-3 py-2 text-sm font-semibold leading-snug sm:text-base">
                  Your Health
                  <br />
                  Our Priority{' '}
                  <Heart
                    className="inline size-4 fill-emergency text-emergency"
                    aria-hidden="true"
                  />
                </p>
              </div>

              <div className="absolute -right-12 top-[42%] hidden sm:block">
                <div className="holo float-fast grid h-28 w-24 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-2xl p-2.5">
                  <PersonStanding
                    className="size-12"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <div className="space-y-1.5">
                    <span className="block h-1 rounded-full bg-card/90" />
                    <span className="block h-1 w-2/3 rounded-full bg-card/70" />
                    <span className="block h-1 rounded-full bg-card/90" />
                    <span className="block h-1 w-1/2 rounded-full bg-card/70" />
                  </div>
                </div>
              </div>

              <div className="glass absolute -inset-x-10 -bottom-8 h-20 rounded-[50%] sm:-inset-x-16" />
            </div>
          </section>

          {/* Features Grid */}
          <section
            id="features"
            className="relative z-10 mx-auto max-w-7xl scroll-mt-28 px-4 pb-16 pt-6 sm:px-8"
          >
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {FEATURE_CARDS.map((card) => (
                <Link
                  key={card.to}
                  to={card.to}
                  className="glass fade-up group flex flex-col items-center rounded-3xl px-3 py-6 text-center transition-all duration-300 hover:-translate-y-2 hover:shadow-glow sm:px-5"
                  style={{ animationDelay: card.delay }}
                >
                  <img
                    src={card.img}
                    alt=""
                    width={card.width}
                    height={card.height}
                    className="h-20 w-auto transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 sm:h-24"
                  />
                  <h3 className="mt-4 max-w-40 text-base font-bold leading-snug text-ink sm:text-xl">
                    {card.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm text-ink/75">{card.subtitle}</p>
                  <span className="mt-4 flex size-7 items-center justify-center rounded-full bg-electric text-primary-foreground transition-transform group-hover:translate-x-1">
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {QUICK_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="glass rounded-full px-4 py-2 text-sm font-medium text-ink transition-colors hover:text-electric"
                >
                  {item.label}
                </Link>
              ))}
              <a
                href="tel:112"
                className="inline-flex items-center gap-2 rounded-full bg-emergency px-4 py-2 text-sm font-semibold text-emergency-foreground"
              >
                <Phone className="size-4" aria-hidden="true" />
                Emergency: Call 112
              </a>
            </div>
          </section>
        </div>

        {/* Closing Banner */}
        <section className="bg-closing relative overflow-hidden px-5 pb-28 pt-24 text-center sm:pb-24">
          <svg
            viewBox="0 0 1440 90"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-0 h-16 w-full fill-background"
            aria-hidden="true"
          >
            <path d="M0 0h1440v30C1200 95 960 95 720 50 480 5 240 5 0 60Z" />
          </svg>

          <img
            src="/assets/stethoscope-3d.webp"
            alt=""
            width="420"
            height="417"
            loading="lazy"
            className="float-slow absolute -left-4 bottom-2 w-28 sm:left-6 sm:w-44 lg:w-56"
          />
          <img
            src="/assets/firstaid-kit-3d.webp"
            alt=""
            width="420"
            height="447"
            loading="lazy"
            className="float-fast absolute -right-3 bottom-3 w-24 sm:right-8 sm:w-40 lg:w-52"
          />

          <div className="relative mx-auto max-w-4xl">
            <div className="flex items-center justify-center gap-4">
              <span className="h-0.5 w-16 rounded-full bg-linear-to-r from-transparent to-electric sm:w-28" />
              <img
                src="/assets/heart-ecg.webp"
                alt=""
                width="420"
                height="393"
                loading="lazy"
                className="heart-beat h-16 w-auto drop-shadow-xl"
              />
              <span className="h-0.5 w-16 rounded-full bg-linear-to-l from-transparent to-electric sm:w-28" />
            </div>

            <h2 className="mt-6 text-4xl font-extrabold text-ink sm:text-5xl lg:text-6xl">
              Healthier You.{' '}
              <span className="text-electric-gradient whitespace-nowrap">
                Happier You.
              </span>
            </h2>

            <p className="mt-4 flex items-center justify-center gap-4 text-lg text-ink sm:text-2xl">
              <span className="hidden h-0.5 w-16 rounded-full bg-electric/60 sm:block" />
              Powered by AI. Designed for You.
              <span className="hidden h-0.5 w-16 rounded-full bg-electric/60 sm:block" />
            </p>
          </div>
        </section>
      </main>

      <Footer />
      <DemoModal open={demoOpen} onClose={() => setDemoOpen(false)} />
    </div>
  );
}
