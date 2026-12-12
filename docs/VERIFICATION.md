# Verification in Sahaja

Sahaja uses layered checks, inspired by the general safety principles of established service and delivery
marketplaces. It does not reproduce any company's private procedures. Each check has its own status and its own
badge, and the app never calls anyone "fully verified".

| Level | Check | Source of truth | Badge text |
| --- | --- | --- | --- |
| 1 | Email | `auth.users.email_confirmed_at` (Supabase Auth link) | Email verified |
| 1 | Phone | `auth.users.phone_confirmed_at` (Supabase Auth SMS OTP) | Phone verified |
| 2 | Identity | `verification_checks` (latest row) | Identity check approved (manual review) / Identity check approved |
| 3 | Skills | `credentials`, reviewed one by one, per service | *n* skill credentials reviewed |
| 4 | Work history | completed `bookings`, `reviews`, repeat customers | *n* completed bookings, ratings, repeat customers |

Every badge carries a one-line explanation of exactly what was checked (see
`src/components/domain/TrustBadges.tsx`). Identity badges state that they are not a criminal background check.

## Category gating

`service_categories.requires_credential` and `requires_identity` are enforced inside `apply_to_request`:

- Electrician, Plumber, Appliance repair: an approved, unexpired credential **for that service** is required.
- Driver for a day: an approved licence credential **and** an approved identity check are required.

Approving one credential never approves other services.

## Statuses

`pending`, `approved`, `rejected`, `expired`. A credential past its `expires_on` date is shown as expired and no
longer counts for gating. Manual identity approvals expire after 2 years.

## Identity: the manual review path (active now)

1. The user enters their legal name, a document type (PAN, Voter ID, driving licence or passport — never
   Aadhaar), the last 4 characters of the number, and uploads the document to the private
   `identity-documents` bucket.
2. `submit_identity_check` records `method = 'manual_review'`, `provider = 'sahaja_manual'`.
3. An admin opens the document through a 60-second signed URL, approves or rejects it (a rejection needs a
   reason), and the decision is audited. **The uploaded file is deleted after the decision.**
4. The badge reads "Identity check approved (manual review)".

## Plugging in a third-party KYC vendor (not active)

No vendor is selected or configured, and the app does not pretend one is. The integration is isolated:

- Frontend: `src/services/verification/` — `IdentityVerificationProvider` interface, `manual.ts` (active) and
  `thirdParty.ts` (`configured: false`). `getIdentityProvider()` chooses the vendor only when it is configured.
- Server: add an Edge Function (for example `identity-verification`) with two routes:
  - `POST /start` — authenticated; creates a vendor session using credentials held in `supabase secrets`;
    returns the vendor's hosted-flow URL.
  - `POST /webhook` — verifies the vendor's signature; using the service role, inserts or updates
    `verification_checks` with `method = 'third_party'`, `provider = '<vendor>'`,
    `provider_reference = '<vendor reference>'`, `status`, `reviewed_at`, `expires_at`.
- Store only the outcome and the reference. Do not store raw ID numbers, Aadhaar data or images, and do not log
  request or response bodies.
- Choose a vendor that is compliant for Indian identity verification, with a legal review of consent text and
  data handling (DPDP Act 2023; Aadhaar Act restrictions if offline Aadhaar XML or e-KYC is used).

## SMS OTP

Supabase Auth's phone provider is the SMS integration (see DEPLOYMENT.md §5). Nothing about phone verification is
simulated: without a provider the UI says it is not enabled and the badge stays "not verified".
