import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Loader2, MapPin, Stethoscope } from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';
import { apiRequest } from '../lib/api.js';

export function DoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [specialty, setSpecialty] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Doctors — Care Connect AI';
  }, []);

  const fetchDoctors = async (spec = '') => {
    setLoading(true);
    setError('');
    const qs = spec.trim() ? `?specialty=${encodeURIComponent(spec.trim())}` : '';
    const res = await apiRequest(`/api/doctors${qs}`);
    setLoading(false);

    if (res.ok && res.data?.success) {
      setDoctors(res.data.doctors || []);
    } else {
      setDoctors([]);
      setError(res.data?.error || 'Unable to load doctors directory.');
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, []);

  const handleFilter = (e) => {
    e.preventDefault();
    fetchDoctors(specialty);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-navy">Doctors Directory</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Verified active doctors loaded from Supabase. Book an appointment directly
              with any specialist.
            </p>
          </div>

          <form onSubmit={handleFilter} className="flex gap-2">
            <input
              type="text"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="Filter by specialty (e.g. Cardiology)"
              className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
            />
            <button
              type="submit"
              className="h-10 cursor-pointer rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90"
            >
              Filter
            </button>
          </form>
        </div>

        {loading ? (
          <div className="mt-8 flex items-center justify-center gap-2 rounded-3xl border bg-card p-10 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            Loading doctors...
          </div>
        ) : error ? (
          <div className="mt-8 rounded-3xl border border-amber-300 bg-warning-soft p-6 text-sm text-ink">
            <p className="font-bold">Doctors directory unavailable</p>
            <p className="mt-1 text-muted-foreground">{error}</p>
          </div>
        ) : doctors.length === 0 ? (
          <div className="mt-8 rounded-3xl border bg-card p-8 text-center text-sm text-muted-foreground shadow-soft">
            No active doctors found in the database yet. Run{' '}
            <code>supabase/seed_doctors.sql</code> or add doctors to your Supabase{' '}
            <code>doctors</code> table.
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {doctors.map((doc) => (
              <article
                key={doc.id}
                className="flex flex-col justify-between rounded-3xl border bg-card p-6 shadow-soft"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-bold text-navy">{doc.full_name}</h2>
                      <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                        <Stethoscope className="size-4" />
                        {doc.specialty}
                      </p>
                    </div>
                    {doc.consultation_fee_inr != null && (
                      <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-navy">
                        ₹{doc.consultation_fee_inr}
                      </span>
                    )}
                  </div>
                  {doc.qualification && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {doc.qualification}
                    </p>
                  )}
                  {(doc.hospital_name || doc.city) && (
                    <p className="mt-2 flex items-center gap-1.5 text-sm text-ink">
                      <MapPin className="size-4 text-muted-foreground" />
                      {[doc.hospital_name, doc.city].filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t pt-4">
                  <span className="text-xs text-muted-foreground">
                    Languages: {(doc.languages || ['English']).join(', ')}
                  </span>
                  <Link
                    to={`/appointments?doctorId=${encodeURIComponent(doc.id)}&doctorName=${encodeURIComponent(doc.full_name)}&specialty=${encodeURIComponent(doc.specialty)}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:bg-primary/90"
                  >
                    <Calendar className="size-3.5" />
                    Book Slot
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
