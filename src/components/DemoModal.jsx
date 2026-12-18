import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';

const TOUR_STEPS = [
  {
    title: 'AI Health Assistant',
    subtitle: 'Ask. Get Answers.',
    description:
      'Describe how you feel in your own words. The assistant asks follow-up questions, explains possible causes and warning signs, and never replaces a doctor.',
    image: '/assets/robot-3d.webp',
    to: '/ai-assistant',
    cta: 'Open AI Health Assistant',
  },
  {
    title: 'Book Doctor Appointments',
    subtitle: 'Care Made Easy.',
    description:
      'Browse specialists, choose a time slot that suits you, and keep all upcoming consultations organized in one place.',
    image: '/assets/calendar-3d.webp',
    to: '/appointments',
    cta: 'Open Book Doctor Appointments',
  },
  {
    title: 'Emergency Alerts',
    subtitle: 'Be Safe, Always.',
    description:
      'Access verified Indian emergency helplines like 112 and 108 in one tap, along with clear step-by-step first-aid awareness.',
    image: '/assets/siren-3d.webp',
    to: '/emergency-services',
    cta: 'Open Emergency Alerts',
  },
  {
    title: 'Health Monitoring',
    subtitle: 'Track. Stay Healthy.',
    description:
      'Keep your symptom logs, medical reports, and personal health history together so you are prepared for every doctor visit.',
    image: '/assets/heart-ecg.webp',
    to: '/dashboard',
    cta: 'Open Health Monitoring',
  },
];

export function DemoModal({ open, onClose }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const current = TOUR_STEPS[step];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-dialog-title"
      aria-describedby="demo-dialog-desc"
    >
      <div
        className="relative grid w-full max-w-lg gap-4 rounded-2xl border bg-background p-6 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col space-y-1.5 text-center sm:text-left">
          <h2
            id="demo-dialog-title"
            className="text-lg font-semibold leading-none tracking-tight"
          >
            See how Care Connect AI works
          </h2>
          <p id="demo-dialog-desc" className="text-sm text-muted-foreground">
            A quick tour of the four main tools. Step {step + 1} of {TOUR_STEPS.length}.
          </p>
        </div>

        <div
          key={step}
          className="fade-up grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5 rounded-2xl bg-secondary p-5"
        >
          <img
            alt=""
            src={current.image}
            className="float-slow h-24 w-auto object-contain"
          />
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-ink">{current.title}</h3>
            <p className="text-sm font-semibold text-electric">{current.subtitle}</p>
            <p className="mt-2 text-sm text-muted-foreground">{current.description}</p>
          </div>
        </div>

        <div className="flex justify-center gap-2" aria-hidden="true">
          {TOUR_STEPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStep(idx)}
              className={`h-1.5 cursor-pointer rounded-full transition-all ${
                idx === step ? 'w-8 bg-electric' : 'w-1.5 bg-border'
              }`}
            />
          ))}
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between sm:space-x-2">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back
          </button>

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Link
              to={current.to}
              onClick={onClose}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              {current.cta}
            </Link>
            {step < TOUR_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(TOUR_STEPS.length - 1, s + 1))}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
              >
                Next
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
              >
                Done
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-4 top-4 cursor-pointer rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-hidden focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
