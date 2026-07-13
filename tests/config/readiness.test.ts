import { afterEach, describe, expect, it, vi } from "vitest";

import { getServiceReadiness } from "@/lib/config/readiness";

const readinessEnvKeys = [
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SECRET_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  "TURNSTILE_SECRET_KEY",
  "SOFER_API_KEY",
  "BROWSERLESS_API_TOKEN",
  "STRIPE_RESTRICTED_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PRICE_PACK_5",
  "STRIPE_PRICE_PACK_20",
  "STRIPE_PRICE_SUB_10",
] as const;

function stubReadinessEnv(value: string) {
  for (const key of readinessEnvKeys) {
    vi.stubEnv(key, value);
  }
}

describe("getServiceReadiness", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reports all services unconfigured when readiness env is empty", async () => {
    stubReadinessEnv("");

    const readiness = await getServiceReadiness({
      checkSupabase: async () => ({ reachable: false, local: false }),
    });

    expect(readiness).toEqual({
      ok: false,
      app: { envConfigured: false },
      supabase: { configured: false, reachable: false, local: false },
      turnstile: { configured: false },
      sofer: { configured: false },
      browserless: { configured: false },
      stripe: {
        configured: false,
        prices: { pack5: false, pack20: false, sub10: false },
      },
    });
  });

  it("reports ok when every required service is configured and supabase is reachable", async () => {
    stubReadinessEnv(" configured ");

    const readiness = await getServiceReadiness({
      checkSupabase: async () => ({ reachable: true, local: false }),
    });

    expect(readiness).toEqual({
      ok: true,
      app: { envConfigured: true },
      supabase: { configured: true, reachable: true, local: false },
      turnstile: { configured: true },
      sofer: { configured: true },
      browserless: { configured: true },
      stripe: {
        configured: true,
        prices: { pack5: true, pack20: true, sub10: true },
      },
    });
  });
});
