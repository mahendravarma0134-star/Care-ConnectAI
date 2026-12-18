import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bell, CalendarCheck, Loader2, Trash2 } from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export function AppointmentsPage() {
  const { accessToken, user, configured } = useAuth();
  const [searchParams] = useSearchParams();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    doctorId: searchParams.get('doctorId') || '',
    doctorName: searchParams.get('doctorName') || '',
    specialty: searchParams.get('specialty') || '',
    appointmentDate: '',
    appointmentTime: '10:00',
    reason: '',
    emailReminderEnabled: true,
  });

  useEffect(() => {
    document.title = 'Appointments — Care Connect AI';
  }, []);

  const loadAppointments = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    const res = await apiRequest('/api/appointments', {}, accessToken);
    setLoading(false);
    if (res.ok && res.data?.success) {
      setAppointments(res.data.appointments || []);
    } else {
      setError(res.data?.error || 'Unable to load appointments.');
    }
  }, [accessToken]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!accessToken) {
      setError('Please log in first to book and manage appointments.');
      return;
    }

    setSubmitting(true);
    setError('');
    setMessage('');

    const res = await apiRequest(
      '/api/appointments',
      {
        method: 'POST',
        body: JSON.stringify({
          doctorId: form.doctorId || null,
          doctorName: form.doctorName,
          specialty: form.specialty || null,
          appointmentDate: form.appointmentDate,
          appointmentTime: form.appointmentTime,
          reason: form.reason || null,
          emailReminderEnabled: form.emailReminderEnabled,
        }),
      },
      accessToken
    );

    setSubmitting(false);
    if (res.ok && res.data?.appointment) {
      setAppointments((prev) => [...prev, res.data.appointment]);
      setMessage(
        `Appointment confirmed with ${res.data.appointment.doctor_name}. ${
          res.data.emailStatus || ''
        }`
      );
      setForm((prev) => ({ ...prev, reason: '' }));
    } else {
      setError(res.data?.error || 'Could not create appointment.');
    }
  };

  const handleStatusChange = async (id, status) => {
    if (!accessToken) return;
    const res = await apiRequest(
      '/api/appointments',
      {
        method: 'PATCH',
        body: JSON.stringify({ id, status }),
      },
      accessToken
    );
    if (res.ok && res.data?.appointment) {
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? res.data.appointment : a))
      );
      setMessage(`Appointment status updated to ${status}.`);
    } else {
      setError(res.data?.error || 'Could not update appointment.');
    }
  };

  const handleDelete = async (id) => {
    if (!accessToken) return;
    const res = await apiRequest(
      `/api/appointments?id=${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      accessToken
    );
    if (res.ok) {
      setAppointments((prev) => prev.filter((a) => a.id !== id));
    } else {
      setError(res.data?.error || 'Could not delete appointment.');
    }
  };

  const upcomingCount = appointments.filter(
    (a) => a.status === 'confirmed' || a.status === 'rescheduled'
  ).length;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-navy">
              Doctor Appointments &amp; Reminders
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Book appointments, prevent double-booking, reschedule or cancel, and opt
              into email reminders.
            </p>
          </div>
          <Link
            to="/doctors"
            className="inline-flex h-10 items-center rounded-xl border border-input bg-card px-4 text-sm font-semibold text-navy hover:bg-accent"
          >
            Browse Doctors Directory
          </Link>
        </div>

        {!configured || !user ? (
          <div className="mt-6 rounded-3xl border bg-card p-6 shadow-soft">
            <p className="font-bold text-navy">Sign in required for appointments</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {!configured
                ? 'Supabase is not configured in .env.local yet. Configure Supabase Auth and database tables to store your personal appointments.'
                : 'Log in to your account to book, reschedule, or receive reminders for doctor appointments.'}
            </p>
            <Link
              to="/login"
              className="mt-4 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-white"
            >
              Go to Login
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.15fr]">
            {/* Booking Form */}
            <form
              onSubmit={handleBook}
              className="space-y-4 rounded-3xl border bg-card p-6 shadow-soft"
            >
              <h2 className="text-xl font-bold text-navy">Book an Appointment</h2>
              <div>
                <label className="text-sm font-medium" htmlFor="doctorName">
                  Doctor Name
                </label>
                <input
                  id="doctorName"
                  required
                  value={form.doctorName}
                  onChange={(e) => setForm({ ...form, doctorName: e.target.value })}
                  placeholder="Dr. Ananya Rao"
                  className="mt-1.5 flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                />
              </div>

              <div>
                <label className="text-sm font-medium" htmlFor="specialty">
                  Specialty
                </label>
                <input
                  id="specialty"
                  value={form.specialty}
                  onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                  placeholder="General Medicine / Cardiology"
                  className="mt-1.5 flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-sm font-medium" htmlFor="appointmentDate">
                    Date
                  </label>
                  <input
                    id="appointmentDate"
                    type="date"
                    required
                    value={form.appointmentDate}
                    onChange={(e) =>
                      setForm({ ...form, appointmentDate: e.target.value })
                    }
                    className="mt-1.5 flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium" htmlFor="appointmentTime">
                    Time Slot
                  </label>
                  <select
                    id="appointmentTime"
                    value={form.appointmentTime}
                    onChange={(e) =>
                      setForm({ ...form, appointmentTime: e.target.value })
                    }
                    className="mt-1.5 flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  >
                    <option value="09:30">09:30</option>
                    <option value="10:00">10:00</option>
                    <option value="11:30">11:30</option>
                    <option value="14:30">14:30</option>
                    <option value="16:00">16:00</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium" htmlFor="reason">
                  Visit Reason (optional)
                </label>
                <textarea
                  id="reason"
                  rows={2}
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-input bg-background p-3 text-sm"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={form.emailReminderEnabled}
                  onChange={(e) =>
                    setForm({ ...form, emailReminderEnabled: e.target.checked })
                  }
                  className="size-4 accent-primary"
                />
                Send optional appointment confirmation / reminder email
              </label>

              {message && (
                <p className="rounded-xl bg-success-soft px-3 py-2 text-xs font-medium text-ink">
                  {message}
                </p>
              )}
              {error && (
                <p className="rounded-xl bg-emergency-soft px-3 py-2 text-xs font-medium text-emergency">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <CalendarCheck className="size-4" />
                )}
                Confirm Appointment
              </button>
            </form>

            {/* Appointments List */}
            <section className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl border bg-card px-5 py-4 shadow-soft">
                <div className="flex items-center gap-2.5">
                  <Bell className="size-5 text-primary" />
                  <div>
                    <p className="text-sm font-bold text-navy">
                      Upcoming Appointment Reminders
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {upcomingCount} active appointment(s) scheduled
                    </p>
                  </div>
                </div>
              </div>

              {loading ? (
                <div className="flex items-center gap-2 rounded-2xl border bg-card p-6 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Loading appointments...
                </div>
              ) : appointments.length === 0 ? (
                <div className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">
                  No appointments scheduled yet.
                </div>
              ) : (
                appointments.map((apt) => (
                  <article
                    key={apt.id}
                    className="rounded-2xl border bg-card p-5 shadow-soft"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-navy">{apt.doctor_name}</h3>
                        <p className="text-xs text-muted-foreground">
                          {apt.specialty || 'Consultation'} · {apt.appointment_date} at{' '}
                          {apt.appointment_time}
                        </p>
                      </div>
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold capitalize text-primary">
                        {apt.status}
                      </span>
                    </div>

                    {apt.reason && (
                      <p className="mt-2 text-sm text-ink">{apt.reason}</p>
                    )}

                    <div className="mt-4 flex flex-wrap gap-2">
                      {apt.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(apt.id, 'cancelled')}
                          className="cursor-pointer rounded-lg border border-input px-3 py-1 text-xs font-semibold text-navy hover:bg-accent"
                        >
                          Cancel
                        </button>
                      )}
                      {apt.status === 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(apt.id, 'rescheduled')}
                          className="cursor-pointer rounded-lg border border-input px-3 py-1 text-xs font-semibold text-navy hover:bg-accent"
                        >
                          Mark Rescheduled
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(apt.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-3 py-1 text-xs font-semibold text-emergency hover:bg-emergency-soft"
                      >
                        <Trash2 className="size-3.5" />
                        Delete
                      </button>
                    </div>
                  </article>
                ))
              )}
            </section>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
