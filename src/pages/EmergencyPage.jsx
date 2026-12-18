import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Hospital, Phone, Siren } from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';

const EMERGENCY_NUMBERS = [
  {
    number: '112',
    title: 'National Emergency Response Support System',
    description: 'Police, fire and medical emergencies, anywhere in India.',
    primary: true,
  },
  {
    number: '108',
    title: 'Ambulance service',
    description: 'Availability varies by state.',
    primary: false,
  },
  {
    number: '102',
    title: 'Maternal and child health transport',
    description: 'For eligible pregnant women and infants.',
    primary: false,
  },
  {
    number: '1098',
    title: 'Child Helpline',
    description: 'Help for children in distress.',
    primary: false,
  },
  {
    number: '181',
    title: 'Women Helpline',
    description: 'Availability may vary by state.',
    primary: false,
  },
];

export const FIRST_AID_TOPICS = [
  {
    id: 'cpr',
    title: 'CPR awareness',
    alert:
      'If someone is unresponsive and not breathing normally, call 112 first or ask someone else to call.',
    steps: [
      'Check that the area is safe, then tap the person and shout to see if they respond.',
      'If you are trained, begin chest compressions: push hard and fast in the centre of the chest.',
      'If you are not trained, the 112 call-taker can guide you with hands-only compressions.',
      'Continue until trained help arrives or the person starts breathing normally.',
    ],
  },
  {
    id: 'choking',
    title: 'Choking',
    alert: 'If the person cannot breathe, cough or speak, call 112 immediately.',
    steps: [
      'If they can cough, encourage them to keep coughing.',
      'If they cannot, give firm back blows between the shoulder blades with the heel of your hand.',
      'If you are trained, alternate with abdominal thrusts. Do not use abdominal thrusts on babies under one year.',
      'If they become unresponsive, call 112 and begin CPR if you are trained.',
    ],
  },
  {
    id: 'bleeding',
    title: 'Severe bleeding',
    alert: 'Call 112 for bleeding that is heavy or will not stop.',
    steps: [
      'Press firmly on the wound with a clean cloth or dressing.',
      'Keep pressing. If blood soaks through, add more cloth on top rather than removing the first one.',
      'Help the person lie down and keep them warm.',
      'Do not remove an object stuck in the wound; press around it instead.',
    ],
  },
  {
    id: 'burns',
    title: 'Burns',
    alert:
      'Call 112 for large or deep burns, burns to the face, hands or genitals, or chemical and electrical burns.',
    steps: [
      'Cool the burn under cool running water for about 20 minutes.',
      'Remove rings, watches or tight clothing near the burn before swelling starts, unless stuck to the skin.',
      'Cover loosely with a clean, non-fluffy cloth or cling film.',
      'Do not apply ice, butter, toothpaste or oil, and do not burst blisters.',
    ],
  },
  {
    id: 'fainting',
    title: 'Fainting',
    alert:
      'If the person does not wake up within a minute, is not breathing normally, or was injured in the fall, call 112 immediately.',
    steps: [
      'Check breathing and responsiveness.',
      'If breathing normally, help them lie flat on their back and raise their legs slightly if safe.',
      'Loosen tight collars or belts and ensure fresh air.',
      'Once awake, help them sit up slowly; seek medical review if fainting happens repeatedly or during exertion.',
    ],
  },
  {
    id: 'seizures',
    title: 'Seizures',
    alert:
      'Call 112 immediately for a first-time seizure, a seizure lasting more than 5 minutes, repeated seizures, or injury.',
    steps: [
      'Stay calm and move hard or sharp objects away from the person.',
      'Place something soft under their head and time how long the seizure lasts.',
      'Do not restrain their movements and do not put anything in their mouth.',
      'Once convulsions stop, turn them gently onto their side (recovery position) and stay until they recover.',
    ],
  },
  {
    id: 'stroke',
    title: 'Suspected stroke',
    alert: 'A stroke is a medical emergency. Call 112 immediately — every minute matters.',
    steps: [
      'Face: has one side of the face drooped?',
      'Arms: can they raise both arms and keep them there?',
      'Speech: is their speech slurred or strange?',
      'Time: note when symptoms started and call 112. Do not give food, drink or medicine.',
    ],
  },
  {
    id: 'allergic-reaction',
    title: 'Severe allergic reactions',
    alert:
      'Swelling of the lips, tongue, or throat, trouble breathing, or dizziness after a sting, food, or medicine needs 112 immediately.',
    steps: [
      'Call 112 right away and state you suspect a severe allergic reaction (anaphylaxis).',
      'If the person carries their own prescribed epinephrine auto-injector, help them use it as prescribed.',
      'Help them sit comfortably if breathing is hard, or lie flat with legs raised if dizzy (unless vomiting).',
      'Stay with them until emergency responders arrive; call 112 again if symptoms worsen.',
    ],
  },
  {
    id: 'heart-attack',
    title: 'Heart attack',
    alert:
      'Chest pain or pressure, especially with sweating, breathlessness or pain spreading to the arm or jaw, needs 112 now.',
    steps: [
      'Call 112 and say you suspect a heart attack.',
      'Help the person sit down and rest in a comfortable position. Loosen tight clothing.',
      'Stay with them and keep them calm until help arrives.',
      'If they become unresponsive and stop breathing normally, begin CPR if you are trained.',
    ],
  },
];

export function EmergencyPage() {
  const [openId, setOpenId] = useState('heart-attack');

  useEffect(() => {
    document.title = 'Emergency Services — Care Connect AI';
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="flex-1">
        <section className="bg-emergency text-emergency-foreground">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-10 sm:px-6">
            <div className="min-w-0">
              <h1 className="flex items-center gap-3 text-3xl font-extrabold sm:text-4xl">
                <Siren className="size-9 shrink-0" aria-hidden="true" />
                Emergency Services
              </h1>
              <p className="mt-2 max-w-2xl text-sm opacity-95">
                For any life-threatening situation, call emergency services first. First aid
                supports a person until professionals arrive — it does not replace medical
                treatment.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/hospitals?emergency=1"
                className="inline-flex h-14 items-center justify-center gap-2 rounded-md border border-white/50 bg-black/20 px-6 text-base font-bold text-white hover:bg-black/30"
              >
                <Hospital className="size-4" aria-hidden="true" />
                Find Nearby Hospitals
              </Link>
              <a
                href="tel:112"
                className="inline-flex h-14 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border-0 bg-card px-8 text-lg font-extrabold text-emergency shadow-sm transition-colors hover:bg-card/90 hover:text-emergency"
              >
                <Phone className="size-4" aria-hidden="true" />
                Call 112
              </a>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <h2 className="text-2xl font-extrabold text-navy">Emergency numbers in India</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {EMERGENCY_NUMBERS.map((item) => (
              <div
                key={item.number}
                className="flex flex-col rounded-2xl border bg-card p-5 shadow-soft"
              >
                <span className="font-display text-4xl font-extrabold text-emergency">
                  {item.number}
                </span>
                <h3 className="mt-2 font-bold text-navy">{item.title}</h3>
                <p className="mt-1 flex-1 text-sm text-muted-foreground">
                  {item.description}
                </p>
                <a
                  href={`tel:${item.number}`}
                  className={
                    item.primary
                      ? 'mt-4 inline-flex h-9 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md bg-emergency px-4 py-2 text-sm font-medium text-emergency-foreground shadow transition-colors hover:bg-emergency/90'
                      : 'mt-4 inline-flex h-9 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground'
                  }
                >
                  <Phone className="size-4" aria-hidden="true" />
                  Call {item.number}
                </a>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-card py-12">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-2xl font-extrabold text-navy">First-aid awareness</h2>
              <Link
                to="/first-aid"
                className="text-sm font-semibold text-primary hover:underline"
              >
                Open full First-Aid Guide &rarr;
              </Link>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Educational guidance only. It is not a substitute for certified first-aid
              training or professional medical care.
            </p>

            <div className="mt-6">
              {FIRST_AID_TOPICS.map((item) => {
                const isOpen = openId === item.id;
                return (
                  <div key={item.id} className="border-b">
                    <h3 className="flex">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenId(isOpen ? null : item.id)}
                        className="flex flex-1 cursor-pointer items-center justify-between py-4 text-left text-base font-bold text-navy transition-all hover:underline"
                      >
                        {item.title}
                        <ChevronDown
                          className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    </h3>
                    {isOpen && (
                      <div className="pb-4 pt-0 text-sm">
                        <p className="rounded-xl bg-emergency-soft px-4 py-3 text-sm font-semibold text-emergency">
                          {item.alert}
                        </p>
                        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
                          {item.steps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
