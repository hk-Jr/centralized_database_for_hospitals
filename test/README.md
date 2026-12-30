# MedCentral DBMS — Automated Test Suite (`TC01 – TC39`)

This directory contains the end-to-end API, RBAC, workflow, and PostgreSQL/RLS constraint test suite mapped to **TC01 – TC39**.

## Structure
- `run-all.mjs` — Main runner executing all suites and writing `test/results/latest-results.json`.
- `helpers/testClient.mjs` — HTTP/cookie client, Supabase service-role & anon clients, and deterministic cleanup registry.
- `suites/auth.test.mjs` — **TC01–TC09**: Auth readiness, Google OAuth state & callback checks, ID token validation, `@medcentral.demo` login, onboarding, and logout audit logging.
- `suites/rbacAndDirectory.test.mjs` — **TC10–TC16**: `requireAuth`, `requireRole` onboarding/role isolation, hospitals, doctors, and available slot filtering.
- `suites/patientAndDoctor.test.mjs` — **TC17–TC29**: Patient dashboard, token-wise booking/cancellation, reports, doctor schedules, appointment completion -> `medical_records`, cross-hospital referrals, and timelines.
- `suites/adminAndDatabase.test.mjs` — **TC30–TC39**: Central Admin session/passcode/overview/hospital registration plus PostgreSQL CHECK constraints, partial unique token index, and 10-table RLS checks.

## How to Run
1. Ensure the backend server is running (`cd backend && npm start`).
2. From the project root, run:
   ```bash
   node test/run-all.mjs
   ```
