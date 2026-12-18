-- ==============================================================================
-- MedCentral DBMS - Phase 4 Centralized Multi-Hospital Re-Architecture Migration
-- Idempotent migration script for existing Phase 2/3 Supabase databases.
-- Run this script in Supabase Dashboard -> SQL Editor before running seed_centralized_demo.sql.
-- ==============================================================================

create extension if not exists pgcrypto;

-- Ensure shared updated_at trigger helper exists
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Users: safely migrate legacy 'hospital' users and restrict roles to ('patient', 'doctor')
alter table public.users drop constraint if exists users_role_check;

do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.users'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%role%'
  loop
    execute format('alter table public.users drop constraint if exists %I', c.conname);
  end loop;
end $$;

update public.users
set role = null,
    onboarding_completed = false
where role = 'hospital';

alter table public.users
  add constraint users_role_check
  check (role in ('patient', 'doctor'));

create index if not exists idx_users_role on public.users (role);

-- 2. Hospitals: decouple from hospital admin users (nullable admin_user_id, no unique constraint)
alter table public.hospitals alter column admin_user_id drop not null;
alter table public.hospitals drop constraint if exists hospitals_admin_user_id_key;

do $$
declare
  c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    join pg_attribute att
      on att.attrelid = con.conrelid
     and att.attnum = any(con.conkey)
    where con.conrelid = 'public.hospitals'::regclass
      and con.contype = 'u'
      and array_length(con.conkey, 1) = 1
      and att.attname = 'admin_user_id'
  loop
    execute format('alter table public.hospitals drop constraint if exists %I', c.conname);
  end loop;
end $$;

alter table public.hospitals drop constraint if exists hospitals_admin_user_id_fkey;
alter table public.hospitals
  add constraint hospitals_admin_user_id_fkey
  foreign key (admin_user_id) references public.users(id) on delete set null;

-- 3. Doctors: index specialization for fast disease/specialization lookups
create index if not exists idx_doctors_specialization on public.doctors (specialization);

-- 4. Doctor Schedules (NEW): Multi-Hospital Visiting Windows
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

alter table public.doctor_schedules enable row level security;

-- 5. Appointments: add schedule linkage, sequential token number, time, and referral metadata
alter table public.appointments
  add column if not exists schedule_id uuid references public.doctor_schedules(id) on delete set null;
alter table public.appointments
  add column if not exists token_number integer;
alter table public.appointments
  add column if not exists appointment_time time;
alter table public.appointments
  add column if not exists referred_by_doctor_id uuid references public.doctors(id) on delete set null;
alter table public.appointments
  add column if not exists referral_id uuid;

create index if not exists idx_appointments_preferred_date
  on public.appointments (preferred_date);
create index if not exists idx_appointments_schedule_token
  on public.appointments (schedule_id, token_number);
create unique index if not exists uq_appointments_schedule_token_active
  on public.appointments (schedule_id, token_number)
  where schedule_id is not null and token_number is not null and status <> 'cancelled';

-- 6. Referrals (NEW): Cross-Hospital & Cross-Specialty Doctor Referrals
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

alter table public.referrals enable row level security;

-- 7. Patient Reports (NEW): Diagnostic Lab & Imaging Test Reports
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

alter table public.patient_reports enable row level security;
