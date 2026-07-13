# Go-Live Runbook

This runbook prepares the hosted Vercel deployment for launch. Production
promotion is intentionally out of scope until explicit approval is given.

Before deploying, verify the local environment shape without printing secrets:

```bash
node scripts/verify-go-live.mjs
```

The script optionally reads `.env.local`, reports only variable names, and exits
non-zero when any required value is missing.

## 1. Provision hosted Supabase and apply migrations

1. Create or select the hosted Supabase project for the Vercel site.
2. Confirm the hosted database has the same extensions and settings expected by
   the application migrations.
3. Apply all repository migrations to the hosted project.
4. Confirm RLS remains enabled on exposed tables after migrations complete.
5. Record the hosted project API URL and keys for the Vercel environment setup.

## 2. Configure Vercel environment variables

Add the following variables in Vercel for the preview environment first. Use the
same names as `.env.example`; do not paste values into tickets, chat, or logs.

Required application and Supabase variables:

- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` **or** `NEXT_PUBLIC_SUPABASE_ANON_KEY` (one is enough)
- `SUPABASE_SECRET_KEY` **or** `SUPABASE_SERVICE_ROLE_KEY` (one is enough)

Required Turnstile variables:

- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
- `TURNSTILE_SECRET_KEY`

Required Sofer and Browserless variables:

- `SOFER_API_KEY`
- `BROWSERLESS_API_TOKEN`

Required Stripe variables:

- `STRIPE_RESTRICTED_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_PRICE_PACK_5`
- `STRIPE_PRICE_PACK_20`
- `STRIPE_PRICE_SUB_10`

Run `node scripts/verify-go-live.mjs` locally against the same variable set, or
against a `.env.local` file containing the preview values, before continuing.

## 3. Configure Supabase Auth redirect URLs

In Supabase Auth URL settings, add redirect URLs for every Vercel host that will
send users through authentication:

1. Preview deployment host, including `/auth/callback`.
2. Production domain, including `/auth/callback`.
3. Any stable Vercel project alias used for acceptance testing, including
   `/auth/callback`.

Keep the site URL aligned with the active `NEXT_PUBLIC_APP_URL` for the target
environment.

## 4. Enable Google OAuth in Supabase

1. Configure the Google OAuth provider in Supabase Auth.
2. Add the Supabase callback URL shown in the provider settings to the Google
   Cloud OAuth client.
3. Verify the OAuth client allows the Vercel preview and production origins that
   will initiate sign-in.
4. Save the Google client ID and secret only in Supabase; do not commit them.

## 5. Configure Turnstile hostnames

1. In Cloudflare Turnstile, add the Vercel preview hostname used for acceptance
   testing.
2. Add the production domain that will be promoted after approval.
3. Confirm `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` in Vercel
   belong to the Turnstile widget configured with those hostnames.

## 6. Configure Stripe products, prices, and webhook

1. Create or confirm Stripe products for the 5-pack, 20-pack, and subscription
   offering.
2. Set the corresponding Vercel variables:
   - `STRIPE_PRICE_PACK_5`
   - `STRIPE_PRICE_PACK_20`
   - `STRIPE_PRICE_SUB_10`
3. Create a restricted Stripe API key with only the permissions required by the
   application and set it as `STRIPE_RESTRICTED_KEY`.
4. Create a Stripe webhook endpoint pointing to:

   ```text
   https://<vercel-host>/api/stripe/webhook
   ```

5. Set the webhook signing secret as `STRIPE_WEBHOOK_SECRET`.

## 7. Configure Sofer and Browserless keys

1. Obtain the launch Sofer API key and set `SOFER_API_KEY` in Vercel.
2. Obtain the launch Browserless API token and set `BROWSERLESS_API_TOKEN` in
   Vercel.
3. Keep both values out of logs and local committed files.

## 8. Deploy preview and verify health

1. Trigger a Vercel preview deployment from the go-live branch.
2. Open the preview deployment URL.
3. Poll the health endpoint until it returns `ok: true`:

   ```bash
   curl -s https://<preview-host>/api/health
   ```

4. Investigate any response that does not include `ok: true` before continuing.

## 9. Manual smoke test

Run smoke testing against the preview deployment:

1. Magic link sign-in:
   - Request a magic link for a test email address.
   - Confirm the email arrives through the configured hosted email path.
   - Complete sign-in and land back on the preview host through `/auth/callback`.
2. Google OAuth:
   - Sign in with a permitted Google account.
   - Confirm callback and session state on the preview host.
3. Library fixtures:
   - If auth is temporarily unavailable, open `/library` for fixture demos and
     verify the public library flow without promoting the build.
4. Stripe smoke:
   - Confirm checkout starts with the configured price IDs.
   - Confirm webhook delivery reaches `/api/stripe/webhook`.
5. Health:
   - Re-check `/api/health` and confirm `ok: true` after smoke testing.

## 10. STOP before production promotion

Do not promote to production, change production domains, or deploy production
credentials until the user gives explicit production approval.
