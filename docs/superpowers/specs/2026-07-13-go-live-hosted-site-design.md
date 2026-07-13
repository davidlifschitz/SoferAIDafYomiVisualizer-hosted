# Go-Live Hosted Site Design

> Continues the approved product in `2026-06-24-hosted-vercel-site-design.md`. Does not redesign stack, schema, or product scope. Closes the remaining gap between a complete codebase and a working online deployment.

## Problem

Application features (Tasks 1–11) are implemented and committed. Vercel is linked and preview deploys exist, but the live preview currently reports **“Could not reach Supabase”**, auth controls are disabled, and production is **not live**. Fixture demos work; authenticated live analysis does not.

## Goal

Make the hosted site operationally ready:

1. The deployed app clearly reflects live-ready product state (not “submissions still disabled”).
2. Operators can see which external services are configured without exposing secrets.
3. Auth/billing URLs work on preview and production hosts.
4. Missing credentials fail with actionable errors instead of opaque 500s.
5. A runbook lists every external account action still required from a human.
6. Production promotion remains gated on explicit user approval.

## Non-Goals

- Replacing Supabase, Stripe, Sofer, Browserless, Turnstile, or Vercel Workflows
- Creating third-party accounts or API keys inside the agent environment
- Promoting to production without explicit approval
- Redesigning marketing/landing UI (dashboard remains the first screen)

## Current Evidence

- Vercel project `sofer-aid-af-yomi-visualizer-hosted` exists and is Git-linked
- Latest production deployment was canceled; `live: false`
- A READY preview returns login with Supabase unreachable
- Dashboard copy still claims live submissions are not wired
- Dashboard lists fixture demos only; does not list the signed-in user’s analyses

## Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│ Vercel (Next.js App Router + Workflows)                     │
│  /api/health  → readiness probe (no secrets)                │
│  dashboard    → live analyses + fixtures fallback           │
│  admin        → service status panel via /api/health        │
└───────────────┬─────────────────────┬───────────────────────┘
                │                     │
        Supabase Auth/DB/Storage   Stripe / Sofer / Browserless / Turnstile
```

Readiness is a pure configuration probe. It never calls paid APIs. It only checks whether required env vars are present and whether Supabase auth health responds.

## Parallel Workstreams (independent file ownership)

| ID | Workstream | Owns | Must not touch |
|----|------------|------|----------------|
| A | Live dashboard | `app/page.tsx`, `lib/analysis/dashboard.ts`, `tests/analysis/dashboard.test.ts` | admin, health, stripe, docs |
| B | Health readiness | `lib/config/readiness.ts`, `app/api/health/route.ts`, `tests/config/readiness.test.ts` | dashboard, admin UI, docs |
| C | Billing host URLs | `lib/billing/urls.ts`, `lib/services/stripe.ts`, `tests/billing/urls.test.ts` | dashboard, health, admin |
| D | Admin service status | `components/service-status.tsx`, `app/admin/page.tsx`, `tests/components/service-status.test.tsx` | readiness lib (fetch `/api/health` only) |
| E | Go-live runbook + verify script | `docs/runbooks/go-live.md`, `scripts/verify-go-live.mjs` | application runtime code |

Shared contract for `/api/health` JSON (owned by B, consumed by D and E):

```ts
type HealthResponse = {
  ok: boolean;
  app: { envConfigured: boolean };
  supabase: { configured: boolean; reachable: boolean; local: boolean };
  turnstile: { configured: boolean };
  sofer: { configured: boolean };
  browserless: { configured: boolean };
  stripe: {
    configured: boolean;
    prices: { pack5: boolean; pack20: boolean; sub10: boolean };
  };
};
```

`ok` is true only when Supabase is configured and reachable and Turnstile, Sofer, Browserless, and Stripe (key + all three prices + webhook secret) are configured.

## External Actions (human-only)

These remain outside agent automation and are documented in the runbook:

1. Hosted Supabase project + `db push` / migration apply
2. Supabase Auth redirect URLs for `*.vercel.app` and production domain
3. Google OAuth client for Supabase
4. Vercel env vars for preview and production
5. Cloudflare Turnstile site for the deployment hostnames
6. Stripe products/prices + webhook endpoint
7. Sofer API key and Browserless token
8. Explicit approval before production promotion

## Success Criteria

- Preview (or local with hosted env) returns `/api/health` with structured service flags
- Signed-in dashboard shows user analyses when present; fixtures remain secondary
- Stale “submissions still disabled” copy is removed
- Admin page shows service configuration status
- Stripe checkout/portal success/cancel URLs use the active request origin when available
- `npm run verify:go-live` exits non-zero when required env vars are missing
- Runbook lists exact human steps with env var names matching `.env.example`
- Unit tests for A–D pass; no secrets committed
- Production deploy is prepared but not promoted without approval

## Testing Strategy

- Vitest for readiness, dashboard listing helpers, billing URL resolution, service-status rendering
- Manual verification against a READY Vercel preview after env configuration
- Do not call live Sofer/Browserless/Stripe in automated tests
