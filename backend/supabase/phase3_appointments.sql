-- ==============================================================================
-- MedCentral DBMS - Phase 3: Appointments & Cross-Hospital Medical Records
-- Run this script once in Supabase Dashboard -> SQL Editor.
-- ==============================================================================

-- 1. Appointments Table (Patient -> Doctor -> Hospital Request & Acceptance)
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  hospital_id uuid references public.hospitals(id) on delete set null,
  hospital_name_snapshot text not null,
  disease_title text not null,
  symptoms text,
  preferred_date date not null,
  preferred_time text,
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

drop trigger if exists trg_appointments_updated_at on public.appointments;
create trigger trg_appointments_updated_at
before update on public.appointments
for each row execute function public.set_updated_at();

-- 2. Medical Records Table (Clinical Visit History Across Hospitals & Doctors)
create table if not exists public.medical_records (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid unique references public.appointments(id) on delete set null,
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  hospital_id uuid references public.hospitals(id) on delete set null,
  hospital_name text not null,
  diagnosis text not null,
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

alter table public.appointments enable row level security;
alter table public.medical_records enable row level security;
