# Sahaja — Local services. Verified skills. Nearby people.

Sahaja is a hyperlocal services and skills marketplace, piloting in **Belagavi, Karnataka**.
Households and small businesses post service requests; nearby providers apply; the customer compares
applicants and chooses one; both parties confirm, complete the work with a one-time start code, and review
each other.

**POST → COMPARE → CONFIRM → COMPLETE**

There are three separate consoles:

- **Customer console** (`/app/customer`): post requests, compare applicants, book.
- **Provider console** (`/app/provider`): providers verify their identity at registration (live ID photo + live
  selfie with a liveness check) before they can set up a profile or apply for work.
- **Admin console** (`/admin`, own login at `/admin/login`): verification queue, moderation, categories, audit.

Each account is exactly one type (customer or provider), chosen at sign-up and fixed. Administrators are a
separate, privileged role that can only be granted server-side. The UI is available in English, Kannada and Marathi.

---

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, Tailwind CSS v4, Lucide icons, React Hook Form + Zod, TanStack Query |
| Backend | Supabase: Postgres, Auth, Storage, Row Level Security, Realtime (notification bell only), one Edge Function (email) |
| Hosting | Vercel (static SPA) + Supabase |
| PWA | `vite-plugin-pwa` (Workbox): manifest, service worker, offline page, install prompt |

There is no separate backend server. Every sensitive state change runs inside a `SECURITY DEFINER`
Postgres function that re-checks the caller, ownership and current state.

## Repository layout

```
src/
  api/                 data access (Supabase queries and RPC calls) — no UI code
  auth/                AuthProvider, route guards
  components/          ui/ primitives, layout/, domain/ (trust badges, request card, dialogs)
  hooks/               reference data, provider matching, realtime notifications
  lib/                 env, supabase client, generated DB types, validation (Zod), formatting
  pages/               public/, auth/, app/ (shared), customer/, provider/, admin/
  services/verification/  identity-verification provider adapter (manual review + third-party stub)
  test/                unit tests (Vitest + Testing Library)
supabase/
  migrations/          schema, RLS + grants, workflow functions, storage, reference data
  functions/           send-notification-emails (Resend adapter)
  admin/grant_admin.sql  first-administrator bootstrap
scripts/seed-demo.mjs  creates labelled demo accounts and demo content
tests/integration/     tests against a real Supabase stack (RLS, workflow, storage)
docs/                  deployment, security, verification, demo guide
legacy/                the original FastAPI/single-file starter (kept for reference, unused)
```

## Run locally

Requirements: Node 22+, Docker.

```bash
npm install
npm run db:start               # local Supabase (Postgres, Auth, Storage, Realtime, Mailpit)
npx supabase status            # shows API URL, anon key, service-role key, Mailpit URL
cp .env.example .env.local     # set VITE_SUPABASE_URL=http://127.0.0.1:54321 and VITE_SUPABASE_ANON_KEY
npm run dev                    # http://localhost:5173
```

Confirmation and password-reset emails are captured by Mailpit at http://127.0.0.1:54324 when running locally.

Demo data (optional):

```bash
# add SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY and DEMO_PASSWORD to .env.local
npm run seed:demo              # or: npm run seed:demo -- --reset
```

See [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) for the judges' walkthrough.

## Quality checks

```bash
npm run typecheck              # TypeScript, no emit
npm test                       # unit tests (validation, formatting, trust badges, route guards, location/distance)
npm run test:integration       # needs `npm run db:start`; creates its own test users
npm run build                  # production build + service worker
```

The integration suite exercises the real database as real users: anonymous access, role escalation
attempts, protected profile columns, request → application → selection → booking, start-code
hashing/attempt limits, completion, reviews, cancellation and re-opening, credential gating for regulated
services, private storage buckets and signed URLs, manual identity review, suspension and reports.

## Integration status

| Integration | Status |
| --- | --- |
| Email + password auth, email confirmation, password reset | **Working** (Supabase Auth). Uses Supabase's built-in mailer until you configure custom SMTP. |
| Google OAuth | **Prepared.** Requires a Google Cloud OAuth client and enabling the provider in Supabase, then `VITE_GOOGLE_AUTH_ENABLED=true`. See docs/DEPLOYMENT.md. |
| Phone OTP (SMS) | **Prepared.** Requires an SMS provider in Supabase Auth, then `VITE_PHONE_AUTH_ENABLED=true`. Until then the UI says phone verification is not enabled. |
| Application notification emails | **Prepared.** Edge Function + Resend adapter. Without `RESEND_API_KEY` emails are marked `skipped` and the app says email is not being delivered. In-app notifications always work. |
| Identity verification (third-party KYC) | **Not connected.** Adapter interface only; no vendor selected. Manual admin review works and is labelled as manual review. |
| Provider distance | **Working (approximate).** Browser geolocation for the customer (rounded to ~100 m, kept in the browser session only, never stored); provider work location stored rounded in `provider_locations` and never readable by customers. Straight-line distance computed in the database; no maps or road distance. Needs migration `20261212000007`. |
| Payments | **Not integrated by design.** Price is agreed in-app; payment is arranged directly between parties during the pilot. |

## Documentation

- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Supabase project, migrations, auth, Google OAuth, email, SMS, storage, Vercel, PWA testing
- [docs/SECURITY.md](docs/SECURITY.md) — RLS model, trusted functions, admin bootstrap, secrets
- [docs/VERIFICATION.md](docs/VERIFICATION.md) — the four verification levels and how to plug in a KYC vendor
- [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) — demo accounts and a five-minute walkthrough
