import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Hospital,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Share2,
  ShieldAlert,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

export function RedEmergencyAlert({
  assessment,
  emergencyId,
  adminEmailNotification = null,
  onAcknowledge = null,
  compact = false,
}) {
  const { accessToken } = useAuth();
  const { t } = useLanguage();

  const [shareOpen, setShareOpen] = useState(false);
  const [contactConsent, setContactConsent] = useState(false);
  const [locationConsent, setLocationConsent] = useState(false);
  const [notifying, setNotifying] = useState(false);
  const [notifyResult, setNotifyResult] = useState(null);

  if (!assessment?.emergencyDetected && !assessment?.showEmergencyAlert) {
    return null;
  }

  const warningSigns = Array.isArray(assessment.warningSigns)
    ? assessment.warningSigns
    : [];

  const getDeviceCoords = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

  const handleNotify = async () => {
    if (!contactConsent || notifying) return;
    setNotifying(true);
    setNotifyResult(null);

    let coords = null;
    if (locationConsent) {
      coords = await getDeviceCoords();
    }

    const res = await apiRequest(
      '/api/emergency/notify',
      {
        method: 'POST',
        body: JSON.stringify({
          emergencyId: emergencyId || assessment.emergencyId || `emg-${Date.now()}`,
          severity: assessment.severity || 'critical',
          warningSigns:
            warningSigns.length > 0
              ? warningSigns
              : ['Potential medical emergency reported'],
          reportedDuration: assessment.reportedDuration || null,
          severityIndicators: assessment.severityIndicators || [],
          latitude: coords?.latitude ?? null,
          longitude: coords?.longitude ?? null,
          locationConsent: Boolean(locationConsent && coords),
          contactConsent: true,
        }),
      },
      accessToken
    );

    setNotifying(false);
    setNotifyResult({
      ok: res.ok,
      status: res.status,
      ...(res.data || {}),
    });
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`emergency-pulse rounded-2xl border-4 border-red-950 bg-red-600 text-white shadow-lift ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-red-900/70 ring-2 ring-white/40">
          <ShieldAlert className="size-7 text-white" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black uppercase tracking-wider text-white">
            {t('emergencyAlertHeading')}
          </p>
          <h3 className="mt-1 text-lg font-extrabold text-white sm:text-2xl">
            {t('emergencyAlertTitle')}
          </h3>
          <p className="mt-1 text-sm font-semibold text-white/95">
            {t('emergencyAlertBody')}
          </p>

          {warningSigns.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {warningSigns.map((sign) => (
                <li
                  key={sign}
                  className="inline-flex items-center gap-1 rounded-full bg-red-950/60 px-3 py-1 text-xs font-bold text-white"
                >
                  <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                  {sign}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 rounded-xl bg-red-950/45 px-3.5 py-2.5 text-xs font-semibold text-white">
            Immediate medical help required — in India, call emergency number{' '}
            <strong className="text-sm underline">112</strong> right away. Do not drive
            yourself if feeling faint or having chest pain.
          </div>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
            <a
              href="tel:112"
              aria-label="Call Emergency 112"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-black text-red-700 shadow transition-colors hover:bg-red-50"
            >
              <Phone className="size-4" aria-hidden="true" />
              {t('call112Now')} (112)
            </a>

            <Link
              to="/hospitals?emergency=1"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-white/70 bg-red-800/70 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-red-900"
            >
              <Hospital className="size-4" aria-hidden="true" />
              {t('findNearestHospital')}
            </Link>

            <button
              type="button"
              onClick={() => setShareOpen((v) => !v)}
              className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-white/70 bg-red-800/70 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-red-900"
            >
              <Share2 className="size-4" aria-hidden="true" />
              {t('shareWithTrustedContact')}
            </button>
          </div>

          {/* Automatic Admin Email Status (honest status; never fakes success) */}
          {adminEmailNotification && (
            <div
              className={`mt-3 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                adminEmailNotification.status === 'sent'
                  ? 'bg-emerald-950/75 text-emerald-100'
                  : 'bg-red-950/80 text-amber-100'
              }`}
            >
              <Mail className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div>
                <p>
                  <strong>Emergency Admin Email Status:</strong>{' '}
                  {adminEmailNotification.message}
                </p>
              </div>
            </div>
          )}

          <p className="mt-3 text-xs text-white/95">
            Clicking Call 112 opens your phone dialler — you must place the call. If you are
            unable to call, ask someone nearby to dial <strong>112</strong> immediately.
          </p>

          {onAcknowledge && (
            <div className="mt-4 border-t border-white/30 pt-3">
              <button
                type="button"
                onClick={onAcknowledge}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/20 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-white/30"
              >
                <CheckCircle2 className="size-4" aria-hidden="true" />
                I Acknowledge This Emergency Alert
              </button>
            </div>
          )}

          {shareOpen && (
            <div className="mt-4 rounded-xl bg-red-950/75 p-4 text-sm text-white">
              <p className="font-bold">Consent required before transmitting personal details</p>
              <label className="mt-2 flex cursor-pointer items-start gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={contactConsent}
                  onChange={(e) => setContactConsent(e.target.checked)}
                  className="mt-0.5 size-4 accent-white"
                />
                <span>
                  I consent to send an emergency alert email to configured admin / verified
                  hospital / my opted-in trusted contact.
                </span>
              </label>

              <label className="mt-2 flex cursor-pointer items-start gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={locationConsent}
                  onChange={(e) => setLocationConsent(e.target.checked)}
                  className="mt-0.5 size-4 accent-white"
                />
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                  Also share my current GPS coordinates in the notification email.
                </span>
              </label>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!contactConsent || notifying}
                  onClick={handleNotify}
                  className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-white px-4 text-xs font-bold text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {notifying && <Loader2 className="size-3.5 animate-spin" />}
                  Send Emergency Notification
                </button>
                <span className="text-[11px] text-white/80">
                  Automated email notification is not an ambulance dispatch.
                </span>
              </div>

              {notifyResult && (
                <div className="mt-3 rounded-lg bg-white p-3 text-xs text-ink">
                  <p className="font-bold">
                    {notifyResult.message ||
                      notifyResult.error ||
                      'Notification response received'}
                  </p>
                  {notifyResult.statuses && (
                    <ul className="mt-1.5 space-y-1">
                      <li>
                        <strong>Admin:</strong> {notifyResult.statuses.admin}
                      </li>
                      <li>
                        <strong>Verified Hospital:</strong>{' '}
                        {notifyResult.statuses.hospital}
                      </li>
                      <li>
                        <strong>Trusted Contact:</strong>{' '}
                        {notifyResult.statuses.trustedContact}
                      </li>
                    </ul>
                  )}
                  {Array.isArray(notifyResult.deliveries) &&
                    notifyResult.deliveries.some((d) => d.status === 'failed' && d.error) && (
                      <div className="mt-2 rounded border border-red-200 bg-red-50 p-2 text-[11px] text-red-900">
                        {notifyResult.deliveries
                          .filter((d) => d.status === 'failed' && d.error)
                          .map((d, idx) => (
                            <p key={`${d.recipientType}-${idx}`}>
                              <strong>Delivery error ({d.recipient}):</strong> {d.error}
                            </p>
                          ))}
                      </div>
                    )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
