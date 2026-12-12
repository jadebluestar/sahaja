# Deploying Sahaja (Supabase + Vercel)

Allow about 30 minutes. Replace `YOUR-APP.vercel.app` with your Vercel domain and `YOUR-REF` with your
Supabase project reference throughout.

## 1. Create the Supabase project

1. Go to https://supabase.com/dashboard → **New project**. Region: **Mumbai (ap-south-1)** is closest to Belagavi.
2. Save the database password somewhere safe.
3. From **Project Settings → API**, note the **Project URL**, the **anon / publishable key** (safe for the browser),
   and the **service_role / secret key** (server-side only, never in Vercel or the frontend).

## 2. Apply the database migrations

```bash
npx supabase login
npx supabase link --project-ref YOUR-REF
npx supabase db push            # applies supabase/migrations/* in order
```

This creates every table, RLS policy, grant, workflow function, storage bucket and storage policy, plus the
reference data (Belagavi localities and the service categories). Check it in **Table Editor**: every table
should show "RLS enabled".

> Without the CLI: paste each file in `supabase/migrations/` into the **SQL Editor**, in filename order.

## 3. Configure Authentication

**Authentication → URL Configuration**

- Site URL: `https://YOUR-APP.vercel.app`
- Redirect URLs: `https://YOUR-APP.vercel.app/**` (add `http://localhost:5173/**` for local development)

**Authentication → Providers → Email**: keep **Confirm email** ON. Minimum password length: 8.

**Authentication → Emails (SMTP)**: the built-in mailer is heavily rate-limited and meant for testing only.
For the demo and beyond, add custom SMTP (for example Resend's SMTP: host `smtp.resend.com`, port 465, user
`resend`, password = your Resend API key, sender on a verified domain). Optionally edit the Confirm signup
and Reset password templates to use the Sahaja name.

## 4. Google OAuth (optional)

1. Google Cloud Console → APIs & Services → **OAuth consent screen**: External, app name "Sahaja",
   support email, authorised domain `supabase.co` and your own domain.
2. **Credentials → Create credentials → OAuth client ID** → Web application.
   - Authorised JavaScript origins: `https://YOUR-APP.vercel.app`
   - Authorised redirect URI: **`https://YOUR-REF.supabase.co/auth/v1/callback`** (Supabase's callback, not the app's)
3. Supabase → Authentication → Providers → **Google**: enable it and paste the Client ID and Client Secret.
   The secret lives only in Supabase.
4. In Vercel set `VITE_GOOGLE_AUTH_ENABLED=true` and redeploy. The "Continue with Google" button appears.
   After Google sign-in the browser returns to `/auth/callback`, which must be covered by the Redirect URLs above.

For local development with Google, put the values in `supabase/.env` (git-ignored) as
`SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` / `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, set
`"enabled": true` for google in `supabase/config.jsonc`, and add `http://127.0.0.1:54321/auth/v1/callback`
as a redirect URI in Google Cloud.

## 5. SMS / phone verification (optional)

1. Supabase → Authentication → Providers → **Phone**: enable it and choose an SMS provider (Twilio,
   MessageBird, Vonage or Textlocal). For Indian numbers, check DLT registration requirements with your provider.
2. Set `VITE_PHONE_AUTH_ENABLED=true` in Vercel and redeploy.

Users verify a number from **Account settings**. The app uses `auth.updateUser({ phone })` and
`verifyOtp({ type: 'phone_change' })`; the "Phone verified" badge reads `auth.users.phone_confirmed_at`, which
only Supabase Auth can set. Verified numbers are shared only between the two parties of a live booking.

## 6. Notification emails (optional)

In-app notifications work without this. To also send emails:

```bash
npx supabase functions deploy send-notification-emails
npx supabase secrets set RESEND_API_KEY=re_xxx \
  EMAIL_FROM="Sahaja <notifications@your-verified-domain>" \
  APP_URL=https://YOUR-APP.vercel.app
```

Then set `VITE_EMAIL_DISPATCH_ENABLED=true` in Vercel and redeploy.

How it works: database functions insert a row into `notifications` (`email_status = 'pending'`). After each
action the browser calls the function without waiting for it. The function claims pending rows atomically
(`claim_pending_emails`, service role only), sends them through the provider adapter, and marks each row
`sent`, `failed` or `skipped` (no key configured). Booking operations never wait for email and never fail
because of it. The Resend key stays in Supabase secrets.

## 7. Storage

The migration creates the buckets and policies; you don't need to create them by hand:

| Bucket | Public | Who can read |
| --- | --- | --- |
| `avatars` | yes | everyone (profile photos only) |
| `request-photos` | no | the owner; signed-in users while the request is open; booking parties; admins |
| `credentials` | no | the owner and admins, via 60-second signed URLs |
| `identity-documents` | no | the owner and admins; deleted after review |

Check **Storage → Policies** to confirm the policies are listed.

## 8. Create the first administrator

1. Sign up in the deployed app with the administrator's email and confirm it.
2. Open `supabase/admin/grant_admin.sql`, set the email, and run it in the **SQL Editor**.
3. Sign out and back in. The **Admin console** link appears in the account menu.

There is no admin option in the app or in sign-up, and the admin flag is never read from the browser.

## 9. Deploy the frontend on Vercel

1. Push the repository to GitHub (make sure `.env.local` and `demo-credentials.local.md` are not committed;
   `.gitignore` covers them).
2. Vercel → **Add New Project** → import the repository. The framework preset is Vite; `vercel.json` sets the build.
3. **Environment variables** (Production and Preview):

| Name | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://YOUR-REF.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | anon / publishable key |
| `VITE_SITE_URL` | `https://YOUR-APP.vercel.app` |
| `VITE_GOOGLE_AUTH_ENABLED` | `false` until step 4 is done |
| `VITE_PHONE_AUTH_ENABLED` | `false` until step 5 is done |
| `VITE_EMAIL_DISPATCH_ENABLED` | `false` until step 6 is done |

Never add the service-role key to Vercel. Only `VITE_*` variables reach the browser, and the anon key is
designed to be public; RLS protects the data.

4. Deploy. `vercel.json` rewrites every route to `index.html`, so refreshing `/app/bookings/...` works,
   and it adds basic security headers.

## 10. Seed the demo (optional)

On your own machine:

```bash
SUPABASE_URL=https://YOUR-REF.supabase.co SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... \
DEMO_PASSWORD='choose-a-strong-one-123' npm run seed:demo
```

See `docs/DEMO_GUIDE.md`.

## 11. Test the deployment

- [ ] Sign up → confirmation email arrives → link opens `/auth/callback` → onboarding.
- [ ] Sign out, sign in, refresh a nested route (session persists, no 404).
- [ ] Forgot password → email → `/reset-password` → new password works.
- [ ] Customer: post a request (with a photo), edit it, cancel another.
- [ ] Provider: create a profile, add services, upload a credential, browse and apply, withdraw.
- [ ] Customer: compare applicants → select → provider confirms → customer generates code → provider starts →
      provider marks done → customer confirms → both review.
- [ ] Admin: approve and reject a credential, review an identity check, suspend and reactivate a user, resolve a report.
- [ ] A non-admin visiting `/admin` sees "You don't have access".
- [ ] Mobile: run through the same flow on a phone.

## PWA testing

- **Chrome (desktop or Android):** open the site → DevTools → Application → Manifest (no errors) and Service
  Workers (activated). An "Install Sahaja" prompt appears in the app; the browser menu also offers *Install app*.
- **Lighthouse:** run the PWA / Best Practices audits on the production URL (PWA requires HTTPS, which Vercel provides).
- **iPhone (Safari):** Share → **Add to Home Screen**. iOS has no automatic install prompt.
- **Offline:** DevTools → Network → Offline, then reload. The app shell loads and a banner explains that bookings and
  account actions need a connection. API, auth and storage responses are never cached; only static assets are.
