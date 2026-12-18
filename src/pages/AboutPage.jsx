import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';

const HOW_IT_WORKS = [
  {
    step: '1',
    title: 'Tell us how you feel',
    description: 'Chat with the AI assistant or use the structured symptom analyzer.',
  },
  {
    step: '2',
    title: 'Understand your options',
    description:
      'See possible explanations, warning signs and the level of care that fits.',
  },
  {
    step: '3',
    title: 'Take the next step',
    description: 'Book a doctor, find a hospital nearby, or call 112 if it is urgent.',
  },
];

const SAFETY_PROMISES = [
  'The AI never claims a confirmed diagnosis and never prescribes medicines.',
  'Emergency warning signs are checked by fixed safety rules as well as by the AI.',
  'Your records, reports and conversations are visible only to you.',
  'Nothing about you is shared with anyone unless you agree first.',
  'We never say emergency services were contacted — you always make the call.',
];

export function AboutPage() {
  useEffect(() => {
    document.title = 'About Us — Care Connect AI';
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="flex-1">
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2">
          <div>
            <h1 className="text-4xl font-extrabold text-navy sm:text-5xl">
              About Care Connect AI
            </h1>
            <p className="mt-4 text-lg text-muted-foreground">
              We built Care Connect AI so that anyone can understand a health concern, reach
              the right care and act quickly when minutes matter — without medical jargon and
              without giving up privacy.
            </p>
            <p className="mt-3 text-muted-foreground">
              The assistant offers health information, not medical treatment. It is designed
              to work alongside doctors, never to replace them.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-6 text-base font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
                to="/register"
              >
                Create your account
              </Link>
              <Link
                className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-input bg-background px-6 text-base font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                to="/emergency-services"
              >
                Emergency information
              </Link>
            </div>
          </div>

          <img
            src="/assets/about-care.jpg"
            alt="A care team standing beside a hospital"
            width="1200"
            height="900"
            fetchPriority="high"
            className="w-full rounded-3xl border bg-card shadow-lift"
          />
        </section>

        <section className="bg-card py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <h2 className="text-3xl font-extrabold text-navy">How it works</h2>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {HOW_IT_WORKS.map((item) => (
                <div key={item.step} className="rounded-2xl bg-background p-6">
                  <span className="flex size-10 items-center justify-center rounded-full bg-primary font-display font-bold text-primary-foreground">
                    {item.step}
                  </span>
                  <h3 className="mt-4 text-lg font-bold text-navy">{item.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-extrabold text-navy">Our safety promises</h2>
          <ul className="mt-6 grid gap-3 md:grid-cols-2">
            {SAFETY_PROMISES.map((promise) => (
              <li
                key={promise}
                className="flex gap-3 rounded-2xl border bg-card p-4 text-sm shadow-soft"
              >
                <CircleCheck
                  className="mt-0.5 size-5 shrink-0 text-teal"
                  aria-hidden="true"
                />
                {promise}
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
}
