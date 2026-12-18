-- Care Connect AI — Complete Supabase PostgreSQL Schema + RLS Policies
-- Inspect existing Supabase tables before running; safe to apply via Supabase CLI or SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Profiles (Emergency Profile + Patient Preferences)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  date_of_birth date,
  age integer check (age is null or (age >= 0 and age <= 130)),
  gender text,
  phone text,
  blood_group text,
  known_allergies text[] not null default '{}',
  existing_conditions text[] not null default '{}',
  current_medications text[] not null default '{}',
  preferred_hospital text,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'te')),
  emergency_share_consent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Doctors directory (publicly readable catalog; admin-managed)
create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  specialty text not null,
  qualification text,
  hospital_name text,
  city text,
  languages text[] not null default '{"English"}',
  consultation_fee_inr integer,
  available_days text[] not null default '{"Mon","Tue","Wed","Thu","Fri"}',
  available_slots text[] not null default '{"09:30","11:00","14:30","16:00"}',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Appointments
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  doctor_id uuid references public.doctors (id) on delete set null,
  doctor_name text not null,
  specialty text,
  appointment_date date not null,
  appointment_time text not null,
  reason text,
  status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'rescheduled', 'cancelled', 'completed')),
  email_reminder_enabled boolean not null default false,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_appointments_user_date on public.appointments (user_id, appointment_date);
create index if not exists idx_appointments_doctor_id on public.appointments (doctor_id);
create unique index if not exists idx_appointments_no_duplicate_slot
  on public.appointments (user_id, doctor_name, appointment_date, appointment_time)
  where status in ('pending', 'confirmed', 'rescheduled');

-- 4. AI Chat Sessions & Messages
create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Health Consultation',
  language text not null default 'en' check (language in ('en', 'te')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_chat_sessions_user on public.chat_sessions (user_id, updated_at desc);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  emergency_detected boolean not null default false,
  severity text check (severity in ('low', 'moderate', 'urgent', 'critical')),
  warning_signs text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_session on public.chat_messages (session_id, created_at asc);
create index if not exists idx_chat_messages_user on public.chat_messages (user_id);

-- 5. Patient Consents (explicit opt-in & audit timestamp)
create table if not exists public.patient_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  consent_type text not null check (consent_type in ('location_sharing', 'trusted_contact_alerts', 'hospital_emergency_alerts', 'appointment_email_reminders')),
  granted boolean not null default false,
  granted_at timestamptz,
  revoked_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_id, consent_type)
);

-- 6. Trusted Emergency Contacts
create table if not exists public.emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  contact_name text not null,
  relationship text,
  phone text,
  email text not null,
  is_verified boolean not null default false,
  notify_on_critical boolean not null default true,
  notify_on_urgent boolean not null default false,
  allow_location_sharing boolean not null default false,
  consent_granted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_emergency_contacts_user on public.emergency_contacts (user_id);

-- 7. Emergency Events
create table if not exists public.emergency_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  severity text not null check (severity in ('low', 'moderate', 'urgent', 'critical')),
  warning_signs text[] not null default '{}',
  patient_message_summary text not null,
  latitude double precision,
  longitude double precision,
  location_shared boolean not null default false,
  consent_status text not null default 'not_requested',
  status text not null default 'detected' check (status in ('detected', 'alert_sent', 'acknowledged', 'resolved')),
  created_at timestamptz not null default now()
);

create index if not exists idx_emergency_events_user on public.emergency_events (user_id, created_at desc);

-- 8. Emergency Notifications Audit Log
create table if not exists public.emergency_notifications (
  id uuid primary key default gen_random_uuid(),
  emergency_id uuid not null references public.emergency_events (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  recipient_type text not null check (recipient_type in ('admin', 'verified_hospital', 'trusted_contact')),
  recipient_reference text not null,
  delivery_status text not null check (delivery_status in ('sent', 'failed', 'skipped', 'unconfigured')),
  provider_message_id text,
  error_message text,
  attempted_at timestamptz not null default now()
);

create index if not exists idx_emergency_notifications_event on public.emergency_notifications (emergency_id, attempted_at desc);
create index if not exists idx_emergency_notifications_user on public.emergency_notifications (user_id);

-- 9. Medical Documents (PDF / image uploads + optional educational explanation)
create table if not exists public.medical_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  report_date date not null,
  file_name text not null,
  mime_type text not null,
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 10485760),
  storage_path text not null,
  ai_educational_explanation text,
  created_at timestamptz not null default now()
);

create index if not exists idx_medical_documents_user on public.medical_documents (user_id, report_date desc);

-- 10. Medication Reminders (patient-entered schedules only)
create table if not exists public.medication_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  medicine_name text not null,
  dosage text not null,
  schedule_label text not null,
  reminder_time text not null,
  notes text,
  last_status text check (last_status in ('taken', 'skipped')),
  last_action_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_medication_reminders_user on public.medication_reminders (user_id, reminder_time);

-- 11. Symptom History (explicitly patient-reported, non-diagnostic)
create table if not exists public.symptom_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  symptoms_summary text not null,
  duration text,
  reported_severity text not null default 'moderate' check (reported_severity in ('low', 'moderate', 'urgent', 'critical')),
  warning_signs text[] not null default '{}',
  ai_explanation text,
  emergency_detected boolean not null default false,
  record_disclaimer text not null default 'Patient-reported record only — not a confirmed medical diagnosis.',
  created_at timestamptz not null default now()
);

create index if not exists idx_symptom_history_user on public.symptom_history (user_id, created_at desc);

-- Updated-at trigger helper
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_appointments_updated_at on public.appointments;
create trigger trg_appointments_updated_at before update on public.appointments
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_chat_sessions_updated_at on public.chat_sessions;
create trigger trg_chat_sessions_updated_at before update on public.chat_sessions
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_emergency_contacts_updated_at on public.emergency_contacts;
create trigger trg_emergency_contacts_updated_at before update on public.emergency_contacts
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_medication_reminders_updated_at on public.medication_reminders;
create trigger trg_medication_reminders_updated_at before update on public.medication_reminders
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- Row Level Security (RLS)
-- ==============================================================================
alter table public.profiles enable row level security;
alter table public.doctors enable row level security;
alter table public.appointments enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.patient_consents enable row level security;
alter table public.emergency_contacts enable row level security;
alter table public.emergency_events enable row level security;
alter table public.emergency_notifications enable row level security;
alter table public.medical_documents enable row level security;
alter table public.medication_reminders enable row level security;
alter table public.symptom_history enable row level security;

-- Ensure Data API roles can access exposed tables (RLS still enforces row isolation)
grant usage on schema public to anon, authenticated;
grant select on public.doctors to anon, authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.appointments,
  public.chat_sessions,
  public.chat_messages,
  public.patient_consents,
  public.emergency_contacts,
  public.medical_documents,
  public.medication_reminders,
  public.symptom_history
to authenticated;
grant select, insert on public.emergency_events, public.emergency_notifications to authenticated;

-- Public read access to active doctors catalog only
drop policy if exists "doctors_public_read" on public.doctors;
create policy "doctors_public_read" on public.doctors
  for select to anon, authenticated using (is_active = true);

-- Strict per-user isolation on all patient tables
drop policy if exists "profiles_owner_all" on public.profiles;
create policy "profiles_owner_all" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "appointments_owner_all" on public.appointments;
create policy "appointments_owner_all" on public.appointments
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "chat_sessions_owner_all" on public.chat_sessions;
create policy "chat_sessions_owner_all" on public.chat_sessions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "chat_messages_owner_all" on public.chat_messages;
create policy "chat_messages_owner_all" on public.chat_messages
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "patient_consents_owner_all" on public.patient_consents;
create policy "patient_consents_owner_all" on public.patient_consents
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "emergency_contacts_owner_all" on public.emergency_contacts;
create policy "emergency_contacts_owner_all" on public.emergency_contacts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "emergency_events_owner_select" on public.emergency_events;
create policy "emergency_events_owner_select" on public.emergency_events
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "emergency_events_owner_insert" on public.emergency_events;
create policy "emergency_events_owner_insert" on public.emergency_events
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "emergency_notifications_owner_select" on public.emergency_notifications;
create policy "emergency_notifications_owner_select" on public.emergency_notifications
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "emergency_notifications_owner_insert" on public.emergency_notifications;
create policy "emergency_notifications_owner_insert" on public.emergency_notifications
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "medical_documents_owner_all" on public.medical_documents;
create policy "medical_documents_owner_all" on public.medical_documents
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "medication_reminders_owner_all" on public.medication_reminders;
create policy "medication_reminders_owner_all" on public.medication_reminders
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "symptom_history_owner_all" on public.symptom_history;
create policy "symptom_history_owner_all" on public.symptom_history
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Private storage bucket for patient medical reports
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'medical-reports',
  'medical-reports',
  false,
  10485760,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "medical_reports_storage_owner" on storage.objects;
create policy "medical_reports_storage_owner" on storage.objects
  for all to authenticated
  using (bucket_id = 'medical-reports' and (select auth.uid())::text = (storage.foldername(name))[1])
  with check (bucket_id = 'medical-reports' and (select auth.uid())::text = (storage.foldername(name))[1]);
