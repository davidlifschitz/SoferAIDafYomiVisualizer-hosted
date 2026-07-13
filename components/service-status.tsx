"use client";

import { useEffect, useState } from "react";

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

type ServiceFlag = {
  label: string;
  status: string;
  detail: string;
};

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "loaded"; health: HealthResponse };

function configuredStatus(configured: boolean) {
  return configured ? "Configured" : "Missing";
}

function priceFlag(label: string, configured: boolean): string {
  return `${label}: ${configured ? "yes" : "no"}`;
}

function buildFlags(health: HealthResponse): ServiceFlag[] {
  const priceSummary = [
    priceFlag("pack5", health.stripe.prices.pack5),
    priceFlag("pack20", health.stripe.prices.pack20),
    priceFlag("sub10", health.stripe.prices.sub10),
  ].join(" · ");

  return [
    {
      label: "Supabase",
      status: health.supabase.reachable ? "Reachable" : "Unreachable",
      detail: health.supabase.configured
        ? health.supabase.local
          ? "Configured for local Supabase."
          : "Configured for hosted Supabase."
        : "Missing Supabase configuration.",
    },
    {
      label: "Turnstile",
      status: configuredStatus(health.turnstile.configured),
      detail: health.turnstile.configured
        ? "Challenge keys are configured."
        : "Turnstile configuration is missing.",
    },
    {
      label: "Sofer",
      status: configuredStatus(health.sofer.configured),
      detail: health.sofer.configured
        ? "Analysis service configuration is present."
        : "Sofer configuration is missing.",
    },
    {
      label: "Browserless",
      status: configuredStatus(health.browserless.configured),
      detail: health.browserless.configured
        ? "Browser rendering service configuration is present."
        : "Browserless configuration is missing.",
    },
    {
      label: "Stripe",
      status: health.stripe.configured ? "Configured" : "Incomplete",
      detail: health.stripe.configured
        ? `Billing key and webhook are configured. Prices — ${priceSummary}.`
        : `Stripe key/webhook incomplete. Prices — ${priceSummary}.`,
    },
  ];
}

export function ServiceStatus() {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let active = true;

    async function loadHealth() {
      try {
        const response = await fetch("/api/health", { cache: "no-store" });
        let health: HealthResponse;
        try {
          health = (await response.json()) as HealthResponse;
        } catch {
          throw new Error("Health endpoint returned invalid JSON.");
        }

        if (
          typeof health?.ok !== "boolean" ||
          typeof health?.supabase?.reachable !== "boolean"
        ) {
          throw new Error("Health endpoint returned an unexpected payload.");
        }

        if (active) {
          setState({ status: "loaded", health });
        }
      } catch (error) {
        if (active) {
          setState({
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Unable to load service status.",
          });
        }
      }
    }

    void loadHealth();

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="recent-results" aria-labelledby="service-status-title">
      <div className="panel-heading">
        <h2 id="service-status-title">Service status</h2>
        <p>Live hosted readiness from /api/health. Secret values are never shown.</p>
      </div>

      {state.status === "loading" ? (
        <p className="form-note">Checking service health...</p>
      ) : null}

      {state.status === "error" ? (
        <p className="form-note" role="alert">
          Service status unavailable: {state.message}
        </p>
      ) : null}

      {state.status === "loaded" ? (
        <>
          <p className="form-note">
            {state.health.ok
              ? "All hosted readiness checks are passing."
              : "One or more hosted readiness checks need attention."}
          </p>
          <div className="dashboard-grid">
            {buildFlags(state.health).map((flag) => (
              <article key={flag.label} className="result-card">
                <div>
                  <h3>{flag.label}</h3>
                  <p>{flag.detail}</p>
                </div>
                <strong>{flag.status}</strong>
              </article>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
