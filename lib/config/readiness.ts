import {
  getSupabaseHealth,
  type SupabaseHealth,
} from "@/lib/supabase/health";

export type HealthResponse = {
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

export type SupabaseReadiness = Pick<SupabaseHealth, "reachable" | "local">;

export type ServiceReadinessDependencies = {
  checkSupabase?: () => Promise<SupabaseReadiness>;
};

function hasEnvValue(value: string | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

function hasAnyEnvValue(...names: string[]): boolean {
  return names.some((name) => hasEnvValue(process.env[name]));
}

async function checkSupabaseHealth(): Promise<SupabaseReadiness> {
  try {
    const health = await getSupabaseHealth();
    return { reachable: health.reachable, local: health.local };
  } catch {
    return { reachable: false, local: false };
  }
}

export async function getServiceReadiness(
  deps: ServiceReadinessDependencies = {},
): Promise<HealthResponse> {
  const checkSupabase = deps.checkSupabase ?? checkSupabaseHealth;

  let supabaseHealth: SupabaseReadiness;
  try {
    supabaseHealth = await checkSupabase();
  } catch {
    supabaseHealth = { reachable: false, local: false };
  }

  const appConfigured = hasEnvValue(process.env.NEXT_PUBLIC_APP_URL);
  const supabaseConfigured =
    hasEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    hasAnyEnvValue(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    ) &&
    hasAnyEnvValue("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY");
  const turnstileConfigured =
    hasEnvValue(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) &&
    hasEnvValue(process.env.TURNSTILE_SECRET_KEY);
  const soferConfigured = hasEnvValue(process.env.SOFER_API_KEY);
  const browserlessConfigured = hasEnvValue(process.env.BROWSERLESS_API_TOKEN);
  const stripePrices = {
    pack5: hasEnvValue(process.env.STRIPE_PRICE_PACK_5),
    pack20: hasEnvValue(process.env.STRIPE_PRICE_PACK_20),
    sub10: hasEnvValue(process.env.STRIPE_PRICE_SUB_10),
  };
  const stripeConfigured =
    hasEnvValue(process.env.STRIPE_RESTRICTED_KEY) &&
    hasEnvValue(process.env.STRIPE_WEBHOOK_SECRET) &&
    stripePrices.pack5 &&
    stripePrices.pack20 &&
    stripePrices.sub10;

  return {
    ok:
      supabaseConfigured &&
      supabaseHealth.reachable &&
      turnstileConfigured &&
      soferConfigured &&
      browserlessConfigured &&
      stripeConfigured,
    // NEXT_PUBLIC_APP_URL readiness is reported, but intentionally does not gate ok.
    app: { envConfigured: appConfigured },
    supabase: {
      configured: supabaseConfigured,
      reachable: supabaseHealth.reachable,
      local: supabaseHealth.local,
    },
    turnstile: { configured: turnstileConfigured },
    sofer: { configured: soferConfigured },
    browserless: { configured: browserlessConfigured },
    stripe: {
      configured: stripeConfigured,
      prices: stripePrices,
    },
  };
}
