import { useEffect, useState } from 'react';
import { Activity, Loader2, ShieldCheck } from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';
import { RedEmergencyAlert } from '../components/RedEmergencyAlert.jsx';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const QUICK_SYMPTOMS = [
  'Fever',
  'Cough',
  'Headache',
  'Sore throat',
  'Severe chest pain',
  'Difficulty breathing',
  'Dizziness / fainting',
  'Slurred speech or facial droop',
  'Severe bleeding',
];

export function SymptomAnalyzerPage() {
  const { accessToken, user } = useAuth();
  const [symptomsText, setSymptomsText] = useState('');
  const [duration, setDuration] = useState('Less than 24 hours');
  const [selectedChips, setSelectedChips] = useState([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [aiInfo, setAiInfo] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Symptom Analyzer — Care Connect AI';
  }, []);

  const toggleChip = (label) => {
    setSelectedChips((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    const combined = [selectedChips.join(', '), symptomsText.trim()]
      .filter(Boolean)
      .join('. ');

    if (combined.length < 2) {
      setError('Please describe at least one symptom or select a symptom chip.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);
    setAiInfo('');
    setSavedNotice('');

    const assessRes = await apiRequest(
      '/api/emergency/assess',
      {
        method: 'POST',
        body: JSON.stringify({
          message: `${combined} (Duration: ${duration})`,
        }),
      },
      accessToken
    );

    if (!assessRes.ok) {
      setLoading(false);
      setError(assessRes.data?.error || 'Unable to assess symptoms.');
      return;
    }

    setResult(assessRes.data);

    // Fetch optional AI explanation
    const chatRes = await apiRequest(
      '/api/health-chat',
      {
        method: 'POST',
        body: JSON.stringify({
          message: `Structured symptom check: ${combined}. Duration: ${duration}. Please explain possible non-diagnostic causes and warning signs simply.`,
        }),
      },
      accessToken
    );

    const explanationText = chatRes.data?.reply || '';
    if (chatRes.ok && explanationText) {
      setAiInfo(explanationText);
    } else if (chatRes.data?.error) {
      setAiInfo(chatRes.data.error);
    }

    // Save to symptom_history when logged in
    if (user && accessToken) {
      const saveRes = await apiRequest(
        '/api/symptom-history',
        {
          method: 'POST',
          body: JSON.stringify({
            symptomsSummary: combined,
            duration,
            reportedSeverity: assessRes.data.severity || 'moderate',
            warningSigns: assessRes.data.warningSigns || [],
            aiExplanation: explanationText || assessRes.data.recommendedAction,
            emergencyDetected: Boolean(assessRes.data.emergencyDetected),
          }),
        },
        accessToken
      );
      if (saveRes.ok) {
        setSavedNotice('Saved to your Symptom History (patient-reported record).');
      }
    }

    setLoading(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <div className="rounded-3xl border bg-card p-6 shadow-soft sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-primary">
            <Activity className="size-3.5" aria-hidden="true" />
            Structured Safety Assessment
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-navy">Symptom Analyzer</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Select or describe what you are experiencing. Results are checked against
            conservative medical emergency safety rules and never replace a doctor.
          </p>

          <form onSubmit={handleAnalyze} className="mt-6 space-y-5">
            <div>
              <p className="text-sm font-semibold text-navy">Quick symptoms</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {QUICK_SYMPTOMS.map((item) => {
                  const active = selectedChips.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleChip(item)}
                      className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-white'
                          : 'border bg-background text-ink hover:bg-secondary'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-semibold text-navy" htmlFor="duration">
                  How long have you had these symptoms?
                </label>
                <select
                  id="duration"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="mt-1.5 flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option>Started just now / minutes ago</option>
                  <option>Less than 24 hours</option>
                  <option>1–3 days</option>
                  <option>More than 3 days</option>
                  <option>More than 2 weeks</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-sm font-semibold text-navy" htmlFor="symptomsText">
                Describe your symptoms in detail
              </label>
              <textarea
                id="symptomsText"
                rows={4}
                value={symptomsText}
                onChange={(e) => setSymptomsText(e.target.value)}
                placeholder="Example: Mild headache and cough, or severe chest pressure with shortness of breath..."
                className="mt-1.5 w-full rounded-xl border border-input bg-background p-3 text-sm focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-emergency-soft px-4 py-2.5 text-sm font-medium text-emergency">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90 disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ShieldCheck className="size-4" />
              )}
              Assess Symptoms
            </button>
          </form>
        </div>

        {/* Assessment Output */}
        {result && (
          <section className="mt-6 space-y-4">
            <div className="rounded-3xl border bg-card p-6 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-extrabold text-navy">Assessment Result</h2>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase ${
                    result.severity === 'critical'
                      ? 'bg-emergency text-white'
                      : result.severity === 'urgent'
                        ? 'bg-warning-soft text-amber-800'
                        : 'bg-secondary text-primary'
                  }`}
                >
                  Severity: {result.severity}
                </span>
              </div>

              <p className="mt-3 text-sm font-semibold text-ink">
                Recommended action: {result.recommendedAction}
              </p>

              {result.warningSigns?.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Identified warning signs
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-ink">
                    {result.warningSigns.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {aiInfo && (
                <div className="mt-4 rounded-2xl bg-background p-4 text-sm whitespace-pre-wrap text-ink">
                  {aiInfo}
                </div>
              )}

              <p className="mt-3 text-xs text-muted-foreground">
                Educational guidance only — not a confirmed diagnosis.{' '}
                {savedNotice && <strong className="text-primary">{savedNotice}</strong>}
              </p>
            </div>

            {/* Mandatory placement: RED EMERGENCY ALERT immediately below symptom result */}
            {result.showEmergencyAlert && (
              <RedEmergencyAlert
                assessment={result}
                emergencyId={result.emergencyId}
                adminEmailNotification={result.adminEmailNotification}
              />
            )}
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
