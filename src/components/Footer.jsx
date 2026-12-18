import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import { BrandMark } from './BrandMark.jsx';

export function Footer() {
  return (
    <footer id="contact" className="bg-navy text-navy-foreground">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <BrandMark
            rectClass="fill-teal"
            heartClass="fill-card"
            crossClass="fill-navy"
            textClass="text-navy-foreground"
            accentClass="text-teal"
          />
          <p className="mt-4 max-w-sm text-sm text-navy-foreground/75">
            Smart healthcare assistance powered by artificial intelligence. General health
            information only — not a substitute for a doctor.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-bold">Explore</h3>
          <ul className="mt-3 space-y-2 text-sm text-navy-foreground/75">
            <li>
              <Link className="hover:text-teal" to="/about">
                About Us
              </Link>
            </li>
            <li>
              <Link className="hover:text-teal" to="/services">
                Services
              </Link>
            </li>
            <li>
              <Link className="hover:text-teal" to="/ai-assistant">
                AI Assistant
              </Link>
            </li>
            <li>
              <Link className="hover:text-teal" to="/hospitals">
                Find Hospitals
              </Link>
            </li>
            <li>
              <Link className="hover:text-teal" to="/doctors">
                Doctors
              </Link>
            </li>
            <li>
              <Link className="hover:text-teal" to="/appointments">
                Appointments
              </Link>
            </li>
            <li>
              <Link className="hover:text-teal" to="/first-aid">
                First-Aid Guidance
              </Link>
            </li>
            <li>
              <Link className="hover:text-teal" to="/emergency-services">
                Emergency
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold">Contact &amp; Account</h3>
          <ul className="mt-3 space-y-2 text-sm text-navy-foreground/75">
            <li className="flex items-center gap-2">
              <Mail className="size-4 shrink-0" aria-hidden="true" />
              support@careconnect.example
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="size-4 shrink-0" aria-hidden="true" />
              India
            </li>
            <li>
              <a href="tel:112" className="flex items-center gap-2 font-semibold text-teal">
                <Phone className="size-4 shrink-0" aria-hidden="true" />
                Emergency: 112
              </a>
            </li>
            <li className="pt-2">
              <Link className="hover:text-teal" to="/profile">
                Emergency Profile &amp; Contacts
              </Link>
            </li>
            <li>
              <Link className="hover:text-teal" to="/settings">
                Language &amp; Accessibility
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-navy-foreground/15 py-4 text-center text-xs text-navy-foreground/60">
        © 2026 Care Connect AI. For information only; in an emergency call 112.
      </div>
    </footer>
  );
}
