# Go-Live Hosted Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Parallel execution:** Tasks A–E have disjoint file ownership and MUST run in isolated git worktrees/branches in parallel. Do not edit files outside the owned set. After all land, the integrator merges branches and adds the single `package.json` script entry.

**Goal:** Close the gap between the completed app codebase and a working online deployment by shipping live dashboard UX, a health readiness probe, billing host-aware URLs, admin service status, and a human go-live runbook.

**Architecture:** Five independent workstreams with non-overlapping files. Workstream B defines the `/api/health` JSON contract; D and E consume it without importing B’s modules (D fetches HTTP; E documents/checks env names).

**Tech Stack:** Next.js App Router, TypeScript, Vitest, Testing Library, existing Supabase/Stripe helpers.

**Base branch:** `cursor/go-live-roadmap-7166`

**Branch naming (parallel agents):**
- A: `cursor/golive-dashboard-7166`
- B: `cursor/golive-health-7166`
- C: `cursor/golive-billing-urls-7166`
- D: `cursor/golive-admin-status-7166`
- E: `cursor/golive-runbook-7166`

---

## File Ownership Map

| Workstream | Create | Modify | Forbidden |
|------------|--------|--------|-----------|
| A Dashboard | `lib/analysis/dashboard.ts`, `tests/analysis/dashboard.test.ts` | `app/page.tsx` | everything else |
| B Health | `lib/config/readiness.ts`, `app/api/health/route.ts`, `tests/config/readiness.test.ts` | none else | dashboard, admin, billing, docs |
| C Billing URLs | `lib/billing/urls.ts`, `tests/billing/urls.test.ts` | `lib/services/stripe.ts` only (URL construction) | dashboard, health, admin, docs |
| D Admin status | `components/service-status.tsx`, `tests/components/service-status.test.tsx` | `app/admin/page.tsx` | `lib/config/*`, health route, docs |
| E Runbook | `docs/runbooks/go-live.md`, `scripts/verify-go-live.mjs` | none (integrator adds npm script) | all `app/`, `lib/`, `components/` |

---

### Task A: Live dashboard analyses + copy

**Files:**
- Create: `lib/analysis/dashboard.ts`
- Create: `tests/analysis/dashboard.test.ts`
- Modify: `app/page.tsx`

- [ ] **Step 1: Write failing tests for dashboard listing**

Create `tests/analysis/dashboard.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import {
  formatAnalysisCardTitle,
  formatAnalysisRangeSummary,
  type DashboardAnalysisSummary,
} from "@/lib/analysis/dashboard";

describe("dashboard analysis helpers", () => {
  const sample: DashboardAnalysisSummary = {
    id: "analysis-1",
    status: "complete",
    title: "Shabbos Daf 02",
    startRef: "Shabbat 2a:1",
    endRef: "Shabbat 2b:14",
    confidence: 0.53,
    createdAt: "2026-06-24T12:00:00.000Z",
  };

  it("formats card title from lecture title", () => {
    expect(formatAnalysisCardTitle(sample)).toBe("Shabbos Daf 02");
  });

  it("formats range summary with confidence", () => {
    expect(formatAnalysisRangeSummary(sample)).toContain("Shabbat 2a:1");
    expect(formatAnalysisRangeSummary(sample)).toContain("Shabbat 2b:14");
    expect(formatAnalysisRangeSummary(sample)).toContain("53%");
  });

  it("handles missing range as processing copy", () => {
    expect(
      formatAnalysisRangeSummary({
        ...sample,
        status: "transcribing",
        startRef: null,
        endRef: null,
        confidence: null,
      }),
    ).toMatch(/in progress|processing|transcribing/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/analysis/dashboard.test.ts`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement `lib/analysis/dashboard.ts`**

```ts
import "server-only";

import { createClient } from "@/lib/supabase/server";

export type DashboardAnalysisStatus =
  | "pending"
  | "resolving"
  | "transcribing"
  | "matching"
  | "capturing"
  | "processing"
  | "partial"
  | "complete"
  | "failed";

export type DashboardAnalysisSummary = {
  id: string;
  status: DashboardAnalysisStatus | string;
  title: string;
  startRef: string | null;
  endRef: string | null;
  confidence: number | null;
  createdAt: string;
};

export function formatAnalysisCardTitle(
  analysis: DashboardAnalysisSummary,
): string {
  return analysis.title.trim() || "Untitled shiur";
}

export function formatAnalysisRangeSummary(
  analysis: DashboardAnalysisSummary,
): string {
  if (!analysis.startRef || !analysis.endRef) {
    return `Status: ${analysis.status}`;
  }

  const confidence =
    typeof analysis.confidence === "number"
      ? ` · ${Math.round(analysis.confidence * 100)}% confidence`
      : "";

  return `${analysis.startRef} → ${analysis.endRef}${confidence}`;
}

export async function listDashboardAnalyses(
  limit = 10,
): Promise<DashboardAnalysisSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("analyses")
    .select(
      "id, status, created_at, report_payload, start_ref, end_ref, confidence, canonical_lectures(title)",
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    return [];
  }

  return data.map((row) => {
    const lecture = Array.isArray(row.canonical_lectures)
      ? row.canonical_lectures[0]
      : row.canonical_lectures;
    const report = row.report_payload as
      | { startRef?: string; endRef?: string; confidence?: number }
      | null;

    return {
      id: row.id as string,
      status: row.status as string,
      title: (lecture?.title as string | undefined) ?? "YUTorah shiur",
      startRef:
        (row.start_ref as string | null) ?? report?.startRef ?? null,
      endRef: (row.end_ref as string | null) ?? report?.endRef ?? null,
      confidence:
        (row.confidence as number | null) ?? report?.confidence ?? null,
      createdAt: row.created_at as string,
    };
  });
}
```

If the live `analyses` select shape differs from migrations (column names), adapt the query to match existing schema in `supabase/migrations/*.sql` while keeping the public helper types stable. Prefer reading `report_payload` when dedicated columns are absent.

- [ ] **Step 4: Update `app/page.tsx`**

Replace fixture-only messaging:

- Heading support text should describe live YUTorah submission with credits (not “arrive after … wired up”).
- Primary “Recent results” section lists `listDashboardAnalyses()` when non-empty.
- Keep fixture demos as a secondary section titled “Fixture demos” (or collapse under a note linking to `/library`).
- Remove any claim that live submissions are disabled.

- [ ] **Step 5: Run focused tests**

Run: `npx vitest run tests/analysis/dashboard.test.ts`
Expected: PASS

Also run: `npm run typecheck` if available after install.

- [ ] **Step 6: Commit on branch `cursor/golive-dashboard-7166`**

```bash
git add lib/analysis/dashboard.ts tests/analysis/dashboard.test.ts app/page.tsx
git commit -m "feat: show live analyses on dashboard"
```

---

### Task B: Health readiness probe

**Files:**
- Create: `lib/config/readiness.ts`
- Create: `app/api/health/route.ts`
- Create: `tests/config/readiness.test.ts`

- [ ] **Step 1: Write failing readiness tests**

```ts
import { describe, expect, it, vi, afterEach } from "vitest";

import { getServiceReadiness } from "@/lib/config/readiness";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("getServiceReadiness", () => {
  it("reports missing configuration when env is empty", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    vi.stubEnv("SOFER_API_KEY", "");
    vi.stubEnv("BROWSERLESS_API_TOKEN", "");
    vi.stubEnv("STRIPE_RESTRICTED_KEY", "");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    vi.stubEnv("STRIPE_PRICE_PACK_5", "");
    vi.stubEnv("STRIPE_PRICE_PACK_20", "");
    vi.stubEnv("STRIPE_PRICE_SUB_10", "");

    const readiness = await getServiceReadiness({
      checkSupabase: async () => ({
        reachable: false,
        local: false,
      }),
    });

    expect(readiness.ok).toBe(false);
    expect(readiness.supabase.configured).toBe(false);
    expect(readiness.turnstile.configured).toBe(false);
    expect(readiness.sofer.configured).toBe(false);
    expect(readiness.browserless.configured).toBe(false);
    expect(readiness.stripe.configured).toBe(false);
  });

  it("is ok when all services are configured and supabase reachable", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "pub");
    vi.stubEnv("SUPABASE_SECRET_KEY", "secret");
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "site");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "turnstile");
    vi.stubEnv("SOFER_API_KEY", "sofer");
    vi.stubEnv("BROWSERLESS_API_TOKEN", "browserless");
    vi.stubEnv("STRIPE_RESTRICTED_KEY", "rk_test");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec");
    vi.stubEnv("STRIPE_PRICE_PACK_5", "price_5");
    vi.stubEnv("STRIPE_PRICE_PACK_20", "price_20");
    vi.stubEnv("STRIPE_PRICE_SUB_10", "price_sub");

    const readiness = await getServiceReadiness({
      checkSupabase: async () => ({
        reachable: true,
        local: false,
      }),
    });

    expect(readiness.ok).toBe(true);
    expect(readiness.supabase.reachable).toBe(true);
    expect(readiness.stripe.prices).toEqual({
      pack5: true,
      pack20: true,
      sub10: true,
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/config/readiness.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement readiness + route**

`lib/config/readiness.ts` must:

- Export `HealthResponse` / `ServiceReadiness` matching the design contract
- Treat a value as configured when `trim().length > 0`
- Accept optional `checkSupabase` dependency for tests
- Default `checkSupabase` to wrapping `getSupabaseHealth` from `@/lib/supabase/health` inside try/catch (configured false if env getters throw)

`app/api/health/route.ts`:

```ts
import { NextResponse } from "next/server";

import { getServiceReadiness } from "@/lib/config/readiness";

export async function GET() {
  const readiness = await getServiceReadiness();
  return NextResponse.json(readiness, {
    status: readiness.ok ? 200 : 503,
    headers: { "cache-control": "no-store" },
  });
}
```

Never include secret values in the JSON.

- [ ] **Step 4: Run tests**

Run: `npx vitest run tests/config/readiness.test.ts`
Expected: PASS

- [ ] **Step 5: Commit on `cursor/golive-health-7166`**

```bash
git add lib/config/readiness.ts app/api/health/route.ts tests/config/readiness.test.ts
git commit -m "feat: add public service readiness health endpoint"
```

---

### Task C: Billing URLs use request origin

**Files:**
- Create: `lib/billing/urls.ts`
- Create: `tests/billing/urls.test.ts`
- Modify: `lib/services/stripe.ts` (URL construction only)

- [ ] **Step 1: Write failing URL helper tests**

```ts
import { describe, expect, it } from "vitest";

import { resolveBillingOrigin, buildCheckoutUrls } from "@/lib/billing/urls";

describe("billing urls", () => {
  it("prefers explicit origin over fallback app url", () => {
    expect(
      resolveBillingOrigin({
        requestOrigin: "https://preview.vercel.app",
        fallbackAppUrl: "http://localhost:3000",
      }),
    ).toBe("https://preview.vercel.app");
  });

  it("falls back when request origin missing", () => {
    expect(
      resolveBillingOrigin({
        requestOrigin: null,
        fallbackAppUrl: "https://app.example.com",
      }),
    ).toBe("https://app.example.com");
  });

  it("builds checkout success and cancel urls", () => {
    expect(buildCheckoutUrls("https://preview.vercel.app")).toEqual({
      successUrl: "https://preview.vercel.app/billing?checkout=success",
      cancelUrl: "https://preview.vercel.app/billing?checkout=cancel",
    });
  });
});
```

- [ ] **Step 2: Run failing test**

Run: `npx vitest run tests/billing/urls.test.ts`

- [ ] **Step 3: Implement helper and wire stripe service**

Implement `lib/billing/urls.ts` as tested.

Update `createCheckoutSession` / portal helpers in `lib/services/stripe.ts` to accept optional `origin?: string` and use `resolveBillingOrigin` + `buildCheckoutUrls` / portal return URL `${origin}/billing` instead of only `getAppUrl()`.

Preserve existing function behavior when `origin` is omitted (fallback to `getAppUrl()`).

Do not change webhook logic.

- [ ] **Step 4: Pass origin from checkout/portal routes if those files must change**

**Constraint:** This workstream may ONLY modify `lib/services/stripe.ts` plus the new helper/tests. If route files need an origin argument, add an optional parameter on the service functions and pass `new URL(request.url).origin` from a **follow-up integrator edit**. Prefer reading origin inside stripe helpers via an optional argument defaulting to `getAppUrl()` so routes can be updated in the merge pass without blocking this task.

Minimal acceptable outcome: helpers exist and `lib/services/stripe.ts` uses them with `getAppUrl()` fallback; document that integrator should pass request origin.

Better outcome if routes are considered out of scope: keep routes untouched.

- [ ] **Step 5: Commit on `cursor/golive-billing-urls-7166`**

```bash
git add lib/billing/urls.ts tests/billing/urls.test.ts lib/services/stripe.ts
git commit -m "feat: resolve Stripe return URLs from billing origin helper"
```

---

### Task D: Admin service status panel

**Files:**
- Create: `components/service-status.tsx`
- Create: `tests/components/service-status.test.tsx`
- Modify: `app/admin/page.tsx`

- [ ] **Step 1: Write component test**

```tsx
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

import { ServiceStatus } from "@/components/service-status";

describe("ServiceStatus", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            ok: false,
            app: { envConfigured: true },
            supabase: { configured: true, reachable: false, local: false },
            turnstile: { configured: true },
            sofer: { configured: false },
            browserless: { configured: true },
            stripe: {
              configured: false,
              prices: { pack5: false, pack20: true, sub10: true },
            },
          }),
          { status: 503, headers: { "content-type": "application/json" } },
        ),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders service configuration flags from /api/health", async () => {
    render(<ServiceStatus />);

    await waitFor(() => {
      expect(screen.getByText(/service status/i)).toBeInTheDocument();
    });

    expect(await screen.findByText(/supabase/i)).toBeInTheDocument();
    expect(screen.getByText(/unreachable|not reachable|down/i)).toBeInTheDocument();
    expect(screen.getByText(/sofer/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Implement client component**

`ServiceStatus` must:

- Fetch `GET /api/health` on mount
- Show loading / error / ready states
- List supabase, turnstile, sofer, browserless, stripe (+ price flags)
- Never display secret values
- Use existing admin/dashboard CSS classes where possible (`recent-results`, `panel-heading`, etc.) — no new card-heavy chrome

- [ ] **Step 3: Mount on admin page**

In `app/admin/page.tsx`, render `<ServiceStatus />` below the heading and above or below `AdminControls`.

- [ ] **Step 4: Run tests**

Run: `npx vitest run tests/components/service-status.test.tsx`

- [ ] **Step 5: Commit on `cursor/golive-admin-status-7166`**

```bash
git add components/service-status.tsx tests/components/service-status.test.tsx app/admin/page.tsx
git commit -m "feat: show hosted service status on admin page"
```

---

### Task E: Go-live runbook + verify script

**Files:**
- Create: `docs/runbooks/go-live.md`
- Create: `scripts/verify-go-live.mjs`

- [ ] **Step 1: Write `scripts/verify-go-live.mjs`**

Node ESM script that:

1. Reads process.env (optionally load `.env.local` if present via simple line parser — do not add dotenv dependency)
2. Checks required keys from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` OR `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SECRET_KEY` OR `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`
   - `SOFER_API_KEY`, `BROWSERLESS_API_TOKEN`
   - `STRIPE_RESTRICTED_KEY`, `STRIPE_WEBHOOK_SECRET`
   - `STRIPE_PRICE_PACK_5`, `STRIPE_PRICE_PACK_20`, `STRIPE_PRICE_SUB_10`
   - `NEXT_PUBLIC_APP_URL`
3. Prints ✅/❌ per key (never print values)
4. Exits `1` if any required key missing; else `0`

- [ ] **Step 2: Write `docs/runbooks/go-live.md`**

Include ordered human steps:

1. Create/link hosted Supabase; apply migrations
2. Set Vercel preview+production env vars (list names)
3. Configure Supabase Auth redirect URLs for Vercel hosts + `/auth/callback`
4. Google OAuth provider in Supabase
5. Turnstile hostnames
6. Stripe products/prices + webhook to `/api/stripe/webhook`
7. Sofer + Browserless keys
8. Deploy preview; hit `/api/health` until `ok: true`
9. Manual smoke: magic link, submit fixture lecture URL only if credits configured, billing portal
10. **Stop** — production promotion requires explicit approval

Also document: `node scripts/verify-go-live.mjs` and that dashboard fixtures remain available at `/library` if auth is down.

- [ ] **Step 3: Smoke the script with empty env**

Run: `env -i PATH="$PATH" HOME="$HOME" node scripts/verify-go-live.mjs`
Expected: exit code 1 and missing-key report

- [ ] **Step 4: Commit on `cursor/golive-runbook-7166`**

```bash
git add docs/runbooks/go-live.md scripts/verify-go-live.mjs
git commit -m "docs: add go-live runbook and env verification script"
```

---

### Task F: Integrator merge (sequential, after A–E)

**Owner:** parent agent only

- [ ] Merge branches A–E into `cursor/go-live-roadmap-7166`
- [ ] Add to `package.json` scripts: `"verify:go-live": "node scripts/verify-go-live.mjs"`
- [ ] Wire checkout/portal routes to pass `new URL(request.url).origin` into Stripe helpers if Task C left that for integrator
- [ ] Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`
- [ ] Commit merge + script wiring
- [ ] Push and update PR
- [ ] Do **not** promote production without explicit user approval

---

## Spec Coverage Check

| Design requirement | Task |
|--------------------|------|
| Live dashboard copy + user analyses | A |
| `/api/health` readiness contract | B |
| Stripe host-aware URLs | C (+ F for routes) |
| Admin service status panel | D |
| Runbook + verify script | E |
| No production promote without approval | E + F |
| Parallel disjoint ownership | A–E map |

## Stop Conditions

Stop and report to the user when a step requires:

- Creating cloud Supabase/Stripe/Turnstile/Sofer/Browserless resources
- Writing real secrets into Vercel
- Production promotion
