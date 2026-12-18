-- ==============================================================================
-- MedCentral DBMS - Centralized Multi-Hospital Demo Seed Script
-- Run AFTER schema.sql (or phase4_centralized_rearch.sql) in Supabase SQL Editor.
-- Fully idempotent: uses deterministic UUIDs with ON CONFLICT DO UPDATE.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Hospitals (4 Centralized Network Hospitals; admin_user_id is NULL)
-- ------------------------------------------------------------------------------
insert into public.hospitals (
  id,
  admin_user_id,
  hospital_name,
  registration_number,
  address,
  contact_phone,
  verification_status
)
values
  (
    '11111111-1111-4111-8111-111111111101',
    null,
    'Apollo Central Heart & Multi-Specialty Hospital',
    'REG-AP-2026-001',
    '21 Greams Lane, Central Medical District, Bengaluru 560001',
    '+91-80-4012-1000',
    'verified'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    null,
    'Fortis Metro Medical Center',
    'REG-FM-2026-002',
    '154 Bannerghatta Road, Metro Health Corridor, Bengaluru 560076',
    '+91-80-6621-4444',
    'verified'
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    null,
    'Manipal City Care Hospital',
    'REG-MC-2026-003',
    '98 Old Airport Road, City Care Enclave, Bengaluru 560017',
    '+91-80-2502-4444',
    'verified'
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    null,
    'St. Jude Integrated Health Institute',
    'REG-SJ-2026-004',
    '42 Richmond Circle, Integrated Health Campus, Bengaluru 560025',
    '+91-80-4199-8800',
    'verified'
  )
on conflict (id) do update set
  admin_user_id = excluded.admin_user_id,
  hospital_name = excluded.hospital_name,
  registration_number = excluded.registration_number,
  address = excluded.address,
  contact_phone = excluded.contact_phone,
  verification_status = excluded.verification_status;

-- ------------------------------------------------------------------------------
-- 2. Doctor Users (10 Physicians across 5 Specializations, 2 each)
-- ------------------------------------------------------------------------------
insert into public.users (
  id,
  google_id,
  email,
  full_name,
  avatar_url,
  email_verified,
  role,
  onboarding_completed,
  account_status,
  last_login_at
)
values
  ('22222222-2222-4222-8222-222222222101', 'demo-google-doc-01', 'dr.arjun.mehta@medcentral.demo', 'Dr. Arjun Mehta', null, true, 'doctor', true, 'active', now() - interval '2 hours'),
  ('22222222-2222-4222-8222-222222222102', 'demo-google-doc-02', 'dr.kavita.rao@medcentral.demo', 'Dr. Kavita Rao', null, true, 'doctor', true, 'active', now() - interval '3 hours'),
  ('22222222-2222-4222-8222-222222222103', 'demo-google-doc-03', 'dr.sneha.kulkarni@medcentral.demo', 'Dr. Sneha Kulkarni', null, true, 'doctor', true, 'active', now() - interval '4 hours'),
  ('22222222-2222-4222-8222-222222222104', 'demo-google-doc-04', 'dr.vikram.sethi@medcentral.demo', 'Dr. Vikram Sethi', null, true, 'doctor', true, 'active', now() - interval '5 hours'),
  ('22222222-2222-4222-8222-222222222105', 'demo-google-doc-05', 'dr.meera.krishnan@medcentral.demo', 'Dr. Meera Krishnan', null, true, 'doctor', true, 'active', now() - interval '1 hour'),
  ('22222222-2222-4222-8222-222222222106', 'demo-google-doc-06', 'dr.rohan.deshmukh@medcentral.demo', 'Dr. Rohan Deshmukh', null, true, 'doctor', true, 'active', now() - interval '6 hours'),
  ('22222222-2222-4222-8222-222222222107', 'demo-google-doc-07', 'dr.siddharth.nair@medcentral.demo', 'Dr. Siddharth Nair', null, true, 'doctor', true, 'active', now() - interval '2 hours'),
  ('22222222-2222-4222-8222-222222222108', 'demo-google-doc-08', 'dr.ananya.verma@medcentral.demo', 'Dr. Ananya Verma', null, true, 'doctor', true, 'active', now() - interval '7 hours'),
  ('22222222-2222-4222-8222-222222222109', 'demo-google-doc-09', 'dr.rajeshwari.iyer@medcentral.demo', 'Dr. Rajeshwari Iyer', null, true, 'doctor', true, 'active', now() - interval '90 minutes'),
  ('22222222-2222-4222-8222-222222222110', 'demo-google-doc-10', 'dr.farhan.qureshi@medcentral.demo', 'Dr. Farhan Qureshi', null, true, 'doctor', true, 'active', now() - interval '4 hours')
on conflict (id) do update set
  google_id = excluded.google_id,
  email = excluded.email,
  full_name = excluded.full_name,
  email_verified = excluded.email_verified,
  role = excluded.role,
  onboarding_completed = excluded.onboarding_completed,
  account_status = excluded.account_status,
  last_login_at = excluded.last_login_at;

-- ------------------------------------------------------------------------------
-- 3. Doctors Profiles (Cardiology, Dermatology, Psychiatry, Orthopedics, General Medicine)
-- ------------------------------------------------------------------------------
insert into public.doctors (
  id,
  user_id,
  hospital_id,
  affiliated_hospital_name,
  medical_license_number,
  specialization,
  verification_status
)
values
  ('33333333-3333-4333-8333-333333333101', '22222222-2222-4222-8222-222222222101', '11111111-1111-4111-8111-111111111101', 'Apollo Central Heart & Multi-Specialty Hospital', 'MCI-KA-10421', 'Cardiology', 'verified'),
  ('33333333-3333-4333-8333-333333333102', '22222222-2222-4222-8222-222222222102', '11111111-1111-4111-8111-111111111102', 'Fortis Metro Medical Center', 'MCI-KA-10422', 'Cardiology', 'verified'),
  ('33333333-3333-4333-8333-333333333103', '22222222-2222-4222-8222-222222222103', '11111111-1111-4111-8111-111111111103', 'Manipal City Care Hospital', 'MCI-KA-20431', 'Dermatology', 'verified'),
  ('33333333-3333-4333-8333-333333333104', '22222222-2222-4222-8222-222222222104', '11111111-1111-4111-8111-111111111104', 'St. Jude Integrated Health Institute', 'MCI-KA-20432', 'Dermatology', 'verified'),
  ('33333333-3333-4333-8333-333333333105', '22222222-2222-4222-8222-222222222105', '11111111-1111-4111-8111-111111111104', 'St. Jude Integrated Health Institute', 'MCI-KA-30441', 'Psychiatry', 'verified'),
  ('33333333-3333-4333-8333-333333333106', '22222222-2222-4222-8222-222222222106', '11111111-1111-4111-8111-111111111101', 'Apollo Central Heart & Multi-Specialty Hospital', 'MCI-KA-30442', 'Psychiatry', 'verified'),
  ('33333333-3333-4333-8333-333333333107', '22222222-2222-4222-8222-222222222107', '11111111-1111-4111-8111-111111111102', 'Fortis Metro Medical Center', 'MCI-KA-40451', 'Orthopedics', 'verified'),
  ('33333333-3333-4333-8333-333333333108', '22222222-2222-4222-8222-222222222108', '11111111-1111-4111-8111-111111111103', 'Manipal City Care Hospital', 'MCI-KA-40452', 'Orthopedics', 'verified'),
  ('33333333-3333-4333-8333-333333333109', '22222222-2222-4222-8222-222222222109', '11111111-1111-4111-8111-111111111101', 'Apollo Central Heart & Multi-Specialty Hospital', 'MCI-KA-50461', 'General Medicine', 'verified'),
  ('33333333-3333-4333-8333-333333333110', '22222222-2222-4222-8222-222222222110', '11111111-1111-4111-8111-111111111103', 'Manipal City Care Hospital', 'MCI-KA-50462', 'General Medicine', 'verified')
on conflict (id) do update set
  user_id = excluded.user_id,
  hospital_id = excluded.hospital_id,
  affiliated_hospital_name = excluded.affiliated_hospital_name,
  medical_license_number = excluded.medical_license_number,
  specialization = excluded.specialization,
  verification_status = excluded.verification_status;

-- ------------------------------------------------------------------------------
-- 4. Multi-Hospital Doctor Schedules
--    Every doctor serves Morning (08:00-12:00) at one hospital and Afternoon (14:00-18:00)
--    at a different hospital for CURRENT_DATE..CURRENT_DATE+6 plus past historical dates (-35..-5).
-- ------------------------------------------------------------------------------
with doctor_rotations (doc_code, doctor_id, am_hospital_id, pm_hospital_id) as (
  values
    ('01', '33333333-3333-4333-8333-333333333101'::uuid, '11111111-1111-4111-8111-111111111101'::uuid, '11111111-1111-4111-8111-111111111102'::uuid),
    ('02', '33333333-3333-4333-8333-333333333102'::uuid, '11111111-1111-4111-8111-111111111102'::uuid, '11111111-1111-4111-8111-111111111103'::uuid),
    ('03', '33333333-3333-4333-8333-333333333103'::uuid, '11111111-1111-4111-8111-111111111103'::uuid, '11111111-1111-4111-8111-111111111104'::uuid),
    ('04', '33333333-3333-4333-8333-333333333104'::uuid, '11111111-1111-4111-8111-111111111104'::uuid, '11111111-1111-4111-8111-111111111101'::uuid),
    ('05', '33333333-3333-4333-8333-333333333105'::uuid, '11111111-1111-4111-8111-111111111104'::uuid, '11111111-1111-4111-8111-111111111102'::uuid),
    ('06', '33333333-3333-4333-8333-333333333106'::uuid, '11111111-1111-4111-8111-111111111101'::uuid, '11111111-1111-4111-8111-111111111103'::uuid),
    ('07', '33333333-3333-4333-8333-333333333107'::uuid, '11111111-1111-4111-8111-111111111102'::uuid, '11111111-1111-4111-8111-111111111104'::uuid),
    ('08', '33333333-3333-4333-8333-333333333108'::uuid, '11111111-1111-4111-8111-111111111103'::uuid, '11111111-1111-4111-8111-111111111101'::uuid),
    ('09', '33333333-3333-4333-8333-333333333109'::uuid, '11111111-1111-4111-8111-111111111101'::uuid, '11111111-1111-4111-8111-111111111104'::uuid),
    ('10', '33333333-3333-4333-8333-333333333110'::uuid, '11111111-1111-4111-8111-111111111103'::uuid, '11111111-1111-4111-8111-111111111102'::uuid)
),
day_offsets as (
  select unnest(array[-35, -33, -30, -28, -25, -23, -21, -20, -18, -14, -12, -10, -7, -5, 0, 1, 2, 3, 4, 5, 6]) as day_offset
),
slot_windows (slot_code, start_time, end_time, slot_label) as (
  values
    ('AM', time '08:00:00', time '12:00:00', 'Morning OPD (08:00 - 12:00)'),
    ('PM', time '14:00:00', time '18:00:00', 'Afternoon OPD (14:00 - 18:00)')
)
insert into public.doctor_schedules (
  id,
  doctor_id,
  hospital_id,
  schedule_date,
  start_time,
  end_time,
  slot_label,
  max_tokens,
  is_active
)
select
  md5('medcentral-sched-' || r.doc_code || '-' || d.day_offset || '-' || s.slot_code)::uuid,
  r.doctor_id,
  case when s.slot_code = 'AM' then r.am_hospital_id else r.pm_hospital_id end,
  (current_date + d.day_offset),
  s.start_time,
  s.end_time,
  s.slot_label,
  30,
  true
from doctor_rotations r
cross join day_offsets d
cross join slot_windows s
on conflict (id) do update set
  doctor_id = excluded.doctor_id,
  hospital_id = excluded.hospital_id,
  schedule_date = excluded.schedule_date,
  start_time = excluded.start_time,
  end_time = excluded.end_time,
  slot_label = excluded.slot_label,
  max_tokens = excluded.max_tokens,
  is_active = excluded.is_active;

-- ------------------------------------------------------------------------------
-- 5. Patient Users & Patient Profiles (10 Realistic Patients)
-- ------------------------------------------------------------------------------
insert into public.users (
  id,
  google_id,
  email,
  full_name,
  avatar_url,
  email_verified,
  role,
  onboarding_completed,
  account_status,
  last_login_at
)
values
  ('44444444-4444-4444-8444-444444444101', 'demo-google-pat-01', 'aarav.sharma@medcentral.demo', 'Aarav Sharma', null, true, 'patient', true, 'active', now() - interval '1 hour'),
  ('44444444-4444-4444-8444-444444444102', 'demo-google-pat-02', 'diya.menon@medcentral.demo', 'Diya Menon', null, true, 'patient', true, 'active', now() - interval '2 hours'),
  ('44444444-4444-4444-8444-444444444103', 'demo-google-pat-03', 'karthik.reddy@medcentral.demo', 'Karthik Reddy', null, true, 'patient', true, 'active', now() - interval '3 hours'),
  ('44444444-4444-4444-8444-444444444104', 'demo-google-pat-04', 'nisha.patel@medcentral.demo', 'Nisha Patel', null, true, 'patient', true, 'active', now() - interval '4 hours'),
  ('44444444-4444-4444-8444-444444444105', 'demo-google-pat-05', 'rahul.verma@medcentral.demo', 'Rahul Verma', null, true, 'patient', true, 'active', now() - interval '5 hours'),
  ('44444444-4444-4444-8444-444444444106', 'demo-google-pat-06', 'zara.khan@medcentral.demo', 'Zara Khan', null, true, 'patient', true, 'active', now() - interval '6 hours'),
  ('44444444-4444-4444-8444-444444444107', 'demo-google-pat-07', 'suresh.bhat@medcentral.demo', 'Suresh Bhat', null, true, 'patient', true, 'active', now() - interval '2 hours'),
  ('44444444-4444-4444-8444-444444444108', 'demo-google-pat-08', 'pooja.deshpande@medcentral.demo', 'Pooja Deshpande', null, true, 'patient', true, 'active', now() - interval '3 hours'),
  ('44444444-4444-4444-8444-444444444109', 'demo-google-pat-09', 'manoj.tiwari@medcentral.demo', 'Manoj Tiwari', null, true, 'patient', true, 'active', now() - interval '4 hours'),
  ('44444444-4444-4444-8444-444444444110', 'demo-google-pat-10', 'elena.dsouza@medcentral.demo', 'Elena D''Souza', null, true, 'patient', true, 'active', now() - interval '5 hours')
on conflict (id) do update set
  google_id = excluded.google_id,
  email = excluded.email,
  full_name = excluded.full_name,
  email_verified = excluded.email_verified,
  role = excluded.role,
  onboarding_completed = excluded.onboarding_completed,
  account_status = excluded.account_status,
  last_login_at = excluded.last_login_at;

insert into public.patients (
  id,
  user_id,
  date_of_birth,
  blood_group,
  phone,
  emergency_contact
)
values
  ('55555555-5555-4555-8555-555555555101', '44444444-4444-4444-8444-444444444101', date '1989-04-12', 'O+', '+91-98450-11001', 'Priya Sharma (+91-98450-11099)'),
  ('55555555-5555-4555-8555-555555555102', '44444444-4444-4444-8444-444444444102', date '1994-09-23', 'A+', '+91-98450-11002', 'Ramesh Menon (+91-98450-11098)'),
  ('55555555-5555-4555-8555-555555555103', '44444444-4444-4444-8444-444444444103', date '1978-11-05', 'B+', '+91-98450-11003', 'Lakshmi Reddy (+91-98450-11097)'),
  ('55555555-5555-4555-8555-555555555104', '44444444-4444-4444-8444-444444444104', date '1991-02-18', 'AB+', '+91-98450-11004', 'Dev Patel (+91-98450-11096)'),
  ('55555555-5555-4555-8555-555555555105', '44444444-4444-4444-8444-444444444105', date '1983-07-30', 'O-', '+91-98450-11005', 'Sunita Verma (+91-98450-11095)'),
  ('55555555-5555-4555-8555-555555555106', '44444444-4444-4444-8444-444444444106', date '1997-01-14', 'A-', '+91-98450-11006', 'Imran Khan (+91-98450-11094)'),
  ('55555555-5555-4555-8555-555555555107', '44444444-4444-4444-8444-444444444107', date '1966-08-19', 'B-', '+91-98450-11007', 'Geetha Bhat (+91-98450-11093)'),
  ('55555555-5555-4555-8555-555555555108', '44444444-4444-4444-8444-444444444108', date '1999-05-27', 'O+', '+91-98450-11008', 'Anil Deshpande (+91-98450-11092)'),
  ('55555555-5555-4555-8555-555555555109', '44444444-4444-4444-8444-444444444109', date '1985-12-09', 'AB-', '+91-98450-11009', 'Rekha Tiwari (+91-98450-11091)'),
  ('55555555-5555-4555-8555-555555555110', '44444444-4444-4444-8444-444444444110', date '1992-06-03', 'A+', '+91-98450-11010', 'Mark D''Souza (+91-98450-11090)')
on conflict (id) do update set
  user_id = excluded.user_id,
  date_of_birth = excluded.date_of_birth,
  blood_group = excluded.blood_group,
  phone = excluded.phone,
  emergency_contact = excluded.emergency_contact;

-- ------------------------------------------------------------------------------
-- 6. Appointments: Historical Completed Visits + Today's Active Token Queues
-- ------------------------------------------------------------------------------
with seed_appts (
  id,
  patient_id,
  doc_code,
  day_offset,
  slot_code,
  token_number,
  appointment_time,
  disease_title,
  symptoms,
  status,
  doctor_notes,
  referred_by_doctor_id,
  referral_id
) as (
  values
    -- Historical Completed Visits (-35 to -5 days)
    ('77777777-7777-4777-8777-777777777001'::uuid, '55555555-5555-4555-8555-555555555101'::uuid, '09', -30, 'AM', 1, time '09:15:00', 'Elevated Blood Pressure & Fatigue', 'Morning headache, mild chest heaviness during work stress', 'completed', 'Started baseline antihypertensive; advised Cardiology ECG follow-up.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777002'::uuid, '55555555-5555-4555-8555-555555555101'::uuid, '01', -21, 'AM', 1, time '09:45:00', 'Palpitations & Chest Tightness', 'Sudden racing heartbeat at night, normal exertion tolerance', 'completed', 'ECG and 2D Echo normal. Referred to Psychiatry for panic/anxiety evaluation.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777003'::uuid, '55555555-5555-4555-8555-555555555101'::uuid, '05', -14, 'PM', 1, time '14:30:00', 'Panic Disorder & Autonomic Anxiety', 'Referred from Cardiology; acute panic surges mimicking cardiac chest pain', 'completed', 'Initiated SSRI + short-term SOS anxiolytic and breathing biofeedback.', '33333333-3333-4333-8333-333333333101'::uuid, '88888888-8888-4888-8888-888888888001'::uuid),

    ('77777777-7777-4777-8777-777777777004'::uuid, '55555555-5555-4555-8555-555555555102'::uuid, '03', -25, 'AM', 1, time '08:45:00', 'Allergic Contact Dermatitis', 'Pruritic erythematous rash over forearms and neck for 10 days', 'completed', 'Skin prick panel positive for nickel & fragrance allergens.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777005'::uuid, '55555555-5555-4555-8555-555555555102'::uuid, '10', -10, 'PM', 1, time '15:00:00', 'Post-Viral Fatigue & Vitamin Deficiency', 'Persistent lethargy, low energy after viral fever', 'completed', 'Prescribed weekly Vitamin D3 and B12 supplementation.', null::uuid, null::uuid),

    ('77777777-7777-4777-8777-777777777006'::uuid, '55555555-5555-4555-8555-555555555103'::uuid, '07', -35, 'AM', 1, time '09:00:00', 'Left Knee Meniscus Tear & Osteoarthritis', 'Pain descending stairs, mild joint effusion', 'completed', 'MRI confirmed Grade 2 medial meniscus tear; conservative physiotherapy advised.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777007'::uuid, '55555555-5555-4555-8555-555555555103'::uuid, '02', -18, 'AM', 1, time '10:00:00', 'Stage 2 Essential Hypertension', 'BP 158/96 mmHg during routine pre-physio evaluation', 'completed', 'Stabilized BP with Amlodipine; referred to Orthopedics for rehab clearance.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777008'::uuid, '55555555-5555-4555-8555-555555555103'::uuid, '08', -7,  'AM', 1, time '09:30:00', 'Knee Rehabilitation & Lumbar Stiffness', 'Post-cardiac clearance follow-up for structured physiotherapy', 'completed', 'Cleared for low-impact quadriceps strengthening and lumbar mobility protocol.', '33333333-3333-4333-8333-333333333102'::uuid, '88888888-8888-4888-8888-888888888002'::uuid),

    ('77777777-7777-4777-8777-777777777009'::uuid, '55555555-5555-4555-8555-555555555104'::uuid, '06', -20, 'AM', 1, time '10:30:00', 'Chronic Insomnia & Work Burnout', 'Delayed sleep onset, daytime exhaustion, elevated TSH on screening', 'completed', 'Started sleep hygiene therapy; referred to General Medicine for thyroid workup.', null::uuid, null::uuid),

    ('77777777-7777-4777-8777-777777777010'::uuid, '55555555-5555-4555-8555-555555555105'::uuid, '04', -28, 'AM', 1, time '09:30:00', 'Plaque Psoriasis & Scalp Seborrhea', 'Scaly erythematous plaques over elbows and scalp', 'completed', 'Initiated weekly low-dose methotrexate with folic acid and topical calcipotriol.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777011'::uuid, '55555555-5555-4555-8555-555555555105'::uuid, '08', -12, 'PM', 1, time '15:30:00', 'Cervical Spondylosis', 'Neck stiffness radiating to right trapezius after prolonged desk work', 'completed', 'X-ray showed mild C5-C6 disc narrowing; short NSAID + muscle relaxant course.', null::uuid, null::uuid),

    ('77777777-7777-4777-8777-777777777012'::uuid, '55555555-5555-4555-8555-555555555106'::uuid, '03', -23, 'PM', 1, time '14:45:00', 'Acne Vulgaris & Post-Inflammatory Marks', 'Recurrent comedonal and inflammatory facial lesions', 'completed', 'Started oral azithromycin pulse and topical adapalene.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777013'::uuid, '55555555-5555-4555-8555-555555555107'::uuid, '10', -14, 'AM', 1, time '10:15:00', 'Exertional Dyspnea & Screening ECG Review', 'Shortness of breath climbing 2 flights; borderline ST-T changes', 'completed', 'Ordered 2D Echo & referred to Cardiology at Manipal City Care.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777014'::uuid, '55555555-5555-4555-8555-555555555107'::uuid, '07', -33, 'PM', 1, time '16:00:00', 'Lumbar Radiculopathy (L4-L5)', 'Lower back pain radiating to left calf on prolonged standing', 'completed', 'Lumbar MRI showed mild L4-L5 bulge; advised core stabilization.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777015'::uuid, '55555555-5555-4555-8555-555555555108'::uuid, '05', -18, 'AM', 1, time '11:00:00', 'Generalized Anxiety & Exam Stress', 'Restlessness, poor concentration, interrupted sleep', 'completed', 'CBT coping framework + low-dose buspirone.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777016'::uuid, '55555555-5555-4555-8555-555555555109'::uuid, '09', -25, 'PM', 1, time '15:15:00', 'Type 2 Diabetes Mellitus Follow-Up', 'Elevated fasting blood glucose (148 mg/dL), HbA1c 7.4%', 'completed', 'Adjusted Metformin + Sitagliptin regimen; dietary counseling provided.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777017'::uuid, '55555555-5555-4555-8555-555555555110'::uuid, '07', -5,  'AM', 1, time '09:30:00', 'Right Ankle Lateral Ligament Sprain', 'Twisted ankle during morning run, localized lateral swelling', 'completed', 'X-ray ruled out fracture; RICE protocol + analgesic tablets.', null::uuid, null::uuid),

    -- Today's (CURRENT_DATE) Active Accepted Token-Numbered Queues Across All 4 Hospitals
    -- Apollo Central (H1)
    ('77777777-7777-4777-8777-777777777101'::uuid, '55555555-5555-4555-8555-555555555102'::uuid, '01', 0, 'AM', 1, time '08:30:00', 'Chest Discomfort & Palpitations', 'Intermittent chest heaviness with mild dizziness since yesterday', 'accepted', 'Auto-accepted via centralized cardiology schedule.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777102'::uuid, '55555555-5555-4555-8555-555555555103'::uuid, '01', 0, 'AM', 2, time '09:00:00', 'Hypertension Medication Titration', 'Home BP averaging 142/88 mmHg; routine cardiology review', 'accepted', 'Auto-accepted via centralized cardiology schedule.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777103'::uuid, '55555555-5555-4555-8555-555555555105'::uuid, '01', 0, 'AM', 3, time '09:30:00', 'Preventive Cardiac Risk & Cholesterol Check', 'Family history of CAD; reviewing recent lipid profile', 'accepted', 'Auto-accepted via centralized cardiology schedule.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777104'::uuid, '55555555-5555-4555-8555-555555555106'::uuid, '09', 0, 'AM', 1, time '08:45:00', 'Persistent Fever & Cough', 'Low-grade fever (100.4 F) and dry cough for 3 days', 'accepted', 'Auto-accepted via centralized general medicine schedule.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777105'::uuid, '55555555-5555-4555-8555-555555555109'::uuid, '09', 0, 'AM', 2, time '09:15:00', 'Diabetes & HbA1c Quarterly Review', 'Reviewing latest fasting glucose and HbA1c trend', 'accepted', 'Auto-accepted via centralized general medicine schedule.', null::uuid, null::uuid),

    -- Fortis Metro (H2)
    ('77777777-7777-4777-8777-777777777106'::uuid, '55555555-5555-4555-8555-555555555101'::uuid, '01', 0, 'PM', 1, time '14:30:00', 'Follow-Up Blood Pressure & ECG Review', 'Reviewing cardiac stability post Psychiatry anxiety treatment', 'accepted', 'Auto-accepted for Dr. Arjun Mehta afternoon Fortis window.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777107'::uuid, '55555555-5555-4555-8555-555555555107'::uuid, '07', 0, 'AM', 1, time '09:00:00', 'Lower Back & Sciatica Follow-Up', 'Morning stiffness improving with physiotherapy', 'accepted', 'Auto-accepted via centralized orthopedics schedule.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777108'::uuid, '55555555-5555-4555-8555-555555555110'::uuid, '07', 0, 'AM', 2, time '09:45:00', 'Ankle Sprain Recovery Assessment', 'Checking ankle stability before resuming light jogging', 'accepted', 'Auto-accepted via centralized orthopedics schedule.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777109'::uuid, '55555555-5555-4555-8555-555555555108'::uuid, '05', 0, 'PM', 1, time '15:00:00', 'Anxiety & Sleep Architecture Check', 'Follow-up on CBT exercises and daytime focus', 'accepted', 'Auto-accepted via centralized psychiatry schedule.', null::uuid, null::uuid),

    -- Manipal City Care (H3)
    ('77777777-7777-4777-8777-777777777110'::uuid, '55555555-5555-4555-8555-555555555108'::uuid, '03', 0, 'AM', 1, time '08:30:00', 'Facial Eczema Flare-Up', 'Dry itchy patches near cheeks after seasonal weather shift', 'accepted', 'Auto-accepted via centralized dermatology schedule.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777111'::uuid, '55555555-5555-4555-8555-555555555106'::uuid, '03', 0, 'AM', 2, time '09:15:00', 'Acne Scar & Skin Barrier Follow-Up', 'Evaluating response to topical retinoid regimen', 'accepted', 'Auto-accepted via centralized dermatology schedule.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777112'::uuid, '55555555-5555-4555-8555-555555555107'::uuid, '02', 0, 'PM', 1, time '14:15:00', 'Referred Cardiology Echo & Risk Review', 'Referred by Dr. Farhan Qureshi for exertional dyspnea & ECG changes', 'accepted', 'Auto-accepted via cross-specialty referral.', '33333333-3333-4333-8333-333333333110'::uuid, '88888888-8888-4888-8888-888888888004'::uuid),
    ('77777777-7777-4777-8777-777777777113'::uuid, '55555555-5555-4555-8555-555555555110'::uuid, '10', 0, 'AM', 1, time '10:00:00', 'Annual Preventive Health & Thyroid Check', 'Routine metabolic screening and fatigue checkup', 'accepted', 'Auto-accepted via centralized general medicine schedule.', null::uuid, null::uuid),

    -- St. Jude Integrated Health Institute (H4)
    ('77777777-7777-4777-8777-777777777114'::uuid, '55555555-5555-4555-8555-555555555109'::uuid, '05', 0, 'AM', 1, time '09:00:00', 'Work Stress & Sleep Maintenance', 'Difficulty unwinding after shift schedule changes', 'accepted', 'Auto-accepted via centralized psychiatry schedule.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777115'::uuid, '55555555-5555-4555-8555-555555555104'::uuid, '04', 0, 'AM', 1, time '10:15:00', 'Seasonal Urticaria & Skin Rash', 'Mild hives over wrists after antibiotic course', 'accepted', 'Auto-accepted via centralized dermatology schedule.', null::uuid, null::uuid),
    ('77777777-7777-4777-8777-777777777116'::uuid, '55555555-5555-4555-8555-555555555104'::uuid, '09', 0, 'PM', 1, time '14:30:00', 'Referred Thyroid & Metabolic Follow-Up', 'Referred by Dr. Rohan Deshmukh for elevated TSH (5.4 mIU/L) & fatigue', 'accepted', 'Auto-accepted via cross-specialty referral.', '33333333-3333-4333-8333-333333333106'::uuid, '88888888-8888-4888-8888-888888888003'::uuid)
)
insert into public.appointments (
  id,
  patient_id,
  doctor_id,
  hospital_id,
  schedule_id,
  hospital_name_snapshot,
  disease_title,
  symptoms,
  preferred_date,
  preferred_time,
  appointment_time,
  token_number,
  referred_by_doctor_id,
  referral_id,
  status,
  doctor_notes,
  responded_at,
  completed_at
)
select
  a.id,
  a.patient_id,
  ds.doctor_id,
  ds.hospital_id,
  ds.id,
  h.hospital_name,
  a.disease_title,
  a.symptoms,
  ds.schedule_date,
  to_char(a.appointment_time, 'HH24:MI'),
  a.appointment_time,
  a.token_number,
  a.referred_by_doctor_id,
  a.referral_id,
  a.status,
  a.doctor_notes,
  (ds.schedule_date + time '07:00:00') at time zone 'Asia/Kolkata',
  case
    when a.status = 'completed'
    then (((ds.schedule_date + a.appointment_time) + interval '25 minutes') at time zone 'Asia/Kolkata')
    else null
  end
from seed_appts a
join public.doctor_schedules ds
  on ds.id = md5('medcentral-sched-' || a.doc_code || '-' || a.day_offset || '-' || a.slot_code)::uuid
join public.hospitals h
  on h.id = ds.hospital_id
on conflict (id) do update set
  patient_id = excluded.patient_id,
  doctor_id = excluded.doctor_id,
  hospital_id = excluded.hospital_id,
  schedule_id = excluded.schedule_id,
  hospital_name_snapshot = excluded.hospital_name_snapshot,
  disease_title = excluded.disease_title,
  symptoms = excluded.symptoms,
  preferred_date = excluded.preferred_date,
  preferred_time = excluded.preferred_time,
  appointment_time = excluded.appointment_time,
  token_number = excluded.token_number,
  referred_by_doctor_id = excluded.referred_by_doctor_id,
  referral_id = excluded.referral_id,
  status = excluded.status,
  doctor_notes = excluded.doctor_notes,
  responded_at = excluded.responded_at,
  completed_at = excluded.completed_at;

-- ------------------------------------------------------------------------------
-- 7. Medical Records (Completed Visits with Explicit Tablets & Dosages)
-- ------------------------------------------------------------------------------
with seed_records (
  id,
  appointment_id,
  diagnosis,
  prescription,
  treatment_notes
) as (
  values
    (
      '66666666-6666-4666-8666-666666666001'::uuid,
      '77777777-7777-4777-8777-777777777001'::uuid,
      'Stress-Induced Grade 1 Hypertension',
      'Tab. Telmisartan 40mg OD (Morning), Tab. Pantoprazole 40mg OD (Before Breakfast) x 30 days',
      'Advised salt restriction (<5g/day), home BP log twice daily, and baseline ECG + lipid profile.'
    ),
    (
      '66666666-6666-4666-8666-666666666002'::uuid,
      '77777777-7777-4777-8777-777777777002'::uuid,
      'Paroxysmal Sinus Tachycardia (Normal 2D Echo)',
      'Tab. Metoprolol Succinate 25mg OD (Morning), Tab. Atorvastatin 10mg HS (At Night) x 30 days',
      '12-lead ECG and 2D Echo structurally normal. Episodes correlate with acute panic triggers; referred to Dr. Meera Krishnan (Psychiatry, Fortis Metro).'
    ),
    (
      '66666666-6666-4666-8666-666666666003'::uuid,
      '77777777-7777-4777-8777-777777777003'::uuid,
      'Panic Disorder with Somatic Cardiac Symptoms',
      'Tab. Escitalopram 10mg OD (Morning), Tab. Clonazepam 0.25mg SOS (Max 10 days for acute panic) x 30 days',
      'Cardiology workup reviewed. Psychoeducation on panic-cardiac loop, paced breathing therapy, follow-up in 4 weeks.'
    ),
    (
      '66666666-6666-4666-8666-666666666004'::uuid,
      '77777777-7777-4777-8777-777777777004'::uuid,
      'Allergic Contact Dermatitis (Nickel & Fragrance Sensitization)',
      'Tab. Levocetirizine 5mg HS x 14 days, Cap. Doxycycline 100mg BD x 7 days, Mometasone Furoate 0.1% Cream topical BD',
      'Avoid synthetic fragrances and metallic watch straps; apply ceramide barrier moisturizer twice daily.'
    ),
    (
      '66666666-6666-4666-8666-666666666005'::uuid,
      '77777777-7777-4777-8777-777777777005'::uuid,
      'Post-Viral Asthenia with Vitamin D & B12 Insufficiency',
      'Cap. Cholecalciferol 60,000 IU Weekly x 8 weeks, Tab. Methylcobalamin 1500mcg OD x 30 days',
      'Gradual hydration and protein-rich diet; repeat CBC if fatigue persists beyond 4 weeks.'
    ),
    (
      '66666666-6666-4666-8666-666666666006'::uuid,
      '77777777-7777-4777-8777-777777777006'::uuid,
      'Left Knee Grade 2 Medial Meniscus Tear & Early Osteoarthritis',
      'Tab. Etoricoxib 90mg OD x 10 days, Cap. Diacerein 50mg OD x 30 days, Tab. Calcium Citrate + Vitamin D3 OD',
      'Avoid squatting and deep knee flexion. Recommended isometric quadriceps strengthening after BP optimization.'
    ),
    (
      '66666666-6666-4666-8666-666666666007'::uuid,
      '77777777-7777-4777-8777-777777777007'::uuid,
      'Stage 2 Essential Hypertension',
      'Tab. Amlodipine 5mg OD (Morning), Tab. Aspirin 75mg OD (After Lunch), Tab. Rosuvastatin 10mg HS x 30 days',
      'BP stabilized to 128/80 mmHg on ambulatory monitoring. Cleared and referred to Orthopedics for knee/lumbar physiotherapy.'
    ),
    (
      '66666666-6666-4666-8666-666666666008'::uuid,
      '77777777-7777-4777-8777-777777777008'::uuid,
      'Post-Clearance Knee Rehab & Mechanical Lumbar Stiffness',
      'Tab. Paracetamol 650mg SOS, Tab. Methylcobalamin + Pregabalin (75mg) HS x 14 days',
      'Initiated supervised 6-week physiotherapy program at Manipal City Care rehab unit.'
    ),
    (
      '66666666-6666-4666-8666-666666666009'::uuid,
      '77777777-7777-4777-8777-777777777009'::uuid,
      'Chronic Primary Insomnia & Occupational Burnout',
      'Tab. Melatonin 3mg HS (30 mins before sleep) x 21 days, Tab. Sertraline 50mg OD (Morning) x 30 days',
      'Screen curfew 60 mins pre-bedtime. Referred to Dr. Rajeshwari Iyer (General Medicine, St. Jude) for borderline TSH (5.4 mIU/L) workup.'
    ),
    (
      '66666666-6666-4666-8666-666666666010'::uuid,
      '77777777-7777-4777-8777-777777777010'::uuid,
      'Chronic Plaque Psoriasis & Seborrheic Scalp Involvement',
      'Tab. Methotrexate 7.5mg Weekly (Sunday), Tab. Folic Acid 5mg Weekly (Monday), Calcipotriol + Betamethasone Ointment HS',
      'Baseline LFT normal. Avoid alcohol while on weekly methotrexate; repeat LFT in 6 weeks.'
    ),
    (
      '66666666-6666-4666-8666-666666666011'::uuid,
      '77777777-7777-4777-8777-777777777011'::uuid,
      'Cervical Spondylosis (C5-C6 Degenerative Disc Disease)',
      'Tab. Aceclofenac 100mg + Paracetamol 325mg BD x 7 days, Tab. Thiocolchicoside 4mg BD x 5 days',
      'Ergonomic monitor height correction and daily cervical isometric exercises.'
    ),
    (
      '66666666-6666-4666-8666-666666666012'::uuid,
      '77777777-7777-4777-8777-777777777012'::uuid,
      'Moderate Inflammatory Acne Vulgaris',
      'Tab. Azithromycin 500mg OD (3 days/week) x 4 weeks, Adapalene 0.1% + Clindamycin Gel HS',
      'Non-comedogenic SPF 50 sunscreen every morning; avoid picking active lesions.'
    ),
    (
      '66666666-6666-4666-8666-666666666013'::uuid,
      '77777777-7777-4777-8777-777777777013'::uuid,
      'Exertional Dyspnea with Non-Specific ST-T Changes',
      'Tab. Atorvastatin 20mg HS, Tab. Clopidogrel 75mg OD (Pending Cardiology Review)',
      'Referred to Dr. Kavita Rao (Cardiology, Manipal City Care) for 2D Echo and stress evaluation.'
    ),
    (
      '66666666-6666-4666-8666-666666666014'::uuid,
      '77777777-7777-4777-8777-777777777014'::uuid,
      'L4-L5 Posterolateral Disc Bulge with Mild Radiculopathy',
      'Tab. Pregabalin 75mg HS x 21 days, Tab. Etoricoxib 60mg OD x 7 days, Tab. Pantoprazole 40mg OD',
      'McKenzie back extension exercises and ergonomic lumbar support.'
    ),
    (
      '66666666-6666-4666-8666-666666666015'::uuid,
      '77777777-7777-4777-8777-777777777015'::uuid,
      'Generalized Anxiety Disorder (Mild-to-Moderate)',
      'Tab. Buspirone 5mg BD x 30 days, Tab. Magnesium Glycinate 200mg HS',
      'Structured CBT worksheets assigned; weekly sleep & mood journal.'
    ),
    (
      '66666666-6666-4666-8666-666666666016'::uuid,
      '77777777-7777-4777-8777-777777777016'::uuid,
      'Type 2 Diabetes Mellitus (Suboptimal Glycemic Control)',
      'Tab. Metformin SR 500mg BD (After Meals), Tab. Sitagliptin 100mg OD (Morning), Tab. Rosuvastatin 10mg HS',
      'Low-GI meal plan reinforced; 30-minute post-dinner walk recommended.'
    ),
    (
      '66666666-6666-4666-8666-666666666017'::uuid,
      '77777777-7777-4777-8777-777777777017'::uuid,
      'Grade 1 Right ATFL Ankle Sprain (No Fracture)',
      'Tab. Ibuprofen 400mg + Paracetamol 325mg BD x 5 days, Tab. Serratiopeptidase 10mg BD x 5 days',
      'Elastic ankle binder for 10 days, cold compress 15 mins TID, ankle proprioception exercises.'
    )
)
insert into public.medical_records (
  id,
  appointment_id,
  patient_id,
  doctor_id,
  hospital_id,
  hospital_name,
  diagnosis,
  prescription,
  treatment_notes,
  visited_at
)
select
  r.id,
  ap.id,
  ap.patient_id,
  ap.doctor_id,
  ap.hospital_id,
  ap.hospital_name_snapshot,
  r.diagnosis,
  r.prescription,
  r.treatment_notes,
  coalesce(ap.completed_at, now())
from seed_records r
join public.appointments ap on ap.id = r.appointment_id
on conflict (id) do update set
  appointment_id = excluded.appointment_id,
  patient_id = excluded.patient_id,
  doctor_id = excluded.doctor_id,
  hospital_id = excluded.hospital_id,
  hospital_name = excluded.hospital_name,
  diagnosis = excluded.diagnosis,
  prescription = excluded.prescription,
  treatment_notes = excluded.treatment_notes,
  visited_at = excluded.visited_at;

-- ------------------------------------------------------------------------------
-- 8. Cross-Hospital & Cross-Specialty Referrals (Including Cardiology -> Psychiatry)
-- ------------------------------------------------------------------------------
insert into public.referrals (
  id,
  patient_id,
  from_doctor_id,
  to_doctor_id,
  source_appointment_id,
  referred_appointment_id,
  from_hospital_id,
  to_hospital_id,
  from_hospital_name,
  to_hospital_name,
  target_specialization,
  reason,
  notes,
  referred_at
)
values
  (
    '88888888-8888-4888-8888-888888888001',
    '55555555-5555-4555-8555-555555555101',
    '33333333-3333-4333-8333-333333333101',
    '33333333-3333-4333-8333-333333333105',
    '77777777-7777-4777-8777-777777777002',
    '77777777-7777-4777-8777-777777777003',
    '11111111-1111-4111-8111-111111111101',
    '11111111-1111-4111-8111-111111111102',
    'Apollo Central Heart & Multi-Specialty Hospital',
    'Fortis Metro Medical Center',
    'Psychiatry',
    'Recurrent palpitations and chest tightness with normal 12-lead ECG and 2D Echo; evaluate for panic disorder and autonomic anxiety.',
    'Patient started on low-dose Metoprolol 25mg OD. Cardiac ischemia ruled out; needs SSRI & CBT assessment.',
    ((current_date - 21) + time '10:30:00') at time zone 'Asia/Kolkata'
  ),
  (
    '88888888-8888-4888-8888-888888888002',
    '55555555-5555-4555-8555-555555555103',
    '33333333-3333-4333-8333-333333333102',
    '33333333-3333-4333-8333-333333333108',
    '77777777-7777-4777-8777-777777777007',
    '77777777-7777-4777-8777-777777777008',
    '11111111-1111-4111-8111-111111111102',
    '11111111-1111-4111-8111-111111111103',
    'Fortis Metro Medical Center',
    'Manipal City Care Hospital',
    'Orthopedics',
    'Hypertension controlled at 128/80 mmHg; cleared for supervised knee meniscus and lumbar physiotherapy.',
    'Avoid high-load Valsalva exercises; monitor exertion pulse.',
    ((current_date - 18) + time '11:00:00') at time zone 'Asia/Kolkata'
  ),
  (
    '88888888-8888-4888-8888-888888888003',
    '55555555-5555-4555-8555-555555555104',
    '33333333-3333-4333-8333-333333333106',
    '33333333-3333-4333-8333-333333333109',
    '77777777-7777-4777-8777-777777777009',
    '77777777-7777-4777-8777-777777777116',
    '11111111-1111-4111-8111-111111111101',
    '11111111-1111-4111-8111-111111111104',
    'Apollo Central Heart & Multi-Specialty Hospital',
    'St. Jude Integrated Health Institute',
    'General Medicine',
    'Borderline elevated TSH (5.4 mIU/L) alongside persistent fatigue and insomnia; evaluate thyroid and metabolic profile.',
    'Review anti-TPO and repeat TSH before adjusting Sertraline dose.',
    ((current_date - 20) + time '11:15:00') at time zone 'Asia/Kolkata'
  ),
  (
    '88888888-8888-4888-8888-888888888004',
    '55555555-5555-4555-8555-555555555107',
    '33333333-3333-4333-8333-333333333110',
    '33333333-3333-4333-8333-333333333102',
    '77777777-7777-4777-8777-777777777013',
    '77777777-7777-4777-8777-777777777112',
    '11111111-1111-4111-8111-111111111103',
    '11111111-1111-4111-8111-111111111103',
    'Manipal City Care Hospital',
    'Manipal City Care Hospital',
    'Cardiology',
    'Exertional dyspnea with non-specific ST-T wave changes on screening ECG; specialist 2D Echo & cardiac evaluation advised.',
    'Provisional Clopidogrel + Atorvastatin started pending Cardiology confirmation.',
    ((current_date - 14) + time '11:00:00') at time zone 'Asia/Kolkata'
  )
on conflict (id) do update set
  patient_id = excluded.patient_id,
  from_doctor_id = excluded.from_doctor_id,
  to_doctor_id = excluded.to_doctor_id,
  source_appointment_id = excluded.source_appointment_id,
  referred_appointment_id = excluded.referred_appointment_id,
  from_hospital_id = excluded.from_hospital_id,
  to_hospital_id = excluded.to_hospital_id,
  from_hospital_name = excluded.from_hospital_name,
  to_hospital_name = excluded.to_hospital_name,
  target_specialization = excluded.target_specialization,
  reason = excluded.reason,
  notes = excluded.notes,
  referred_at = excluded.referred_at;

-- ------------------------------------------------------------------------------
-- 9. Diagnostic Patient Reports (ECG, Lipid Profile, Skin Allergy, MRI/X-Ray, Thyroid/CBC)
-- ------------------------------------------------------------------------------
insert into public.patient_reports (
  id,
  patient_id,
  doctor_id,
  hospital_id,
  appointment_id,
  hospital_name,
  report_title,
  report_category,
  test_results,
  findings_summary,
  report_url,
  tested_at
)
values
  (
    '99999999-9999-4999-8999-999999999001',
    '55555555-5555-4555-8555-555555555101',
    '33333333-3333-4333-8333-333333333109',
    '11111111-1111-4111-8111-111111111101',
    '77777777-7777-4777-8777-777777777001',
    'Apollo Central Heart & Multi-Specialty Hospital',
    'Complete Lipid Profile & Fasting Glucose',
    'Lipid Profile',
    'Total Cholesterol: 214 mg/dL | LDL: 138 mg/dL | HDL: 44 mg/dL | Triglycerides: 162 mg/dL | Fasting Glucose: 96 mg/dL',
    'Borderline elevated LDL cholesterol; statin prophylaxis & dietary fat moderation initiated.',
    null,
    ((current_date - 30) + time '08:40:00') at time zone 'Asia/Kolkata'
  ),
  (
    '99999999-9999-4999-8999-999999999002',
    '55555555-5555-4555-8555-555555555101',
    '33333333-3333-4333-8333-333333333101',
    '11111111-1111-4111-8111-111111111101',
    '77777777-7777-4777-8777-777777777002',
    'Apollo Central Heart & Multi-Specialty Hospital',
    '12-Lead Resting ECG & 2D Echocardiography',
    'ECG',
    'Sinus rhythm, HR 96 bpm | PR: 152 ms | QRS: 86 ms | QTc: 410 ms | LVEF: 62% | No regional wall motion abnormality',
    'Structurally normal heart with mild sinus tachycardia; no ischemic ST-segment changes.',
    null,
    ((current_date - 21) + time '09:30:00') at time zone 'Asia/Kolkata'
  ),
  (
    '99999999-9999-4999-8999-999999999003',
    '55555555-5555-4555-8555-555555555102',
    '33333333-3333-4333-8333-333333333103',
    '11111111-1111-4111-8111-111111111103',
    '77777777-7777-4777-8777-777777777004',
    'Manipal City Care Hospital',
    'Comprehensive Skin Allergy & Serum IgE Panel',
    'Skin Allergy Panel',
    'Total Serum IgE: 295 IU/mL (High) | Nickel Sulfate Patch: +++ Positive | Fragrance Mix I: ++ Positive | Dust Mite: Negative',
    'Confirms allergic contact dermatitis triggered by nickel alloys and synthetic fragrance.',
    null,
    ((current_date - 25) + time '08:30:00') at time zone 'Asia/Kolkata'
  ),
  (
    '99999999-9999-4999-8999-999999999004',
    '55555555-5555-4555-8555-555555555103',
    '33333333-3333-4333-8333-333333333107',
    '11111111-1111-4111-8111-111111111102',
    '77777777-7777-4777-8777-777777777006',
    'Fortis Metro Medical Center',
    'MRI Left Knee Joint & Standing AP X-Ray',
    'MRI / X-Ray',
    'MRI: Grade 2 horizontal cleavage tear in posterior horn of medial meniscus; ACL/PCL intact; mild joint effusion | X-Ray: Kellgren-Lawrence Grade 2 medial compartment narrowing',
    'Stable partial meniscal tear amenable to non-surgical physiotherapy and chondroprotective therapy.',
    null,
    ((current_date - 35) + time '08:45:00') at time zone 'Asia/Kolkata'
  ),
  (
    '99999999-9999-4999-8999-999999999005',
    '55555555-5555-4555-8555-555555555103',
    '33333333-3333-4333-8333-333333333102',
    '11111111-1111-4111-8111-111111111102',
    '77777777-7777-4777-8777-777777777007',
    'Fortis Metro Medical Center',
    '24-Hour Ambulatory BP & Fasting Lipid Profile',
    'Lipid Profile',
    '24h Mean BP: 132/82 mmHg | Total Cholesterol: 226 mg/dL | LDL: 146 mg/dL | HDL: 41 mg/dL | Triglycerides: 184 mg/dL',
    'Hypertension controlled on Amlodipine; Rosuvastatin 10mg initiated for dyslipidemia.',
    null,
    ((current_date - 18) + time '09:30:00') at time zone 'Asia/Kolkata'
  ),
  (
    '99999999-9999-4999-8999-999999999006',
    '55555555-5555-4555-8555-555555555104',
    '33333333-3333-4333-8333-333333333106',
    '11111111-1111-4111-8111-111111111101',
    '77777777-7777-4777-8777-777777777009',
    'Apollo Central Heart & Multi-Specialty Hospital',
    'Thyroid Profile (TSH, Free T3/T4) & Complete Blood Count (CBC)',
    'Thyroid / CBC',
    'TSH: 5.4 mIU/L (Borderline High) | Free T4: 1.05 ng/dL | Hemoglobin: 11.8 g/dL | WBC: 6,400 /uL | Platelets: 245,000 /uL',
    'Subclinical hypothyroidism and mild borderline anemia contributing to fatigue and sleep disturbance.',
    null,
    ((current_date - 20) + time '10:00:00') at time zone 'Asia/Kolkata'
  ),
  (
    '99999999-9999-4999-8999-999999999007',
    '55555555-5555-4555-8555-555555555105',
    '33333333-3333-4333-8333-333333333108',
    '11111111-1111-4111-8111-111111111101',
    '77777777-7777-4777-8777-777777777011',
    'Apollo Central Heart & Multi-Specialty Hospital',
    'Cervical Spine Digital X-Ray (AP & Lateral)',
    'MRI / X-Ray',
    'Loss of normal cervical lordosis; mild C5-C6 intervertebral disc space narrowing; no osteolytic lesion or fracture',
    'Consistent with early cervical spondylosis and postural muscle spasm.',
    null,
    ((current_date - 12) + time '15:10:00') at time zone 'Asia/Kolkata'
  ),
  (
    '99999999-9999-4999-8999-999999999008',
    '55555555-5555-4555-8555-555555555107',
    '33333333-3333-4333-8333-333333333110',
    '11111111-1111-4111-8111-111111111103',
    '77777777-7777-4777-8777-777777777013',
    'Manipal City Care Hospital',
    '12-Lead Screening ECG & Troponin-I Assay',
    'ECG',
    'Normal sinus rhythm, HR 78 bpm | Flat T-waves in V4-V6 | High-Sensitivity Troponin-I: 4.2 pg/mL (Negative)',
    'Acute infarction excluded; non-specific repolarization changes warrant Cardiology 2D Echo follow-up.',
    null,
    ((current_date - 14) + time '09:50:00') at time zone 'Asia/Kolkata'
  ),
  (
    '99999999-9999-4999-8999-999999999009',
    '55555555-5555-4555-8555-555555555107',
    '33333333-3333-4333-8333-333333333107',
    '11111111-1111-4111-8111-111111111104',
    '77777777-7777-4777-8777-777777777014',
    'St. Jude Integrated Health Institute',
    'MRI Lumbar Spine (L1-S1)',
    'MRI / X-Ray',
    'L4-L5 posterolateral disc bulge indenting left lateral recess without severe canal stenosis; conus medullaris normal',
    'Explains left calf radiculopathy; suitable for conservative neuropathic therapy and core rehab.',
    null,
    ((current_date - 33) + time '15:30:00') at time zone 'Asia/Kolkata'
  ),
  (
    '99999999-9999-4999-8999-999999999010',
    '55555555-5555-4555-8555-555555555109',
    '33333333-3333-4333-8333-333333333109',
    '11111111-1111-4111-8111-111111111104',
    '77777777-7777-4777-8777-777777777016',
    'St. Jude Integrated Health Institute',
    'HbA1c, CBC & Comprehensive Metabolic Panel',
    'Thyroid / CBC',
    'HbA1c: 7.4% | Fasting Glucose: 148 mg/dL | Creatinine: 0.9 mg/dL | Hemoglobin: 14.1 g/dL | TSH: 2.3 mIU/L',
    'Renal function and CBC normal; glycemic control requires Sitagliptin augmentation.',
    null,
    ((current_date - 25) + time '14:50:00') at time zone 'Asia/Kolkata'
  ),
  (
    '99999999-9999-4999-8999-999999999011',
    '55555555-5555-4555-8555-555555555110',
    '33333333-3333-4333-8333-333333333107',
    '11111111-1111-4111-8111-111111111102',
    '77777777-7777-4777-8777-777777777017',
    'Fortis Metro Medical Center',
    'Right Ankle Digital X-Ray (AP & Mortise Views)',
    'MRI / X-Ray',
    'No cortical fracture or syndesmotic widening; mild lateral malleolar soft-tissue swelling',
    'Confirms isolated Grade 1 lateral ligament sprain.',
    null,
    ((current_date - 5) + time '09:10:00') at time zone 'Asia/Kolkata'
  )
on conflict (id) do update set
  patient_id = excluded.patient_id,
  doctor_id = excluded.doctor_id,
  hospital_id = excluded.hospital_id,
  appointment_id = excluded.appointment_id,
  hospital_name = excluded.hospital_name,
  report_title = excluded.report_title,
  report_category = excluded.report_category,
  test_results = excluded.test_results,
  findings_summary = excluded.findings_summary,
  report_url = excluded.report_url,
  tested_at = excluded.tested_at;
