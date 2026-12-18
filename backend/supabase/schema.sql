-- ==============================================================================
-- MedCentral DBMS - Centralized Multi-Hospital Schema (Supabase / PostgreSQL)
-- Run this script once on a fresh database in Supabase Dashboard -> SQL Editor.
-- For existing Phase 2/3 databases, run backend/supabase/phase4_centralized_rearch.sql.
-- ==============================================================================

create extension if not exists pgcrypto;

-- Shared updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Core Users Table (Google OAuth Identity + Role Mapping: Patient or Doctor)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  google_id text unique not null,
  email text unique not null,
  full_name text not null,
  avatar_url text,
  email_verified boolean not null default false,
  role text constraint users_role_check check (role in ('patient', 'doctor')),
  onboarding_completed boolean not null default false,
  account_status text not null default 'active'
    check (account_status in ('active', 'pending_verification', 'suspended')),
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_role on public.users (role);

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
before update on public.users
for each row execute function public.set_updated_at();

-- 2. Hospitals Table (Centralized Network Hospitals managed via Central Admin)
create table if not exists public.hospitals (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references public.users(id) on delete set null,
  hospital_name text not null,
  registration_number text unique not null,
  address text,
  contact_phone text,
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_hospitals_updated_at on public.hospitals;
create trigger trg_hospitals_updated_at
before update on public.hospitals
for each row execute function public.set_updated_at();

-- 3. Doctors Table (Physician Credentialing & Primary Affiliation)
create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references public.users(id) on delete cascade,
  hospital_id uuid references public.hospitals(id) on delete set null,
  affiliated_hospital_name text,
  medical_license_number text unique not null,
  specialization text not null,
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_doctors_hospital_id on public.doctors (hospital_id);
create index if not exists idx_doctors_specialization on public.doctors (specialization);

drop trigger if exists trg_doctors_updated_at on public.doctors;
create trigger trg_doctors_updated_at
before update on public.doctors
for each row execute function public.set_updated_at();

-- 4. Patients Table (Unified Patient Profile)
create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references public.users(id) on delete cascade,
  date_of_birth date,
  blood_group text,
  phone text,
  emergency_contact text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_patients_updated_at on public.patients;
create trigger trg_patients_updated_at
before update on public.patients
for each row execute function public.set_updated_at();

-- 5. Authentication Audit Log
create table if not exists public.auth_audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  event_type text not null,
  ip_address text,
  user_agent text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_auth_audit_logs_user_id on public.auth_audit_logs (user_id);

-- 6. Doctor Schedules Table (Multi-Hospital Visiting Windows)
create table if not exists public.doctor_schedules (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  hospital_id uuid not null references public.hospitals(id) on delete cascade,
  schedule_date date not null,
  start_time time not null,
  end_time time not null,
  slot_label text,
  max_tokens integer not null default 30,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index if not exists idx_doctor_schedules_doctor_date
  on public.doctor_schedules (doctor_id, schedule_date);
create index if not exists idx_doctor_schedules_hospital_date
  on public.doctor_schedules (hospital_id, schedule_date);

drop trigger if exists trg_doctor_schedules_updated_at on public.doctor_schedules;
create trigger trg_doctor_schedules_updated_at
before update on public.doctor_schedules
for each row execute function public.set_updated_at();

-- 7. Appointments Table (Schedule-Linked & Token-Numbered Queue)
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  hospital_id uuid references public.hospitals(id) on delete set null,
  schedule_id uuid references public.doctor_schedules(id) on delete set null,
  hospital_name_snapshot text not null,
  disease_title text not null,
  symptoms text,
  preferred_date date not null,
  preferred_time text,
  appointment_time time,
  token_number integer,
  referred_by_doctor_id uuid references public.doctors(id) on delete set null,
  referral_id uuid,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'completed', 'cancelled')),
  doctor_notes text,
  responded_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_appointments_patient_id on public.appointments (patient_id);
create index if not exists idx_appointments_doctor_id on public.appointments (doctor_id);
create index if not exists idx_appointments_hospital_id on public.appointments (hospital_id);
create index if not exists idx_appointments_status on public.appointments (status);
create index if not exists idx_appointments_preferred_date on public.appointments (preferred_date);
create index if not exists idx_appointments_schedule_token
  on public.appointments (schedule_id, token_number);
create unique index if not exists uq_appointments_schedule_token_active
  on public.appointments (schedule_id, token_number)
  where schedule_id is not null and token_number is not null and status <> 'cancelled';

drop trigger if exists trg_appointments_updated_at on public.appointments;
create trigger trg_appointments_updated_at
before update on public.appointments
for each row execute function public.set_updated_at();

-- 8. Medical Records Table (Clinical Visit History Across Hospitals & Doctors)
create table if not exists public.medical_records (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid unique references public.appointments(id) on delete set null,
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  hospital_id uuid references public.hospitals(id) on delete set null,
  hospital_name text not null,
  diagnosis text not null,
  -- Stores prescribed tablets, dosages, and medications
  prescription text,
  treatment_notes text,
  visited_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_medical_records_patient_id on public.medical_records (patient_id);
create index if not exists idx_medical_records_doctor_id on public.medical_records (doctor_id);
create index if not exists idx_medical_records_hospital_id on public.medical_records (hospital_id);

drop trigger if exists trg_medical_records_updated_at on public.medical_records;
create trigger trg_medical_records_updated_at
before update on public.medical_records
for each row execute function public.set_updated_at();

-- 9. Referrals Table (Cross-Hospital & Cross-Specialty Doctor Referrals)
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  from_doctor_id uuid not null references public.doctors(id) on delete cascade,
  to_doctor_id uuid not null references public.doctors(id) on delete cascade,
  source_appointment_id uuid references public.appointments(id) on delete set null,
  referred_appointment_id uuid references public.appointments(id) on delete set null,
  from_hospital_id uuid references public.hospitals(id) on delete set null,
  to_hospital_id uuid references public.hospitals(id) on delete set null,
  from_hospital_name text not null,
  to_hospital_name text not null,
  target_specialization text not null,
  reason text not null,
  notes text,
  referred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_referrals_patient_id on public.referrals (patient_id);
create index if not exists idx_referrals_from_doctor_id on public.referrals (from_doctor_id);
create index if not exists idx_referrals_to_doctor_id on public.referrals (to_doctor_id);

-- 10. Patient Reports Table (Diagnostic Lab & Imaging Test Reports)
create table if not exists public.patient_reports (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid references public.doctors(id) on delete set null,
  hospital_id uuid references public.hospitals(id) on delete set null,
  appointment_id uuid references public.appointments(id) on delete set null,
  hospital_name text not null,
  report_title text not null,
  report_category text not null default 'Lab Test',
  test_results text not null,
  findings_summary text,
  report_url text,
  tested_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_patient_reports_patient_id on public.patient_reports (patient_id);
create index if not exists idx_patient_reports_doctor_id on public.patient_reports (doctor_id);
create index if not exists idx_patient_reports_hospital_id on public.patient_reports (hospital_id);

drop trigger if exists trg_patient_reports_updated_at on public.patient_reports;
create trigger trg_patient_reports_updated_at
before update on public.patient_reports
for each row execute function public.set_updated_at();

-- Lock down direct public client access via RLS; Express backend connects using Service Role key.
alter table public.users enable row level security;
alter table public.hospitals enable row level security;
alter table public.doctors enable row level security;
alter table public.patients enable row level security;
alter table public.auth_audit_logs enable row level security;
alter table public.doctor_schedules enable row level security;
alter table public.appointments enable row level security;
alter table public.medical_records enable row level security;
alter table public.referrals enable row level security;
alter table public.patient_reports enable row level security;
