# Security model

## Principles

1. **The browser is untrusted.** It holds only the anon/publishable key. Roles, prices, statuses and
   verification results are never accepted from it.
2. **RLS is enabled on every table**, and table privileges are granted explicitly. Column-level grants keep
   users from writing `account_status`, `is_demo`, any `status`, review or verification fields, even on their own rows.
3. **Every sensitive transition runs in a trusted function** (`SECURITY DEFINER`, empty `search_path`). Each one
   re-checks `auth.uid()`, ownership, account status and current state, and locks rows where races matter.

## Who can do what

| Data | Read | Write |
| --- | --- | --- |
| `profiles` | signed-in users (public fields) | owner: name, area, bio, photo, mode, onboarded |
| `user_roles` | own row; admins | nobody from the client (SQL bootstrap only) |
| `service_categories` | everyone (active ones); admins see inactive | admins (audited by trigger) |
| `provider_profiles`, `provider_services` | signed-in users | owner |
| `credentials` | owner, admins (`credential_summaries` view for others: no file path, rejected hidden) | owner inserts (always `pending`); admins review via `admin_review_credential` |
| `verification_checks` | owner, admins | `submit_identity_check`; admins via `admin_review_identity` |
| `service_requests` | owner; anyone signed in while `open`; applicants and booking parties; admins | owner while `draft` / `open` (status limited to draft/open); `cancel_request` |
| `applications` | applicant, request owner, admins | `apply_to_request`, `withdraw_application`, `select_application` |
| `bookings` | the two parties, admins | workflow functions only |
| `booking_codes` | **nobody** (no policies, no grants) | workflow functions only; bcrypt hashes |
| `reviews` | signed-in users | `submit_review` (completed bookings, parties only, once) |
| `notifications` | owner | owner may mark read / delete; created by functions |
| `reports` | reporter, admins | reporter inserts; admins update via `admin_update_report` |
| `audit_events` | admins | functions and triggers only |

## Booking codes

- 6-digit code from `gen_random_bytes`, stored only as a bcrypt hash (`crypt` with `gen_salt('bf')`).
- Issued only by the customer, only while the booking is `confirmed`; re-issuing revokes the previous code.
- Expires after 12 hours, single use, revoked after 5 wrong attempts. Failed attempts are recorded even though
  the call returns an error result.
- Completion uses an authenticated customer confirmation (`confirm_completion`), as the brief allows.

## Concurrency and integrity

- `select_application` locks the request row; a partial unique index (`bookings_one_active_per_request`) makes a
  second live booking for one request impossible.
- `unique (request_id, provider_id)` prevents applying twice; `apply_to_request` refuses the caller's own requests.
- `unique (booking_id, reviewer_id)` and party checks prevent duplicate or third-party reviews.

## Files

Private buckets with per-folder policies (`<uid>/...`). Documents are opened with 60-second signed URLs (request photos use 10-minute URLs) created
on click; URLs are never stored. Identity documents are deleted after the review decision, and only the
outcome is kept. Never upload Aadhaar: the UI and `submit_identity_check` accept only PAN, Voter ID,
driving licence and passport, plus the last 4 characters of the number.

## Secrets

| Secret | Where it lives |
| --- | --- |
| Supabase service-role key | your machine (seed script), Supabase Edge Function runtime |
| Google OAuth client secret | Supabase Auth provider settings |
| Resend API key | `supabase secrets` |
| SMS provider keys | Supabase Auth provider settings |
| KYC vendor keys (future) | `supabase secrets` |

None of these may appear in a `VITE_*` variable or in the repository. `.env*` files (except `.env.example`)
and `*.local.md` are git-ignored.

## Admin bootstrap

See `supabase/admin/grant_admin.sql`. Admin status is read through RLS (`is_admin()`), and the route guard
only hides UI: every admin action is enforced again in the database by `_require_admin()`.

## Before a public launch

- Legal review of the privacy policy and terms (DPDP Act 2023).
- Custom SMTP with SPF/DKIM; enable Supabase Auth CAPTCHA and review rate limits.
- Leaked-password protection and MFA for admin accounts.
- A retention policy for notifications and audit events.
- A third-party penetration test.
