import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Compass,
  ExternalLink,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  Star,
} from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';
import { HospitalMap } from '../components/HospitalMap.jsx';
import { apiRequest } from '../lib/api.js';
import { useLanguage } from '../context/LanguageContext.jsx';

const RADIUS_OPTIONS = [
  { label: '2 km', meters: 2000 },
  { label: '5 km', meters: 5000 },
  { label: '10 km', meters: 10000 },
  { label: '20 km', meters: 20000 },
];

export function HospitalsPage() {
  const { t } = useLanguage();

  const [radius, setRadius] = useState(5000);
  const [coords, setCoords] = useState(null);
  const [originLabel, setOriginLabel] = useState('');
  const [manualMode, setManualMode] = useState(false);
  const [manualQuery, setManualQuery] = useState('');
  const [liveTracking, setLiveTracking] = useState(false);
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'list' | 'map'

  const [locating, setLocating] = useState(false);
  const [searching, setSearching] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [apiError, setApiError] = useState('');
  const [fallbackNotice, setFallbackNotice] = useState({
    active: false,
    reason: '',
    provider: '',
  });
  const [hasSearched, setHasSearched] = useState(false);
  const [hospitals, setHospitals] = useState([]);
  const [disclaimer, setDisclaimer] = useState(
    'A listing from Google Places or OpenStreetMap does not confirm emergency bed availability, ICU capacity, or ambulance availability. In a life-threatening emergency, call 112 immediately.'
  );

  const watchIdRef = useRef(null);

  useEffect(() => {
    document.title = 'Find Hospitals — Care Connect AI';
  }, []);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const applySearchResponse = (res, fallbackCoords, fallbackLabel) => {
    setSearching(false);
    setHasSearched(true);

    if (res.data?.origin?.latitude && res.data?.origin?.longitude) {
      setCoords({
        latitude: res.data.origin.latitude,
        longitude: res.data.origin.longitude,
      });
    }
    if (res.data?.origin?.label) {
      setOriginLabel(res.data.origin.label);
    } else if (fallbackLabel) {
      setOriginLabel(fallbackLabel);
    } else if (fallbackCoords) {
      setOriginLabel(
        `${fallbackCoords.latitude.toFixed(4)}°, ${fallbackCoords.longitude.toFixed(4)}°`
      );
    }
    if (res.data?.disclaimer) {
      setDisclaimer(res.data.disclaimer);
    }

    if (res.ok && res.data?.success) {
      setHospitals(res.data.hospitals || []);
      setApiError('');
      setFallbackNotice({
        active: Boolean(res.data.fallbackActive),
        reason: res.data.fallbackReason || '',
        provider: res.data.provider || '',
      });
    } else {
      setHospitals([]);
      setFallbackNotice({ active: false, reason: '', provider: '' });
      setApiError(
        res.data?.error || 'Unable to fetch nearby hospitals. Please try again.'
      );
    }
  };

  const searchByCoordinates = async (lat, lng, nextRadius = radius) => {
    setSearching(true);
    setApiError('');
    setFallbackNotice({ active: false, reason: '', provider: '' });
    const res = await apiRequest('/api/hospitals/nearby', {
      method: 'POST',
      body: JSON.stringify({
        latitude: lat,
        longitude: lng,
        radius: nextRadius,
      }),
    });
    applySearchResponse(res, { latitude: lat, longitude: lng });
  };

  const requestCurrentLocation = () => {
    setManualMode(false);
    setLocationError('');
    setApiError('');
    setHasSearched(false);

    if (!navigator.geolocation) {
      setLocationError(
        'Geolocation is not supported by your browser. Please enter your location manually.'
      );
      setManualMode(true);
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLocating(false);
        const next = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        setCoords(next);
        await searchByCoordinates(next.latitude, next.longitude, radius);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError(
            'Location access is disabled. Enable location permission or enter your location manually.'
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setLocationError(
            'Location information is unavailable right now. Try refreshing or entering your location manually.'
          );
        } else if (err.code === err.TIMEOUT) {
          setLocationError(
            'Location request timed out. Try again or enter your location manually.'
          );
        } else {
          setLocationError(
            'Unable to access device location. Enter your location manually.'
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 60000,
      }
    );
  };

  const toggleLiveTracking = () => {
    if (!navigator.geolocation) return;

    if (liveTracking) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setLiveTracking(false);
      return;
    }

    setLiveTracking(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const next = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        setCoords(next);
        setOriginLabel(`${next.latitude.toFixed(4)}°, ${next.longitude.toFixed(4)}°`);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError(
            'Location access is disabled. Enable location permission or enter your location manually.'
          );
          setLiveTracking(false);
        }
      },
      { enableHighAccuracy: true, maximumAge: 15000 }
    );
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const query = manualQuery.trim();
    if (!query) return;

    setSearching(true);
    setHasSearched(false);
    setApiError('');
    setLocationError('');
    setFallbackNotice({ active: false, reason: '', provider: '' });
    const res = await apiRequest('/api/hospitals/nearby', {
      method: 'POST',
      body: JSON.stringify({ query, radius }),
    });
    applySearchResponse(res, null, query);
  };

  const handleRadiusChange = async (nextMeters) => {
    setRadius(nextMeters);
    if (coords) {
      await searchByCoordinates(coords.latitude, coords.longitude, nextMeters);
    } else if (manualMode && manualQuery.trim()) {
      setSearching(true);
      const query = manualQuery.trim();
      const res = await apiRequest('/api/hospitals/nearby', {
        method: 'POST',
        body: JSON.stringify({ query, radius: nextMeters }),
      });
      applySearchResponse(res, null, query);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {/* Emergency Quick Strip */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-emergency-soft px-4 py-3 text-sm">
          <p className="font-semibold text-emergency">
            Life-threatening emergency? Do not wait to search — call 112 immediately.
          </p>
          <a
            href="tel:112"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-emergency px-4 text-xs font-extrabold text-white shadow hover:bg-emergency/90"
          >
            <Phone className="size-3.5" aria-hidden="true" />
            Call 112 Now
          </a>
        </div>

        {/* Location Permission Card */}
        <section className="rounded-3xl border bg-card p-6 shadow-soft sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-primary">
                <Compass className="size-3.5" aria-hidden="true" />
                Location Intelligence
              </span>
              <h1 className="mt-3 text-3xl font-extrabold text-navy">
                {t('findHospitalsNearYou')}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {t('findHospitalsDesc')}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={requestCurrentLocation}
                disabled={locating || searching}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90 disabled:opacity-60"
              >
                {locating ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Navigation className="size-4" aria-hidden="true" />
                )}
                {t('enableMyLocation')}
              </button>

              <button
                type="button"
                onClick={() => setManualMode((v) => !v)}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-input bg-background px-5 text-sm font-semibold text-navy shadow-sm hover:bg-accent"
              >
                <Search className="size-4" aria-hidden="true" />
                {t('enterLocationManually')}
              </button>
            </div>
          </div>

          {/* Detected Location & Controls */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t pt-5">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {coords ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-success-soft px-3.5 py-1.5 font-medium text-ink">
                  <MapPin className="size-4 text-success" aria-hidden="true" />
                  <span>
                    Detected: <strong>{originLabel}</strong> (
                    {coords.latitude.toFixed(4)}, {coords.longitude.toFixed(4)})
                  </span>
                </span>
              ) : (
                <span className="text-muted-foreground">
                  No active location selected yet.
                </span>
              )}

              {coords && (
                <>
                  <button
                    type="button"
                    onClick={requestCurrentLocation}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-background px-3 text-xs font-medium hover:bg-accent"
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Refresh Location
                  </button>
                  <button
                    type="button"
                    onClick={() => searchByCoordinates(coords.latitude, coords.longitude)}
                    disabled={searching}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-background px-3 text-xs font-medium hover:bg-accent"
                  >
                    <Search className="size-3.5" aria-hidden="true" />
                    Search Again
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={liveTracking}
                      onChange={toggleLiveTracking}
                      className="size-3.5 accent-primary"
                    />
                    Live Tracking
                  </label>
                </>
              )}
            </div>

            {/* Search Radius */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-muted-foreground">
                Search Radius:
              </span>
              {RADIUS_OPTIONS.map((opt) => (
                <button
                  key={opt.meters}
                  type="button"
                  onClick={() => handleRadiusChange(opt.meters)}
                  className={`h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors ${
                    radius === opt.meters
                      ? 'bg-electric text-white'
                      : 'border border-input bg-background text-navy hover:bg-accent'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Manual Location Entry Form */}
          {manualMode && (
            <form
              onSubmit={handleManualSubmit}
              className="mt-4 flex flex-col gap-2 rounded-2xl bg-secondary/60 p-4 sm:flex-row"
            >
              <input
                type="text"
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                placeholder="Enter city, area, landmark, or PIN code (e.g., Banjara Hills, Hyderabad)"
                aria-label="Manual location search"
                className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
              />
              <button
                type="submit"
                disabled={searching || !manualQuery.trim()}
                className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90 disabled:opacity-50"
              >
                {searching && <Loader2 className="size-4 animate-spin" />}
                Search Hospitals
              </button>
            </form>
          )}

          {/* Location Permission / Geolocation Error */}
          {locationError && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-warning-soft p-4 text-sm text-ink"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-700" />
                <div>
                  <p className="font-bold">{locationError}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    You can enable browser location permission or use &ldquo;Enter Location
                    Manually&rdquo;.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={requestCurrentLocation}
                  className="cursor-pointer rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-semibold hover:bg-accent"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => setManualMode(true)}
                  className="cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Enter Manually
                </button>
              </div>
            </div>
          )}

          {/* Graceful Fallback Info Notice */}
          {fallbackNotice.active && !apiError && (
            <div
              role="status"
              className="mt-4 flex flex-wrap items-start gap-2.5 rounded-2xl border border-amber-300 bg-warning-soft p-4 text-sm text-ink"
            >
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-700" />
              <div>
                <p className="font-bold">
                  Fallback Provider Active ({fallbackNotice.provider || 'OpenStreetMap'})
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {fallbackNotice.reason ||
                    'Google Places API reached a demo limit or is unconfigured; showing real medical facilities from OpenStreetMap without billing.'}
                </p>
              </div>
            </div>
          )}

          {/* Backend / API Error */}
          {apiError && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-emergency-soft p-4 text-sm text-emergency"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 size-5 shrink-0" />
                <div>
                  <p className="font-bold">Hospital Search Unavailable</p>
                  <p className="mt-0.5 text-xs">{apiError}</p>
                </div>
              </div>
              {coords && (
                <button
                  type="button"
                  onClick={() => searchByCoordinates(coords.latitude, coords.longitude)}
                  className="cursor-pointer rounded-lg bg-emergency px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Retry
                </button>
              )}
            </div>
          )}
        </section>

        {/* Results + Map Section */}
        {(coords || hasSearched) && (
          <section className="mt-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-navy">
                  Nearby Medical Facilities ({hospitals.length})
                </h2>
                <p className="text-xs text-muted-foreground">{disclaimer}</p>
              </div>

              <div className="inline-flex rounded-xl border bg-card p-1 shadow-soft">
                <button
                  type="button"
                  onClick={() => setViewMode('split')}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    viewMode === 'split'
                      ? 'bg-primary text-white'
                      : 'text-muted-foreground'
                  }`}
                >
                  Split View
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    viewMode === 'list'
                      ? 'bg-primary text-white'
                      : 'text-muted-foreground'
                  }`}
                >
                  <List className="size-3.5" />
                  List
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('map')}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    viewMode === 'map'
                      ? 'bg-primary text-white'
                      : 'text-muted-foreground'
                  }`}
                >
                  <MapIcon className="size-3.5" />
                  Map
                </button>
              </div>
            </div>

            {searching ? (
              <div className="flex items-center justify-center gap-3 rounded-3xl border bg-card p-12 text-sm text-muted-foreground shadow-soft">
                <Loader2 className="size-5 animate-spin text-primary" />
                Searching verified hospitals within {radius / 1000} km...
              </div>
            ) : (
              <div
                className={
                  viewMode === 'split'
                    ? 'grid gap-6 lg:grid-cols-[1.1fr_1fr]'
                    : 'space-y-4'
                }
              >
                {viewMode !== 'map' && (
                  <div className="space-y-3">
                    {hospitals.length === 0 && !apiError ? (
                      <div className="rounded-3xl border bg-card p-8 text-center shadow-soft">
                        <p className="font-bold text-navy">
                          Unable to find hospitals in this search area. Try increasing the
                          search radius or entering another location.
                        </p>
                      </div>
                    ) : (
                      hospitals.map((h) => (
                        <article
                          key={h.id}
                          className="rounded-2xl border bg-card p-5 shadow-soft transition-shadow hover:shadow-lift"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <h3 className="text-lg font-bold text-navy">{h.name}</h3>
                              <p className="mt-1 text-sm text-muted-foreground">
                                {h.address}
                              </p>
                            </div>
                            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-primary">
                              {h.distanceKm} km
                            </span>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                            {h.rating !== null && (
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                                <Star className="size-3.5 fill-amber-400 text-amber-500" />
                                {h.rating}
                                {h.userRatingCount ? ` (${h.userRatingCount})` : ''}
                              </span>
                            )}
                            {h.openNow !== null && (
                              <span
                                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                                  h.openNow
                                    ? 'bg-success-soft text-success'
                                    : 'bg-muted text-muted-foreground'
                                }`}
                              >
                                {h.openNow ? 'Open now' : 'Closed'}
                              </span>
                            )}
                            <span className="text-muted-foreground">
                              Source: {h.source}
                            </span>
                          </div>

                          <div className="mt-4 flex flex-wrap gap-2">
                            <a
                              href={h.directionsUri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:bg-primary/90"
                            >
                              <Navigation className="size-3.5" />
                              Directions in Google Maps
                              <ExternalLink className="size-3" />
                            </a>
                            {h.phoneNumber && (
                              <a
                                href={`tel:${h.phoneNumber}`}
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-input bg-background px-4 text-xs font-semibold text-navy hover:bg-accent"
                              >
                                <Phone className="size-3.5" />
                                {h.phoneNumber}
                              </a>
                            )}
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                )}

                {viewMode !== 'list' && coords && (
                  <div className="lg:sticky lg:top-20 lg:self-start">
                    <HospitalMap
                      origin={{
                        latitude: coords.latitude,
                        longitude: coords.longitude,
                        label: originLabel || 'Your Location',
                      }}
                      hospitals={hospitals}
                    />
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
