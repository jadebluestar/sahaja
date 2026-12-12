# Sahaja — Local services, verified people

A runnable starter for a hyperlocal, two-sided services marketplace. It supports:
- customers posting one-time or short-duration service requests;
- providers listing skills, experience and credentials;
- nearby discovery and applications;
- separate customer, provider and super-admin views;
- job status tracking and demo verification states.

This is a **prototype starter**, not a production marketplace. Identity checks, payments, WhatsApp messaging, SMS OTP, background checks, insurance and legal compliance are intentionally represented as integration points rather than falsely claimed as live services.

## Stack
- Frontend: React + Vite + TypeScript + Tailwind CSS + PWA manifest
- Backend: FastAPI + SQLAlchemy
- Local database: SQLite by default; PostgreSQL supported through `DATABASE_URL`
- Maps: Leaflet can be added after the core workflow; this starter uses distance/radius fields and does not fake GPS accuracy.

## Run locally

### 1. Backend
```bash
cd backend
python -m venv .venv
# Linux/macOS:
source .venv/bin/activate
# Windows:
# .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
API docs: http://127.0.0.1:8000/docs

The backend creates a local SQLite database and seeds demo jobs on first run.

### 2. Frontend
In another terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the URL printed by Vite (usually http://localhost:5173).

The frontend calls `http://127.0.0.1:8000`. Set `VITE_API_URL` in `frontend/.env` if needed.

## Demo accounts / roles
The starter uses a demo role selector rather than real authentication:
- Customer: post requests and review providers
- Provider: browse requests and apply
- Super admin: inspect users/jobs and verification queue

Do not deploy publicly with demo role switching. Replace it with Supabase Auth or another secure identity provider and enforce role checks on the backend.

## Suggested production integrations
1. Supabase Auth + PostgreSQL/PostGIS
2. Phone OTP through a compliant provider
3. Identity verification through an authorised KYC vendor; store only verification outcome and provider reference, not Aadhaar images or raw identity numbers
4. WhatsApp Cloud API for opt-in job posting/notifications, with webhook signature verification and consent
5. Payment gateway with escrow/marketplace support and reconciliation
6. Maps/geocoding with explicit location consent
7. Human support, complaints, incident response and audit logging

## Important safety boundaries
- Start with adults 18+.
- Do not list nursing, medication administration, intimate personal care, hazardous construction or regulated professional work in the MVP.
- Electrical, plumbing, driving and other higher-risk services require category-specific credential checks and operational safeguards.
- Do not describe an ID-verified account as "safe" or "background checked" unless that exact check has actually been performed.
- Do not expose a private home address before a provider is selected.
- Family check-ins must be opt-in and must not expose a worker's live location continuously.
- A one-time start code confirms a handoff, not the quality or safety of a job.
- Have a human complaint route and a clear cancellation/refund process.

## Product scope
Sahaja is not a labour-only app. It is a local services and skills marketplace:
- Home: cleaning, organising, gardening, painting assistance, moving help
- Skilled services: electrician, plumber, carpenter, appliance repair (credential-gated)
- Learning: tutoring, language practice, short coaching and event preparation
- Errands: grocery pickup, queue assistance, basic phone/computer help
- Business: temporary bakery/shop/hotel/event support
- Transport: driver-on-demand only after licence, vehicle and insurance checks

A request is a structured service brief with task scope, timing, location area, budget, required skills, safety flags and preferred provider type.

## Current limitations
- Local demo role switching is not authentication.
- "Verification" is a status field, not a real identity check.
- No live payments, chat, WhatsApp, SMS or push notifications.
- Distance is illustrative unless geocoding and user permission are integrated.
- Admin view is a prototype and must be protected before deployment.
