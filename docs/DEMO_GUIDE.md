# Demo guide

The demo data is **clearly labelled**: every demo profile is named "… (Demo)", has `is_demo = true` and shows a
"Demo" badge, and every demo request is marked as demo content. Demo emails use `@example.com`, which cannot
receive mail. Demo providers get a **demo face-check approval** (labelled `demo_face_matcher`) so they can apply;
no completed jobs or reviews are seeded. The electrician's credential
is left **pending** so you can approve it live.

## Seeding

```bash
npm run db:start && npx supabase db reset       # local stack; or use a hosted project
DEMO_PASSWORD='pick-a-long-password-123' npm run seed:demo          # reads .env.local for URL / keys
DEMO_PASSWORD='…' npm run seed:demo -- --reset                      # wipe and recreate demo accounts
```

`SUPABASE_SERVICE_ROLE_KEY` must be set in your shell or in `.env.local` (git-ignored); locally,
`npx supabase status` prints it. The script writes the account list to `demo-credentials.local.md` (git-ignored,
mode 600). **The password is never written to disk or committed**: it is whatever you passed in `DEMO_PASSWORD`.

## Accounts

| Account | Role in the story |
| --- | --- |
| `sahaja.admin.demo@example.com` | Super admin (granted by the seed script, server-side). Signs in at **`/admin/login`** |
| `asha.homeowner.demo@example.com` | Customer: needs a switchboard fixed |
| `shree.bakery.demo@example.com` | Customer: small bakery needing counter help |
| `meera.parent.demo@example.com` | Customer: maths tuition for her child (already booked Priya) |
| `ramesh.electrician.demo@example.com` | Provider: electrician, credential awaiting review |
| `priya.tutor.demo@example.com` | Provider: tutor |
| `kiran.helper.demo@example.com` | Provider: shop and moving helper |

Demo providers also get a **fixed demo work location** (`provider_locations.source = 'demo'`, the same every
run, near Angol, Tilakwadi and Vadgaon) so customers see approximate distances. It needs migration
`20261212000007_provider_locations.sql`; the seed skips it with a warning if that migration is missing.

Three separate consoles: customers land in `/app/customer`, providers in `/app/provider`, admins in `/admin`.
Each account is one type only; a customer can never open the provider console and vice versa.

## A 7-minute walkthrough

0. **New provider sign-up** (optional, best on a phone or laptop with a camera): *Create account* → *Offer my skills*
   → onboarding → **Verify your identity**: details → live photo of an ID card → live selfie with head-turn prompts →
   approved by the demo matcher. The admin sees it under *Identity checks → Auto-decided* with both photos and can
   confirm or overturn it. Switch the language (English / ಕನ್ನಡ / मराठी) from the header at any point.
1. **Homepage**: five slides (household help, repairs, learning, business, everyday help); each button opens the
   matching service group on *Services*.
   **Asha → Find providers → Use my current location**: results sort nearest first with "Approximately X km away"
   (straight-line, not road distance). Decline the browser prompt to see the fallback to choosing an area.
2. **Asha** (customer) → *Post a request* → fill in the form → review screen → publish. *My requests* also lists
   her seeded switchboard request.
3. **Ramesh** (provider console) → *Nearby requests* → open the electrician request → *Apply* is blocked: an approved
   electrician credential is required.
4. **Admin** → *Credential review* → open the PDF (signed URL, expires in 60 s) → **Approve**. *Audit log* shows the decision.
5. **Ramesh** now applies (price, availability, message). Priya and Kiran have already applied to Shree's bakery
   request.
6. **Shree** → *Compare applicants*: sort by price, distance or experience (no hidden ranking) → **Select**.
   The other applicants are told they weren't selected.
7. **Kiran** confirms the booking. **Shree** generates the start code on arrival → Kiran enters it → *Mark done* →
   Shree confirms → both leave reviews. Kiran's *Work history* now shows a real completed booking.
8. **Meera ↔ Priya**: an already-confirmed booking. Show the provider cancelling with a reason, and the request reopening.
9. **Non-admin** at `/admin/login` → signed straight back out: "This login is for Sahaja administrators only".

## Face verification mode

The server setting `app_config.face_verification_mode` controls what happens when a provider submits their photos:

```sql
update public.app_config set value = 'manual'    where key = 'face_verification_mode';  -- an admin reviews every check
update public.app_config set value = 'demo_auto' where key = 'face_verification_mode';  -- demo matcher decides (default)
```

The demo matcher does **not** compare faces: it approves when the in-browser liveness prompts detected movement
and both photos were uploaded. Before real users, switch to `manual` or connect a vendor
(see `src/services/verification/vendor.ts`).

## Removing demo data

`npm run seed:demo -- --reset` recreates the accounts. To delete them, remove the `@example.com` demo users in
Supabase → Authentication → Users; their profiles, requests and bookings cascade.
