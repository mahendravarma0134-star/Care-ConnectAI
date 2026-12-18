import { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  fetchNearbyHospitalsFromGoogle,
  geocodeManualQuery,
} from '@/lib/googlePlaces';
import {
  checkRateLimit,
  getClientKey,
  handleCorsOptions,
  jsonError,
  jsonOk,
  parseJsonBody,
} from '@/lib/http';

const CoordinatesSearchSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radius: z.number().min(500).max(50000).default(5000),
});

const ManualSearchSchema = z.object({
  query: z.string().trim().min(2).max(200),
  radius: z.number().min(500).max(50000).default(5000),
});

const NearbyRequestSchema = z.union([CoordinatesSearchSchema, ManualSearchSchema]);

export async function OPTIONS(req: NextRequest) {
  return handleCorsOptions(req);
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(getClientKey(req, 'hospitals-nearby'), 25, 60_000);
  if (!rate.allowed) {
    return jsonError(
      'Too many nearby hospital searches. Please wait a moment before retrying.',
      429,
      { errorCode: 'RATE_LIMITED', retryAfterSec: rate.retryAfterSec },
      req
    );
  }

  const parsed = await parseJsonBody(req, NearbyRequestSchema);
  if (!parsed.ok) return parsed.response;

  let latitude: number;
  let longitude: number;
  let originLabel: string | undefined;

  if ('query' in parsed.data) {
    const geo = await geocodeManualQuery(parsed.data.query);
    if (!geo.ok) {
      return jsonError(
        geo.error,
        geo.status,
        {
          errorCode: geo.errorCode,
          configured: geo.errorCode !== 'GOOGLE_MAPS_NOT_CONFIGURED',
          hospitals: [],
        },
        req
      );
    }
    latitude = geo.latitude;
    longitude = geo.longitude;
    originLabel = geo.formattedAddress;
  } else {
    latitude = parsed.data.latitude;
    longitude = parsed.data.longitude;
  }

  const result = await fetchNearbyHospitalsFromGoogle({
    latitude,
    longitude,
    radius: parsed.data.radius,
    originLabel,
  });

  if (result.status !== 200) {
    return jsonOk(result.body, result.status, req);
  }

  return jsonOk(result.body, 200, req);
}
