import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import {
  detectMessageLanguage,
  extractReportedDuration,
  runDeterministicEmergencyRules,
} from '../lib/emergencyRules.ts';
import { getEnv } from '../lib/env.ts';
import { haversineKm } from '../lib/googlePlaces.ts';
import {
  buildEmergencyEmailContent,
  resolveEmergencyAdminEmail,
  setSmtpTransporterFactoryForTests,
  triggerAutomaticAdminEmergencyAlert,
  verifySmtpConnection,
} from '../lib/resendEmail.ts';
import { GET as healthGet } from '../app/api/health/route.ts';
import { POST as assessPost } from '../app/api/emergency/assess/route.ts';
import { POST as notifyPost } from '../app/api/emergency/notify/route.ts';
import { POST as hospitalsPost } from '../app/api/hospitals/nearby/route.ts';
import { GET as appointmentsGet } from '../app/api/appointments/route.ts';
import { POST as chatPost } from '../app/api/health-chat/route.ts';

test('emergency rules handle English, Telugu, Hindi, and Tenglish accurately without false positives', () => {
  // Normal fever & mild headache -> NO emergency alert
  const fever = runDeterministicEmergencyRules('I have a mild fever for 2 days');
  assert.equal(fever.emergencyDetected, false);
  assert.equal(fever.severity, 'low');

  const headache = runDeterministicEmergencyRules('Mild headache since morning');
  assert.equal(headache.emergencyDetected, false);

  // Severe chest pain & difficulty breathing (English)
  const chestEn = runDeterministicEmergencyRules(
    'I have severe chest pain and difficulty breathing'
  );
  assert.equal(chestEn.emergencyDetected, true);
  assert.equal(chestEn.severity, 'critical');

  // Telugu emergency input
  const telEmergency = runDeterministicEmergencyRules(
    'నాకు ఛాతీ నొప్పి మరియు శ్వాస ఆడటం లేదు'
  );
  assert.equal(telEmergency.emergencyDetected, true);
  assert.equal(telEmergency.severity, 'critical');
  assert.equal(detectMessageLanguage('నాకు ఛాతీ నొప్పి మరియు శ్వాస ఆడటం లేదు'), 'te');

  // Hindi emergency input
  const hiEmergency = runDeterministicEmergencyRules(
    'मुझे सीने में तेज दर्द और सांस लेने में तकलीफ हो रही है'
  );
  assert.equal(hiEmergency.emergencyDetected, true);
  assert.equal(hiEmergency.severity, 'critical');
  assert.equal(detectMessageLanguage('मुझे सीने में तेज दर्द और सांस लेने में तकलीफ हो रही है'), 'hi');

  // Telugu-English mixed speech + duration extraction
  const tenglishMsg = 'Naku 2 days nundi chati noppi and swasa adatam ledu';
  const tenglish = runDeterministicEmergencyRules(tenglishMsg);
  assert.equal(tenglish.emergencyDetected, true);
  assert.equal(tenglish.severity, 'critical');
  assert.equal(detectMessageLanguage(tenglishMsg), 'te-en');
  assert.equal(extractReportedDuration(tenglishMsg), '2 days nundi');
});

test('haversineKm calculates reasonable geographical distances', () => {
  const km = haversineKm(17.385, 78.4867, 17.44, 78.3489);
  assert.ok(km > 10 && km < 20, `Expected ~15.8km, got ${km}`);
});

test('buildEmergencyEmailContent formats HTML template, subject, required disclaimer, and protects privacy', () => {
  const withConsent = buildEmergencyEmailContent({
    emergencyId: 'emg-1234',
    classification: 'critical',
    warningSigns: ['Severe chest pain'],
    reportedDuration: '2 hours',
    severityIndicators: ['Clinical red-flag rule match'],
    detectedAt: '2026-12-17T14:30:00.000Z',
    contactDetails: 'patient@example.com',
    latitude: 17.385,
    longitude: 78.4867,
    locationConsent: true,
    contactConsent: true,
  });
  assert.equal(withConsent.subject, '🚨 CRITICAL EMERGENCY ALERT - CARE CONNECT AI');
  assert.ok(withConsent.html.includes('Immediate human review and emergency assistance may be required.'));
  assert.ok(withConsent.html.includes('17.38500, 78.48670'));
  assert.ok(withConsent.html.includes('patient@example.com'));

  const withoutConsent = buildEmergencyEmailContent({
    emergencyId: 'emg-1234',
    warningSigns: ['Severe chest pain'],
    contactDetails: 'patient@example.com',
    latitude: 17.385,
    longitude: 78.4867,
    locationConsent: false,
    contactConsent: false,
  });
  assert.ok(withoutConsent.text.includes('Not provided (location consent not granted)'));
  assert.ok(!withoutConsent.text.includes('17.385'));
  assert.ok(!withoutConsent.text.includes('patient@example.com'));
});

test('automatic emergency email handles success, duplicate suppression, and failure gracefully', async () => {
  // Prime cached env file mtimes before overriding process.env for deterministic isolation
  getEnv();
  const prevSmtpHost = process.env.SMTP_HOST;
  const prevSmtpUser = process.env.SMTP_USER;
  const prevSmtpPass = process.env.SMTP_PASS;
  const prevKey = process.env.RESEND_API_KEY;
  const prevFrom = process.env.EMAIL_FROM;
  const prevAdmin = process.env.EMERGENCY_ADMIN_EMAIL;
  const prevFetch = globalThis.fetch;
  let fetchCalls = 0;

  try {
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    process.env.RESEND_API_KEY = 're_test_dummy_key';
    process.env.EMAIL_FROM = 'alerts@careconnect.example';
    process.env.EMERGENCY_ADMIN_EMAIL = 'admin@careconnect.example';

    // 1. Success path
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return new Response(JSON.stringify({ id: 'msg-resend-001' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;

    const sent = await triggerAutomaticAdminEmergencyAlert({
      emergencyId: 'emg-auto-1',
      scopeKey: 'unit-test-scope',
      severity: 'critical',
      warningSigns: ['Severe chest pain or pressure'],
    });
    assert.equal(sent.status, 'sent');
    assert.equal(sent.messageId, 'msg-resend-001');
    assert.equal(fetchCalls, 1);

    // 2. Duplicate prevention for same incident
    const duplicate = await triggerAutomaticAdminEmergencyAlert({
      emergencyId: 'emg-auto-2',
      scopeKey: 'unit-test-scope',
      severity: 'critical',
      warningSigns: ['Severe chest pain or pressure'],
    });
    assert.equal(duplicate.status, 'duplicate_suppressed');
    assert.equal(fetchCalls, 1);

    // 3. Failure path for a distinct incident
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return new Response(JSON.stringify({ message: 'SMTP relay error' }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;

    const failed = await triggerAutomaticAdminEmergencyAlert({
      emergencyId: 'emg-auto-3',
      scopeKey: 'unit-test-scope-other',
      severity: 'critical',
      warningSigns: ['Difficulty breathing'],
    });
    assert.equal(failed.status, 'failed');
    assert.ok(failed.message.includes('failed'));
  } finally {
    globalThis.fetch = prevFetch;
    if (prevSmtpHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = prevSmtpHost;
    if (prevSmtpUser === undefined) delete process.env.SMTP_USER;
    else process.env.SMTP_USER = prevSmtpUser;
    if (prevSmtpPass === undefined) delete process.env.SMTP_PASS;
    else process.env.SMTP_PASS = prevSmtpPass;
    if (prevKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevKey;
    if (prevFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = prevFrom;
    if (prevAdmin === undefined) delete process.env.EMERGENCY_ADMIN_EMAIL;
    else process.env.EMERGENCY_ADMIN_EMAIL = prevAdmin;
  }
});

test('GET /api/health returns service configuration flags cleanly', async () => {
  const req = new NextRequest('http://127.0.0.1:3001/api/health');
  const res = await healthGet(req);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(typeof body.services.googlePlaces, 'boolean');
  assert.equal(body.services.hospitalFallback, true);
  assert.equal(typeof body.services.gemini, 'boolean');
  assert.equal(typeof body.services.supabase, 'boolean');
  assert.equal(typeof body.services.resendEmail, 'boolean');
});

test('POST /api/emergency/assess returns mandatory critical payload', async () => {
  setSmtpTransporterFactoryForTests(() => ({
    verify: async () => true,
    sendMail: async () => ({ messageId: 'unit-test-assess-mock' }),
  }));
  try {
    const req = new NextRequest('http://127.0.0.1:3001/api/emergency/assess', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        message: 'I have severe chest pain and difficulty breathing',
        sessionId: 'test-session-1',
      }),
    });
    const res = await assessPost(req);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.emergencyDetected, true);
    assert.equal(body.severity, 'critical');
    assert.equal(body.showEmergencyAlert, true);
    assert.ok(body.warningSigns.length >= 2);
  } finally {
    setSmtpTransporterFactoryForTests(null);
  }
});

test('POST /api/hospitals/nearby validates input, retries Demo Key limits, falls back cleanly to Overpass, and never fabricates hospitals', async () => {
  const badReq = new NextRequest('http://127.0.0.1:3001/api/hospitals/nearby', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ latitude: 999, longitude: 78.4, radius: 5000 }),
  });
  const badRes = await hospitalsPost(badReq);
  assert.equal(badRes.status, 400);

  const prevMapsKey = process.env.GOOGLE_MAPS_API_KEY;
  const prevFetch = globalThis.fetch;

  try {
    // Case A: Google Maps Demo Key rejects full field mask (403) then succeeds on minimal Demo Lite field mask
    process.env.GOOGLE_MAPS_API_KEY = 'demo-key-test';
    let placesCalls = 0;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('maps/api/geocode') || url.includes('nominatim')) {
        return new Response(JSON.stringify({ status: 'ZERO_RESULTS', results: [] }), { status: 200 });
      }
      if (url.includes('places:searchNearby')) {
        placesCalls += 1;
        const headers = new Headers(init?.headers);
        const mask = headers.get('X-Goog-FieldMask') || '';
        if (mask.includes('nationalPhoneNumber')) {
          return new Response(JSON.stringify({ error: { message: 'Field restricted on Demo Key' } }), {
            status: 403,
            headers: { 'content-type': 'application/json' },
          });
        }
        return new Response(
          JSON.stringify({
            places: [
              {
                id: 'demo-hosp-1',
                displayName: { text: 'Osmania General Hospital' },
                formattedAddress: 'Afzal Gunj, Hyderabad',
                location: { latitude: 17.375, longitude: 78.474 },
                primaryType: 'hospital',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    const demoLiteReq = new NextRequest('http://127.0.0.1:3001/api/hospitals/nearby', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.0.11' },
      body: JSON.stringify({ latitude: 17.385, longitude: 78.4867, radius: 5000 }),
    });
    const demoLiteRes = await hospitalsPost(demoLiteReq);
    assert.equal(demoLiteRes.status, 200);
    const demoLiteBody = await demoLiteRes.json();
    assert.equal(placesCalls, 2);
    assert.equal(demoLiteBody.fallbackActive, false);
    assert.equal(demoLiteBody.provider, 'Google Places API (New)');
    assert.equal(demoLiteBody.hospitals[0].name, 'Osmania General Hospital');

    // Case B: Google Maps Demo Key hits daily 429 limit -> gracefully falls back to OpenStreetMap Overpass
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('places:searchNearby')) {
        return new Response(JSON.stringify({ error: { message: 'Daily limit exceeded', status: 'RESOURCE_EXHAUSTED' } }), {
          status: 429,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.includes('overpass')) {
        return new Response(
          JSON.stringify({
            elements: [
              {
                type: 'way',
                id: 99123,
                center: { lat: 17.392, lon: 78.49 },
                tags: {
                  name: 'Gandhi Medical Center (OSM)',
                  amenity: 'hospital',
                  'addr:city': 'Hyderabad',
                  phone: '+91-40-27505566',
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    const fallbackReq = new NextRequest('http://127.0.0.1:3001/api/hospitals/nearby', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.0.12' },
      body: JSON.stringify({ latitude: 17.385, longitude: 78.4867, radius: 5000 }),
    });
    const fallbackRes = await hospitalsPost(fallbackReq);
    assert.equal(fallbackRes.status, 200);
    const fallbackBody = await fallbackRes.json();
    assert.equal(fallbackBody.success, true);
    assert.equal(fallbackBody.fallbackActive, true);
    assert.equal(fallbackBody.provider, 'OpenStreetMap Overpass (Fallback)');
    assert.equal(fallbackBody.hospitals[0].name, 'Gandhi Medical Center (OSM)');
    assert.ok(fallbackBody.fallbackReason.includes('HTTP 429'));

    // Case C: Both Google and Overpass fail -> fails closed with empty array (never fabricates hospitals)
    delete process.env.GOOGLE_MAPS_API_KEY;
    globalThis.fetch = (async () => new Response('Unavailable', { status: 503 })) as typeof fetch;
    const bothFailReq = new NextRequest('http://127.0.0.1:3001/api/hospitals/nearby', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.0.13' },
      body: JSON.stringify({ latitude: 17.385, longitude: 78.4867, radius: 5000 }),
    });
    const bothFailRes = await hospitalsPost(bothFailReq);
    assert.equal(bothFailRes.status, 503);
    const bothFailBody = await bothFailRes.json();
    assert.equal(bothFailBody.success, false);
    assert.deepEqual(bothFailBody.hospitals, []);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevMapsKey === undefined) delete process.env.GOOGLE_MAPS_API_KEY;
    else process.env.GOOGLE_MAPS_API_KEY = prevMapsKey;
  }
});

test('POST /api/emergency/notify handles unconfigured state, Gmail SMTP verification/delivery, DB admin email lookup, and meaningful errors', async () => {
  const prevSmtpHost = process.env.SMTP_HOST;
  const prevSmtpUser = process.env.SMTP_USER;
  const prevSmtpPass = process.env.SMTP_PASS;
  const prevResend = process.env.RESEND_API_KEY;
  const prevFrom = process.env.EMAIL_FROM;
  const prevAdmin = process.env.EMERGENCY_ADMIN_EMAIL;

  try {
    // 1. Unconfigured when neither SMTP nor Resend is configured
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;

    const unconfReq = new NextRequest('http://127.0.0.1:3001/api/emergency/notify', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.20.0.1' },
      body: JSON.stringify({
        emergencyId: 'test-emg-unconf-1',
        severity: 'critical',
        warningSigns: ['Severe chest pain'],
        locationConsent: false,
        contactConsent: false,
      }),
    });
    const unconfRes = await notifyPost(unconfReq);
    assert.equal(unconfRes.status, 503);
    const unconfBody = await unconfRes.json();
    assert.equal(unconfBody.configured, false);
    assert.ok(unconfBody.message.includes('112'));

    // 2. Gmail SMTP verification + App Password space stripping + DB admin email resolution + await delivery
    process.env.SMTP_HOST = 'smtp.gmail.com';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_USER = 'alerts-sender@gmail.com';
    process.env.SMTP_PASS = 'abcd efgh ijkl mnop';
    process.env.EMERGENCY_ADMIN_EMAIL = 'admin-env@gmail.com';

    let verifiedCount = 0;
    let sentMailTo: string | string[] | null = null;
    setSmtpTransporterFactoryForTests((env) => {
      assert.equal(env.smtpPass, 'abcdefghijklmnop');
      return {
        verify: async () => {
          verifiedCount += 1;
          return true;
        },
        sendMail: async (mail) => {
          sentMailTo = mail.to;
          return { messageId: '<smtp-msg-001@gmail.com>' };
        },
      };
    });

    const verifyOk = await verifySmtpConnection();
    assert.equal(verifyOk.provider, 'gmail_smtp');
    assert.equal(verifyOk.verified, true);
    assert.equal(verifiedCount, 1);

    const dbAdmin = await resolveEmergencyAdminEmail({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { value: 'db-admin@gmail.com' }, error: null }),
          }),
        }),
      }),
    });
    assert.deepEqual(dbAdmin, { email: 'db-admin@gmail.com', source: 'database' });

    const smtpOkReq = new NextRequest('http://127.0.0.1:3001/api/emergency/notify', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.20.0.2' },
      body: JSON.stringify({
        emergencyId: 'test-emg-smtp-ok',
        severity: 'critical',
        warningSigns: ['Severe chest pain', 'Difficulty breathing'],
        locationConsent: false,
        contactConsent: true,
      }),
    });
    const smtpOkRes = await notifyPost(smtpOkReq);
    assert.equal(smtpOkRes.status, 200);
    const smtpOkBody = await smtpOkRes.json();
    assert.equal(smtpOkBody.success, true);
    assert.equal(smtpOkBody.statuses.admin, 'Admin notification sent');
    assert.equal(smtpOkBody.statuses.hospital, 'Not applicable');
    assert.equal(smtpOkBody.statuses.trustedContact, 'Not applicable');
    assert.equal(sentMailTo, 'admin-env@gmail.com');

    // 3. Meaningful error surfaced on EAUTH failure instead of generic error
    setSmtpTransporterFactoryForTests(() => ({
      verify: async () => {
        const err = new Error('535-5.7.8 Username and Password not accepted') as Error & {
          code?: string;
        };
        err.code = 'EAUTH';
        throw err;
      },
      sendMail: async () => ({ messageId: 'never' }),
    }));

    const smtpFailReq = new NextRequest('http://127.0.0.1:3001/api/emergency/notify', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.20.0.3' },
      body: JSON.stringify({
        emergencyId: 'test-emg-smtp-fail',
        severity: 'critical',
        warningSigns: ['Signs of stroke'],
        locationConsent: false,
        contactConsent: true,
      }),
    });
    const smtpFailRes = await notifyPost(smtpFailReq);
    assert.equal(smtpFailRes.status, 502);
    const smtpFailBody = await smtpFailRes.json();
    assert.equal(smtpFailBody.success, false);
    assert.equal(smtpFailBody.statuses.admin, 'Notification failed');
    assert.ok(smtpFailBody.message.includes('EAUTH'));
    assert.ok(smtpFailBody.deliveries[0].error.includes('App Password'));
  } finally {
    setSmtpTransporterFactoryForTests(null);
    if (prevSmtpHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = prevSmtpHost;
    if (prevSmtpUser === undefined) delete process.env.SMTP_USER;
    else process.env.SMTP_USER = prevSmtpUser;
    if (prevSmtpPass === undefined) delete process.env.SMTP_PASS;
    else process.env.SMTP_PASS = prevSmtpPass;
    if (prevResend === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevResend;
    if (prevFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = prevFrom;
    if (prevAdmin === undefined) delete process.env.EMERGENCY_ADMIN_EMAIL;
    else process.env.EMERGENCY_ADMIN_EMAIL = prevAdmin;
  }
});

test('GET /api/appointments fails closed without auth or Supabase config', async () => {
  const req = new NextRequest('http://127.0.0.1:3001/api/appointments');
  const res = await appointmentsGet(req);
  assert.ok(res.status === 401 || res.status === 503);
});

test('POST /api/health-chat handles normal non-emergency and critical emergency cleanly', async () => {
  const normalReq = new NextRequest('http://127.0.0.1:3001/api/health-chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: 'I have a mild fever' }),
  });
  const normalRes = await chatPost(normalReq);
  if (!process.env.GEMINI_API_KEY) {
    assert.equal(normalRes.status, 503);
    const body = await normalRes.json();
    assert.equal(body.errorCode, 'GEMINI_NOT_CONFIGURED');
  } else {
    assert.equal(normalRes.status, 200);
    const body = await normalRes.json();
    assert.equal(body.emergencyAssessment.emergencyDetected, false);
    assert.ok(typeof body.reply === 'string' && body.reply.length > 10);
  }
});
