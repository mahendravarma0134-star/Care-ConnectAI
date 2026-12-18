import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Loader2, Pill, Plus, SkipForward, Trash2 } from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export function MedicalHistoryPage() {
  const { accessToken, user, configured } = useAuth();
  const [symptoms, setSymptoms] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [medForm, setMedForm] = useState({
    medicineName: '',
    dosage: '',
    scheduleLabel: 'Daily after breakfast',
    reminderTime: '08:30',
  });

  useEffect(() => {
    document.title = 'Medical History & Medications — Care Connect AI';
  }, []);

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    const [symRes, medRes] = await Promise.all([
      apiRequest('/api/symptom-history', {}, accessToken),
      apiRequest('/api/medication-reminders', {}, accessToken),
    ]);
    setLoading(false);
    if (symRes.ok && symRes.data?.entries) setSymptoms(symRes.data.entries);
    if (medRes.ok && medRes.data?.reminders) setReminders(medRes.data.reminders);
  }, [accessToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const addReminder = async (e) => {
    e.preventDefault();
    if (!accessToken) return;
    setError('');
    const res = await apiRequest(
      '/api/medication-reminders',
      { method: 'POST', body: JSON.stringify(medForm) },
      accessToken
    );
    if (res.ok && res.data?.reminder) {
      setReminders((prev) => [...prev, res.data.reminder]);
      setMedForm({
        medicineName: '',
        dosage: '',
        scheduleLabel: 'Daily after breakfast',
        reminderTime: '08:30',
      });
    } else {
      setError(res.data?.error || 'Could not add medication schedule.');
    }
  };

  const markStatus = async (id, lastStatus) => {
    if (!accessToken) return;
    const res = await apiRequest(
      '/api/medication-reminders',
      { method: 'PATCH', body: JSON.stringify({ id, lastStatus }) },
      accessToken
    );
    if (res.ok && res.data?.reminder) {
      setReminders((prev) =>
        prev.map((r) => (r.id === id ? res.data.reminder : r))
      );
    }
  };

  const deleteReminder = async (id) => {
    if (!accessToken) return;
    const res = await apiRequest(
      `/api/medication-reminders?id=${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      accessToken
    );
    if (res.ok) {
      setReminders((prev) => prev.filter((r) => r.id !== id));
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-extrabold text-navy">
          Symptom History &amp; Medication Reminders
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Review your patient-reported symptom entries and manage medication schedules
          prescribed by your doctor.
        </p>

        {!configured || !user ? (
          <div className="mt-6 rounded-3xl border bg-card p-6 shadow-soft">
            <p className="font-bold text-navy">Sign in required</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Log in to view your private symptom history and medication reminders.
            </p>
            <Link
              to="/login"
              className="mt-4 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-white"
            >
              Go to Login
            </Link>
          </div>
        ) : loading ? (
          <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading records...
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* Symptom History */}
            <section className="space-y-4">
              <h2 className="text-xl font-bold text-navy">Symptom History</h2>
              <p className="rounded-xl bg-secondary/80 px-3.5 py-2 text-xs font-semibold text-navy">
                Patient-reported records only — not a confirmed medical diagnosis.
              </p>

              {symptoms.length === 0 ? (
                <div className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">
                  No symptom entries saved yet. Run the Symptom Analyzer while signed in to
                  log entries.
                </div>
              ) : (
                symptoms.map((entry) => (
                  <article
                    key={entry.id}
                    className="rounded-2xl border bg-card p-5 shadow-soft"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-muted-foreground">
                        {new Date(entry.created_at).toLocaleString()}
                      </span>
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold capitalize text-primary">
                        {entry.reported_severity}
                      </span>
                    </div>
                    <p className="mt-2 font-semibold text-navy">
                      {entry.symptoms_summary}
                    </p>
                    {entry.ai_explanation && (
                      <p className="mt-2 text-xs whitespace-pre-wrap text-muted-foreground">
                        {entry.ai_explanation}
                      </p>
                    )}
                    <p className="mt-2 text-[11px] font-medium text-muted-foreground">
                      {entry.record_disclaimer}
                    </p>
                  </article>
                ))
              )}
            </section>

            {/* Medication Reminders */}
            <section className="space-y-4">
              <h2 className="flex items-center gap-2 text-xl font-bold text-navy">
                <Pill className="size-5 text-primary" />
                Medication Reminders
              </h2>
              <p className="text-xs text-muted-foreground">
                Record only medicines and dosages entered by you or your healthcare
                professional. Care Connect AI never prescribes or adjusts dosages.
              </p>

              <form
                onSubmit={addReminder}
                className="space-y-3 rounded-2xl border bg-card p-5 shadow-soft"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    placeholder="Medicine name"
                    value={medForm.medicineName}
                    onChange={(e) =>
                      setMedForm({ ...medForm, medicineName: e.target.value })
                    }
                    className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                  />
                  <input
                    required
                    placeholder="Prescribed dosage (e.g. 500 mg)"
                    value={medForm.dosage}
                    onChange={(e) => setMedForm({ ...medForm, dosage: e.target.value })}
                    className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    placeholder="Schedule (e.g. Twice daily)"
                    value={medForm.scheduleLabel}
                    onChange={(e) =>
                      setMedForm({ ...medForm, scheduleLabel: e.target.value })
                    }
                    className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                  />
                  <input
                    required
                    type="time"
                    value={medForm.reminderTime}
                    onChange={(e) =>
                      setMedForm({ ...medForm, reminderTime: e.target.value })
                    }
                    className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                  />
                </div>
                {error && <p className="text-xs text-emergency">{error}</p>}
                <button
                  type="submit"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-white"
                >
                  <Plus className="size-3.5" />
                  Add Schedule
                </button>
              </form>

              {reminders.map((r) => (
                <article
                  key={r.id}
                  className="rounded-2xl border bg-card p-4 shadow-soft"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-navy">
                        {r.medicine_name} — {r.dosage}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {r.schedule_label} · Reminder at {r.reminder_time}
                      </p>
                    </div>
                    {r.last_status && (
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold capitalize text-primary">
                        {r.last_status}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => markStatus(r.id, 'taken')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-success-soft px-3 py-1 text-xs font-semibold text-success"
                    >
                      <Check className="size-3.5" />
                      Taken
                    </button>
                    <button
                      type="button"
                      onClick={() => markStatus(r.id, 'skipped')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-warning-soft px-3 py-1 text-xs font-semibold text-amber-800"
                    >
                      <SkipForward className="size-3.5" />
                      Skipped
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteReminder(r.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-3 py-1 text-xs font-semibold text-emergency"
                    >
                      <Trash2 className="size-3.5" />
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </section>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
