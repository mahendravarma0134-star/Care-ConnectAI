import { getEnv } from './env';

export interface NearbyHospitalItem {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  phoneNumber: string | null;
  rating: number | null;
  userRatingCount: number | null;
  openNow: boolean | null;
  googleMapsUri: string;
  directionsUri: string;
  primaryType: string | null;
  source: string;
}

export interface NearbyHospitalsResponse {
  success: boolean;
  configured: boolean;
  fallbackActive: boolean;
  fallbackReason?: string;
  origin: {
    latitude: number;
    longitude: number;
    label: string;
  };
  radiusMeters: number;
  hospitals: NearbyHospitalItem[];
  disclaimer: string;
  provider: string;
  error?: string;
  errorCode?: string;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

interface GooglePlaceRaw {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  rating?: number;
  userRatingCount?: number;
  currentOpeningHours?: { openNow?: boolean };
  googleMapsUri?: string;
  primaryType?: string;
}

interface OverpassElement {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

interface NominatimItem {
  place_id?: number;
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  type?: string;
  category?: string;
  extratags?: Record<string, string>;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    street?: string;
    locality?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    postcode?: string;
  };
}

const OSM_USER_AGENT = 'CareConnectAI-Swasthya/1.0 (+https://care-connect-ai.local)';

// Standard Places API (New) field mask (omits UGC fields like photos/reviews for Demo Key safety)
const PLACE_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.nationalPhoneNumber',
  'places.internationalPhoneNumber',
  'places.rating',
  'places.userRatingCount',
  'places.currentOpeningHours.openNow',
  'places.googleMapsUri',
  'places.primaryType',
].join(',');

// Minimal Places API (New) Essentials field mask used automatically if a Maps Demo Key rejects extended fields
const DEMO_LITE_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.googleMapsUri',
  'places.primaryType',
].join(',');

export const HOSPITAL_FACILITY_DISCLAIMER =
  'A listing from Google Places or OpenStreetMap does not confirm emergency bed availability, ICU capacity, or ambulance availability. In a life-threatening emergency, call 112 immediately.';

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function buildDirectionsUri(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  placeId?: string
): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destLat},${destLng}${
    placeId ? `&destination_place_id=${encodeURIComponent(placeId)}` : ''
  }`;
}

function formatPhotonLabel(props?: PhotonFeature['properties'], fallback = ''): string {
  if (!props) return fallback;
  const parts = [
    props.name,
    props.street || props.locality || props.district,
    props.city || props.county,
    props.state,
  ].filter(Boolean);
  const unique = [...new Set(parts)];
  return unique.length > 0 ? unique.join(', ') : fallback;
}

async function photonGeocodeQuery(query: string): Promise<{
  ok: true;
  latitude: number;
  longitude: number;
  formattedAddress: string;
  provider: string;
} | null> {
  try {
    const url = new URL('https://photon.komoot.io/api/');
    url.searchParams.set('q', query);
    url.searchParams.set('limit', '1');
    const res = await fetchWithTimeout(
      url.toString(),
      { headers: { Accept: 'application/json', 'User-Agent': OSM_USER_AGENT } },
      5000
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { features?: PhotonFeature[] };
    const first = data.features?.[0];
    const coords = first?.geometry?.coordinates;
    if (!coords || coords.length < 2) return null;
    const [lon, lat] = coords;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return {
      ok: true,
      latitude: lat,
      longitude: lon,
      formattedAddress: formatPhotonLabel(first.properties, query),
      provider: 'OpenStreetMap Photon (Fallback)',
    };
  } catch {
    return null;
  }
}

async function photonReverseLabel(
  latitude: number,
  longitude: number
): Promise<string | null> {
  try {
    const url = new URL('https://photon.komoot.io/reverse');
    url.searchParams.set('lat', String(latitude));
    url.searchParams.set('lon', String(longitude));
    const res = await fetchWithTimeout(
      url.toString(),
      { headers: { Accept: 'application/json', 'User-Agent': OSM_USER_AGENT } },
      4000
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { features?: PhotonFeature[] };
    const props = data.features?.[0]?.properties;
    return formatPhotonLabel(props) || null;
  } catch {
    return null;
  }
}

async function nominatimGeocodeQuery(query: string): Promise<{
  ok: true;
  latitude: number;
  longitude: number;
  formattedAddress: string;
  provider: string;
} | {
  ok: false;
  status: number;
  errorCode: string;
  error: string;
}> {
  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('limit', '1');
    url.searchParams.set('q', query);

    const res = await fetchWithTimeout(
      url.toString(),
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': OSM_USER_AGENT,
        },
      },
      6000
    );

    if (!res.ok) {
      return {
        ok: false,
        status: 502,
        errorCode: 'NOMINATIM_GEOCODE_ERROR',
        error: `Fallback location lookup returned HTTP ${res.status}.`,
      };
    }

    const items = (await res.json()) as NominatimItem[];
    const first = items?.[0];
    const lat = first?.lat ? Number.parseFloat(first.lat) : Number.NaN;
    const lon = first?.lon ? Number.parseFloat(first.lon) : Number.NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return {
        ok: false,
        status: 404,
        errorCode: 'LOCATION_NOT_FOUND',
        error: `Could not locate "${query}". Try entering a more specific city, area, or postal code.`,
      };
    }

    return {
      ok: true,
      latitude: lat,
      longitude: lon,
      formattedAddress: first.display_name || query,
      provider: 'OpenStreetMap Nominatim (Fallback)',
    };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      errorCode: 'GEOCODE_NETWORK_ERROR',
      error:
        err instanceof Error
          ? `Location lookup failed: ${err.message}`
          : 'Network error during location lookup.',
    };
  }
}

async function nominatimReverseLabel(
  latitude: number,
  longitude: number
): Promise<string | null> {
  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('lat', String(latitude));
    url.searchParams.set('lon', String(longitude));
    const res = await fetchWithTimeout(
      url.toString(),
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': OSM_USER_AGENT,
        },
      },
      4500
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        suburb?: string;
        neighbourhood?: string;
        city?: string;
        town?: string;
        state_district?: string;
        state?: string;
      };
    };
    const addr = data.address;
    if (addr) {
      const compact = [
        addr.neighbourhood || addr.suburb,
        addr.city || addr.town || addr.state_district,
        addr.state,
      ]
        .filter(Boolean)
        .join(', ');
      if (compact) return compact;
    }
    return data.display_name || null;
  } catch {
    return null;
  }
}

export async function geocodeManualQuery(query: string): Promise<{
  ok: true;
  latitude: number;
  longitude: number;
  formattedAddress: string;
  provider: string;
} | {
  ok: false;
  status: number;
  errorCode: string;
  error: string;
}> {
  const env = getEnv();
  if (env.googleMapsApiKey) {
    try {
      const res = await fetchWithTimeout(
        'https://places.googleapis.com/v1/places:searchText',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': env.googleMapsApiKey,
            'X-Goog-FieldMask': 'places.formattedAddress,places.location,places.displayName',
          },
          body: JSON.stringify({
            textQuery: query,
            maxResultCount: 1,
          }),
        },
        7000
      );

      if (res.ok) {
        const data = (await res.json()) as { places?: GooglePlaceRaw[] };
        const first = data.places?.[0];
        if (
          first?.location &&
          typeof first.location.latitude === 'number' &&
          typeof first.location.longitude === 'number'
        ) {
          return {
            ok: true,
            latitude: first.location.latitude,
            longitude: first.location.longitude,
            formattedAddress: first.formattedAddress || first.displayName?.text || query,
            provider: 'Google Places API (New)',
          };
        }
      }
    } catch {
      // Fall through to free OpenStreetMap Photon / Nominatim fallback
    }
  }

  // Use Photon first so Nominatim's 1-req/sec quota stays completely free for hospital POI lookups
  const photon = await photonGeocodeQuery(query);
  if (photon) return photon;

  return nominatimGeocodeQuery(query);
}

export async function reverseGeocodeLabel(
  latitude: number,
  longitude: number
): Promise<string> {
  const env = getEnv();
  const fallback = `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`;

  if (env.googleMapsApiKey) {
    try {
      const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
      url.searchParams.set('latlng', `${latitude},${longitude}`);
      url.searchParams.set('key', env.googleMapsApiKey);
      const res = await fetchWithTimeout(url.toString(), { method: 'GET' }, 4500);
      if (res.ok) {
        const data = (await res.json()) as {
          status?: string;
          results?: Array<{ formatted_address?: string }>;
        };
        if (data.status === 'OK' && data.results?.[0]?.formatted_address) {
          return data.results[0].formatted_address;
        }
      }
    } catch {
      // Fall back to OpenStreetMap Photon / Nominatim reverse
    }
  }

  const photonLabel = await photonReverseLabel(latitude, longitude);
  if (photonLabel) return photonLabel;

  const osmLabel = await nominatimReverseLabel(latitude, longitude);
  return osmLabel || fallback;
}

function formatOsmAddress(tags: Record<string, string>, fallbackArea: string): string {
  if (tags['addr:full']) return tags['addr:full'];
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
  const parts = [
    street,
    tags['addr:suburb'] || tags['addr:neighbourhood'],
    tags['addr:city'] || tags['addr:town'] || tags['addr:district'],
    tags['addr:state'],
    tags['addr:postcode'],
  ].filter(Boolean);

  if (parts.length > 0) return parts.join(', ');
  return fallbackArea ? `Near ${fallbackArea}` : 'OpenStreetMap verified coordinates';
}

function mapGooglePlaces(
  places: GooglePlaceRaw[],
  originLat: number,
  originLng: number
): NearbyHospitalItem[] {
  return places
    .filter(
      (p) =>
        p.location &&
        typeof p.location.latitude === 'number' &&
        typeof p.location.longitude === 'number'
    )
    .map((p) => {
      const hLat = p.location!.latitude!;
      const hLng = p.location!.longitude!;
      const distanceKm = haversineKm(originLat, originLng, hLat, hLng);
      const placeId = p.id || `${hLat},${hLng}`;

      return {
        id: placeId,
        name: p.displayName?.text || 'Medical Facility',
        address: p.formattedAddress || 'Address not provided',
        latitude: hLat,
        longitude: hLng,
        distanceKm,
        phoneNumber: p.nationalPhoneNumber || p.internationalPhoneNumber || null,
        rating: typeof p.rating === 'number' ? p.rating : null,
        userRatingCount:
          typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
        openNow:
          typeof p.currentOpeningHours?.openNow === 'boolean'
            ? p.currentOpeningHours.openNow
            : null,
        googleMapsUri:
          p.googleMapsUri ||
          `https://www.google.com/maps/search/?api=1&query=${hLat},${hLng}`,
        directionsUri: buildDirectionsUri(originLat, originLng, hLat, hLng, p.id),
        primaryType: p.primaryType || null,
        source: 'Google Places API (New)',
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

async function callGoogleSearchNearby(
  apiKey: string,
  params: { latitude: number; longitude: number; radius: number },
  fieldMask: string,
  includedTypes: string[]
) {
  const res = await fetchWithTimeout(
    'https://places.googleapis.com/v1/places:searchNearby',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': fieldMask,
      },
      body: JSON.stringify({
        includedTypes,
        maxResultCount: 20,
        rankPreference: 'DISTANCE',
        locationRestriction: {
          circle: {
            center: {
              latitude: params.latitude,
              longitude: params.longitude,
            },
            radius: params.radius,
          },
        },
      }),
    },
    7500
  );

  const data = (await res.json()) as {
    places?: GooglePlaceRaw[];
    error?: { code?: number; message?: string; status?: string };
  };

  return { res, data };
}

async function fetchNearbyHospitalsFromNominatim(params: {
  latitude: number;
  longitude: number;
  radius: number;
  originLabel: string;
}): Promise<
  | { ok: true; hospitals: NearbyHospitalItem[] }
  | { ok: false; error: string }
> {
  const clampedRadius = Math.min(Math.max(Math.round(params.radius), 500), 25000);
  const maxKm = clampedRadius / 1000;
  const dLat = clampedRadius / 111320;
  const cosLat = Math.max(0.2, Math.cos((params.latitude * Math.PI) / 180));
  const dLon = clampedRadius / (111320 * cosLat);
  const viewbox = [
    (params.longitude - dLon).toFixed(5),
    (params.latitude + dLat).toFixed(5),
    (params.longitude + dLon).toFixed(5),
    (params.latitude - dLat).toFixed(5),
  ].join(',');

  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('q', '[hospital]');
    url.searchParams.set('viewbox', viewbox);
    url.searchParams.set('bounded', '1');
    url.searchParams.set('extratags', '1');
    url.searchParams.set('limit', '35');

    const res = await fetchWithTimeout(
      url.toString(),
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': OSM_USER_AGENT,
        },
      },
      7500
    );

    if (!res.ok) {
      return {
        ok: false,
        error: `OpenStreetMap Nominatim returned HTTP ${res.status}.`,
      };
    }

    const items = (await res.json()) as NominatimItem[];
    const seen = new Set<string>();
    const hospitals: NearbyHospitalItem[] = [];

    for (const item of items) {
      const hLat = item.lat ? Number.parseFloat(item.lat) : Number.NaN;
      const hLng = item.lon ? Number.parseFloat(item.lon) : Number.NaN;
      if (!Number.isFinite(hLat) || !Number.isFinite(hLng)) continue;

      const rawName = (item.name || '').trim();
      if (!rawName || rawName.toLowerCase() === 'hospital') continue;

      const distanceKm = haversineKm(params.latitude, params.longitude, hLat, hLng);
      if (distanceKm > maxKm * 1.1) continue;

      const dedupeKey = `${rawName.toLowerCase()}@${hLat.toFixed(3)},${hLng.toFixed(3)}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const tags = item.extratags || {};
      const cleanedDisplay = (item.display_name || '')
        .replace(new RegExp(`^${rawName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')},\\s*`, 'i'), '')
        .trim();

      hospitals.push({
        id: `osm-${item.osm_type || 'place'}-${item.osm_id || item.place_id || dedupeKey}`,
        name: rawName,
        address: cleanedDisplay || `Near ${params.originLabel}`,
        latitude: hLat,
        longitude: hLng,
        distanceKm,
        phoneNumber: tags.phone || tags['contact:phone'] || tags['contact:mobile'] || null,
        rating: null,
        userRatingCount: null,
        openNow: null,
        googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${rawName} ${hLat},${hLng}`
        )}`,
        directionsUri: buildDirectionsUri(params.latitude, params.longitude, hLat, hLng),
        primaryType: item.type || 'hospital',
        source: 'OpenStreetMap (No-Billing Fallback)',
      });
    }

    hospitals.sort((a, b) => a.distanceKm - b.distanceKm);
    return { ok: true, hospitals: hospitals.slice(0, 20) };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'Unable to reach OpenStreetMap Nominatim.',
    };
  }
}

export async function fetchNearbyHospitalsFromOverpass(params: {
  latitude: number;
  longitude: number;
  radius: number;
  originLabel: string;
}): Promise<
  | { ok: true; hospitals: NearbyHospitalItem[] }
  | { ok: false; error: string }
> {
  const clampedRadius = Math.min(Math.max(Math.round(params.radius), 500), 25000);
  const query = [
    '[out:json][timeout:12];',
    '(',
    `  nwr["amenity"="hospital"](around:${clampedRadius},${params.latitude},${params.longitude});`,
    ');',
    'out center 30;',
  ].join('\n');

  try {
    const res = await fetchWithTimeout(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          Accept: 'application/json',
          'User-Agent': OSM_USER_AGENT,
        },
        body: `data=${encodeURIComponent(query)}`,
      },
      12500
    );

    if (!res.ok) {
      return {
        ok: false,
        error: `OpenStreetMap Overpass returned HTTP ${res.status}.`,
      };
    }

    const rawText = await res.text();
    if (rawText.trimStart().startsWith('<')) {
      return {
        ok: false,
        error: 'OpenStreetMap Overpass returned an unexpected non-JSON response.',
      };
    }

    const payload = JSON.parse(rawText) as { elements?: OverpassElement[] };
    const seen = new Set<string>();
    const hospitals: NearbyHospitalItem[] = [];

    for (const el of payload.elements || []) {
      const hLat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
      const hLng = typeof el.lon === 'number' ? el.lon : el.center?.lon;
      if (typeof hLat !== 'number' || typeof hLng !== 'number') continue;

      const tags = el.tags || {};
      const name = (tags.name || tags['name:en'] || '').trim();
      if (!name) continue;

      const dedupeKey = `${name.toLowerCase()}@${hLat.toFixed(3)},${hLng.toFixed(3)}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const distanceKm = haversineKm(params.latitude, params.longitude, hLat, hLng);
      hospitals.push({
        id: `osm-${el.type || 'node'}-${el.id ?? dedupeKey}`,
        name,
        address: formatOsmAddress(tags, params.originLabel),
        latitude: hLat,
        longitude: hLng,
        distanceKm,
        phoneNumber: tags.phone || tags['contact:phone'] || tags['contact:mobile'] || null,
        rating: null,
        userRatingCount: null,
        openNow: null,
        googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${name} ${hLat},${hLng}`
        )}`,
        directionsUri: buildDirectionsUri(params.latitude, params.longitude, hLat, hLng),
        primaryType: tags.healthcare || tags.amenity || 'hospital',
        source: 'OpenStreetMap Overpass (Fallback)',
      });
    }

    hospitals.sort((a, b) => a.distanceKm - b.distanceKm);
    return { ok: true, hospitals: hospitals.slice(0, 20) };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'Unable to reach OpenStreetMap Overpass.',
    };
  }
}

export async function fetchNearbyHospitalsFromGoogle(params: {
  latitude: number;
  longitude: number;
  radius: number;
  originLabel?: string;
}): Promise<{ status: number; body: NearbyHospitalsResponse }> {
  const env = getEnv();
  const label =
    params.originLabel || (await reverseGeocodeLabel(params.latitude, params.longitude));

  let googleFailureReason: string | null = null;
  let googleErrorCode = 'GOOGLE_MAPS_NOT_CONFIGURED';
  let googleMappedStatus = 503;

  if (env.googleMapsApiKey) {
    try {
      let attempt = await callGoogleSearchNearby(
        env.googleMapsApiKey,
        params,
        PLACE_FIELD_MASK,
        ['hospital', 'general_hospital', 'medical_clinic']
      );

      // Maps Demo Key can restrict extended fields or subtypes; retry with minimal Essentials fields
      if (!attempt.res.ok && (attempt.res.status === 400 || attempt.res.status === 403)) {
        attempt = await callGoogleSearchNearby(
          env.googleMapsApiKey,
          params,
          DEMO_LITE_FIELD_MASK,
          ['hospital']
        );
      }

      if (attempt.res.ok) {
        const hospitals = mapGooglePlaces(
          attempt.data.places || [],
          params.latitude,
          params.longitude
        );
        return {
          status: 200,
          body: {
            success: true,
            configured: true,
            fallbackActive: false,
            origin: {
              latitude: params.latitude,
              longitude: params.longitude,
              label,
            },
            radiusMeters: params.radius,
            hospitals,
            disclaimer: HOSPITAL_FACILITY_DISCLAIMER,
            provider: 'Google Places API (New)',
          },
        };
      }

      googleMappedStatus =
        attempt.res.status === 429
          ? 429
          : attempt.res.status === 401 || attempt.res.status === 403
            ? 403
            : attempt.res.status === 400
              ? 400
              : 502;
      googleErrorCode = attempt.data.error?.status || 'GOOGLE_PLACES_ERROR';
      const rawErr =
        attempt.data.error?.message ||
        `Google Places API (New) returned HTTP ${attempt.res.status}.`;
      googleFailureReason =
        attempt.res.status === 429
          ? 'Google Maps Demo Key daily limit or rate limit reached (HTTP 429) — showing real nearby hospitals via OpenStreetMap fallback.'
          : attempt.res.status === 403 || attempt.res.status === 401
            ? `Google Places API limitation (${rawErr}) — showing real nearby hospitals via OpenStreetMap fallback without billing.`
            : `Google Places temporarily unavailable (${rawErr}) — showing real nearby hospitals via OpenStreetMap fallback.`;
    } catch (err) {
      googleMappedStatus = 502;
      googleErrorCode = 'GOOGLE_NETWORK_ERROR';
      const msg = err instanceof Error ? err.message : 'Unable to reach Google Places API.';
      googleFailureReason = `Google Places network error (${msg}) — showing real nearby hospitals via OpenStreetMap fallback.`;
    }
  } else {
    googleFailureReason =
      'Google Places API key is not configured yet — showing real nearby medical facilities via OpenStreetMap (no billing required). Add GOOGLE_MAPS_API_KEY in backend/.env.local to use Google Places (New) or a Maps Demo Key.';
  }

  // Graceful no-billing fallback #1: fast Nominatim bounded [hospital] search (~1s)
  const nominatim = await fetchNearbyHospitalsFromNominatim({
    latitude: params.latitude,
    longitude: params.longitude,
    radius: params.radius,
    originLabel: label,
  });

  if (nominatim.ok && nominatim.hospitals.length > 0) {
    return {
      status: 200,
      body: {
        success: true,
        configured: Boolean(env.googleMapsApiKey),
        fallbackActive: true,
        fallbackReason: googleFailureReason || undefined,
        origin: {
          latitude: params.latitude,
          longitude: params.longitude,
          label,
        },
        radiusMeters: params.radius,
        hospitals: nominatim.hospitals,
        disclaimer: HOSPITAL_FACILITY_DISCLAIMER,
        provider: 'OpenStreetMap (No-Billing Fallback)',
      },
    };
  }

  // Graceful no-billing fallback #2: Overpass API backup if Nominatim had 0 results or failed
  const overpass = await fetchNearbyHospitalsFromOverpass({
    latitude: params.latitude,
    longitude: params.longitude,
    radius: params.radius,
    originLabel: label,
  });

  if (overpass.ok) {
    return {
      status: 200,
      body: {
        success: true,
        configured: Boolean(env.googleMapsApiKey),
        fallbackActive: true,
        fallbackReason: googleFailureReason || undefined,
        origin: {
          latitude: params.latitude,
          longitude: params.longitude,
          label,
        },
        radiusMeters: params.radius,
        hospitals: overpass.hospitals,
        disclaimer: HOSPITAL_FACILITY_DISCLAIMER,
        provider: 'OpenStreetMap Overpass (Fallback)',
      },
    };
  }

  const fallbackErr = nominatim.ok ? overpass.error : `${nominatim.error}; ${overpass.error}`;

  // All providers failed — fail closed with empty array (never invent fake hospitals)
  return {
    status: googleMappedStatus,
    body: {
      success: false,
      configured: Boolean(env.googleMapsApiKey),
      fallbackActive: false,
      origin: {
        latitude: params.latitude,
        longitude: params.longitude,
        label,
      },
      radiusMeters: params.radius,
      hospitals: [],
      disclaimer: HOSPITAL_FACILITY_DISCLAIMER,
      provider: 'Google Places API (New)',
      errorCode: googleErrorCode,
      error: `${googleFailureReason} Fallback providers failed: ${fallbackErr}`,
    },
  };
}
