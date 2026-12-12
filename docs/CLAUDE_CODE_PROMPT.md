# Claude Code master prompt — build Sahaja

You are a senior full-stack engineer and product designer. Build a polished, production-minded **prototype** for Sahaja, a hyperlocal two-sided services and skills marketplace for Belagavi, India.

## Product definition
Sahaja is not a labour-only hiring app. It connects people and local businesses that need a specific service with nearby people who have relevant skills and availability. Examples:
- Home services: cleaning, organising, gardening, painting assistance, moving help.
- Skilled trades: electricians, plumbers, carpenters, appliance repair (credential-gated).
- Learning: school tutoring, language practice, short coaching, skit/presentation preparation.
- Errands: grocery pickup, queue assistance, basic phone/computer help.
- Business: bakery, shop, hotel and event short-shift support.
- Transport: driver-on-demand only after licence, vehicle and insurance verification.

Do not promise every task can be safely or legally offered. Exclude medical care, medication administration, intimate personal care, emergency response, hazardous construction and regulated work from the MVP.

## Users and dashboards
1. **Customer dashboard**: post a service request; browse providers; filter by category, skills, distance, availability, rating and credential status; view profile and work samples; compare candidates; shortlist; send booking request; confirm scope, price, timing and cancellation terms; track status; review after completion.
2. **Provider dashboard**: create skill-based profile; list multiple services; add experience, portfolio and certificates; set service radius, availability and indicative pricing; discover nearby requests; apply/decline; track confirmed bookings; complete start/end check-in; view work history and reviews.
3. **Super-admin dashboard**: review user verification statuses, category-specific credentials, reported listings, disputes, suspicious behaviour, job completion and audit events. Admin routes must be protected by server-side role authorization in production.

A user may switch between customer and provider modes from one account. Super-admin is a separate privileged role and must never be available through a public role selector in production.

## Core workflow
- Customer creates structured request: title, category, description, task scope, photos optional, location area (not exact home address publicly), date/time, duration, budget type (fixed/hourly/quote), budget, required skill, credential requirement, safety notes, preferred provider attributes.
- Matching uses explicit filters first: category, radius, availability, skill/credential status. Do not use opaque AI ranking.
- Providers apply with a short message and proposed price/availability.
- Customer compares candidates using relevant skills, verified credential type, completed jobs, reviews, distance and response time.
- Customer selects a provider. Both sides see the agreed scope and price.
- Start code and completion confirmation are recorded. A code confirms check-in only; it does not prove quality or safety.
- Both sides can review and report. Provide a human support path.
- Payment integration is not live in the prototype. Show an honest payment status such as “To be settled” or “Demo ledger”, never “Paid” unless gateway confirms it.

## Trust and verification model
Show separate labels:
- Phone confirmed
- Identity check status (not the underlying ID number/document)
- Address or business check status, where appropriate
- Skill credential reviewed (specific category only)
- Work history and two-sided reviews

Never use a single generic “100% safe” badge. Never store Aadhaar images or raw Aadhaar numbers. Use an authorised KYC provider and retain only provider reference, verification status and timestamp where legally appropriate. Identity verification does not equal police/background verification or skill qualification.

For higher-risk categories (electrical, plumbing, driving, appliance repair), require appropriate category-specific evidence and manual review before listing. Do not let an unverified person accept those tasks.

Family check-in is optional, explicit opt-in, and limited to start/end status alerts. Do not implement continuous location sharing by default.

## Design direction
Create a very clean, calm, editorial interface:
- White/off-white background, pale blush pink as a restrained accent, dark charcoal text.
- No gradients, glassmorphism, neon, heavy shadows, floating blobs, AI-looking backgrounds or excessive rounded cards.
- Use a legible neutral sans-serif such as Inter, DM Sans or system sans. Use one restrained serif only for occasional editorial headings if it improves the design.
- Generous whitespace, thin borders, clear hierarchy, small radius (4–8px), consistent spacing.
- Mobile-first responsive PWA, but desktop dashboards should feel like a proper web application.
- Accessibility: keyboard navigation, visible focus, semantic labels, adequate contrast, reduced motion.
- Use real icons from Lucide, not emoji as navigation icons.
- The brand should be easy to rename; use “Sahaja” as a temporary working name and keep name/logo in one config.

## Technology
- Frontend: React, Vite, TypeScript, Tailwind CSS.
- Backend: Python FastAPI.
- Database: PostgreSQL + PostGIS for production; SQLite local fallback for development.
- Authentication: Supabase Auth phone/email OTP, server-side JWT validation and role claims.
- Maps: Leaflet + OpenStreetMap; request location permission only when needed.
- PWA: manifest, service worker, installability, offline fallback for saved profiles/requests; never queue sensitive actions without clear status.
- Realtime: optional Supabase Realtime for booking status.
- Tests: pytest for backend, Vitest/React Testing Library for frontend.

## Required pages
- Public landing page with category discovery and clear value proposition.
- Sign-in / registration / OTP verification.
- Mode chooser: Find a service / Offer a service.
- Customer home, create request, candidate comparison, booking detail, history.
- Provider home, profile editor, credential upload/status, request feed, application detail, work history.
- Super-admin dashboard, verification queue, reports/disputes, category controls, audit log.
- Help, safety and policies pages.

## Data model
Create migrations and SQLAlchemy models for:
users, user_roles, provider_profiles, service_categories, provider_services, credentials, service_requests, applications, bookings, checkins, reviews, reports, conversations/messages (optional), payment_ledger, audit_events, notification_preferences.

Use UUIDs, created_at/updated_at, soft deletion where needed, indexes for category/status/created_at and geospatial search. Avoid collecting unnecessary personal data.

## API requirements
Implement typed request/response schemas, validation, pagination, consistent errors and OpenAPI docs:
- auth/profile endpoints
- provider profile and services CRUD
- credential submission and admin review
- service request CRUD/search
- application create/withdraw
- booking select/cancel/status
- check-in start/complete
- reviews and reports
- admin moderation and audit endpoints

Use transaction-safe booking selection so only one provider can be assigned to a request. Add tests for race conditions, role permissions, validation and status transitions.

## Quality requirements
- Do not leave dead buttons or fake interactions.
- Use realistic sample data clearly marked as demo.
- No fabricated survey statistics, market-size claims, user counts or testimonials.
- No fake live map pins or fake exact distances. If location data is demo, label it.
- Include `.env.example`, setup instructions, database migrations, seed script and tests.
- Add rate limiting and abuse protection notes for auth and job creation.
- Keep secrets out of source control.
- Explain what is actually implemented versus future integrations.

## Deliverables
Build the complete repository, run frontend build and backend tests, fix errors, and produce:
1. responsive PWA frontend;
2. FastAPI backend;
3. database schema/migrations and seed data;
4. `.env.example`;
5. README with exact commands;
6. test suite;
7. architecture and API docs.

Start by inspecting the existing repository. Preserve working code and do not overwrite unrelated files. Implement in small, testable steps. Before declaring completion, run the build and tests and report exact results.
