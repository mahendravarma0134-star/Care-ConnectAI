import fs from 'node:fs';
import path from 'node:path';

const fileMtimes = new Map<string, number>();

const PLACEHOLDER_VALUES = new Set([
  'your-api-key',
  'your_api_key',
  'your-gemini-api-key',
  'your-google-api-key',
  'your-google-maps-key',
  'your-maps-demo-key',
  'your-supabase-url',
  'your-supabase-anon-key',
  'your-supabase-service-role-key',
  'your-gmail-app-password',
  'your-app-password',
  'https://your-project.supabase.co',
  'replace-me',
]);

function isValidEnvValue(val: string): boolean {
  const lower = val.trim().toLowerCase();
  if (!lower) return false;
  if (PLACEHOLDER_VALUES.has(lower)) return false;
  if (lower.startsWith('your-') || lower.startsWith('your_')) return false;
  return true;
}

function cleanEnvValue(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  return isValidEnvValue(trimmed) ? trimmed : '';
}

function reloadEnvFilesIfChanged(): void {
  const dirs = [
    path.resolve(process.cwd(), '..'),
    process.cwd(),
    path.join(process.cwd(), 'backend'),
  ];

  for (const baseDir of dirs) {
    for (const filename of ['.env', '.env.local']) {
      const filePath = path.join(baseDir, filename);
      if (!fs.existsSync(filePath)) continue;

      let mtime = 0;
      try {
        mtime = fs.statSync(filePath).mtimeMs;
      } catch {
        continue;
      }

      if (fileMtimes.get(filePath) === mtime) {
        continue;
      }
      fileMtimes.set(filePath, mtime);

      const raw = fs.readFileSync(filePath, 'utf8');
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        let val = trimmed.slice(eq + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1).trim();
        }
        if (isValidEnvValue(val)) {
          process.env[key] = val;
        }
      }
    }
  }
}

export function getEnv() {
  reloadEnvFilesIfChanged();

  const smtpUser = cleanEnvValue(
    process.env.SMTP_USER || process.env.GMAIL_USER || process.env.GMAIL_EMAIL || process.env.EMAIL_USER
  );
  // Strip accidental spaces from 16-character Google App Passwords
  const smtpPass = cleanEnvValue(
    process.env.SMTP_PASS ||
      process.env.GMAIL_APP_PASSWORD ||
      process.env.GMAIL_PASS ||
      process.env.EMAIL_PASS
  ).replace(/\s+/g, '');

  const rawPort = Number.parseInt(
    cleanEnvValue(process.env.SMTP_PORT || process.env.GMAIL_SMTP_PORT) || '465',
    10
  );
  const smtpPort = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;
  const rawSecure = cleanEnvValue(process.env.SMTP_SECURE).toLowerCase();
  const smtpSecure =
    rawSecure === 'true' ? true : rawSecure === 'false' ? false : smtpPort === 465;
  const smtpHost =
    cleanEnvValue(process.env.SMTP_HOST) || (smtpUser && smtpPass ? 'smtp.gmail.com' : '');
  const emailFrom = cleanEnvValue(process.env.EMAIL_FROM || process.env.SMTP_FROM);

  return {
    supabaseUrl: cleanEnvValue(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL),
    supabaseAnonKey: cleanEnvValue(
      process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
    ),
    supabaseServiceRoleKey: cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY),
    geminiApiKey: cleanEnvValue(process.env.GEMINI_API_KEY),
    geminiModel: cleanEnvValue(process.env.GEMINI_MODEL) || 'gemini-2.5-flash',
    googleMapsApiKey: cleanEnvValue(process.env.GOOGLE_MAPS_API_KEY),
    resendApiKey: cleanEnvValue(process.env.RESEND_API_KEY),
    emailFrom,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    smtpFrom:
      cleanEnvValue(process.env.SMTP_FROM) ||
      (smtpUser ? `Care Connect AI <${smtpUser}>` : emailFrom),
    emergencyAdminEmail: cleanEnvValue(process.env.EMERGENCY_ADMIN_EMAIL),
    verifiedHospitalContactsRaw: process.env.VERIFIED_HOSPITAL_CONTACTS || '[]',
    allowedOrigins: (
      process.env.ALLOWED_ORIGINS || 'http://127.0.0.1:5173,http://localhost:5173'
    )
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

export function getServiceStatus() {
  const env = getEnv();
  const gmailSmtp = Boolean(env.smtpHost && env.smtpUser && env.smtpPass);
  const resendEmail = Boolean(env.resendApiKey && env.emailFrom);
  return {
    supabase: Boolean(env.supabaseUrl && env.supabaseAnonKey),
    supabaseAdmin: Boolean(env.supabaseUrl && env.supabaseServiceRoleKey),
    gemini: Boolean(env.geminiApiKey),
    googlePlaces: Boolean(env.googleMapsApiKey),
    hospitalFallback: true,
    gmailSmtp,
    resendEmail,
    emailConfigured: gmailSmtp || resendEmail,
    adminEmailConfigured: Boolean(env.emergencyAdminEmail),
  };
}
