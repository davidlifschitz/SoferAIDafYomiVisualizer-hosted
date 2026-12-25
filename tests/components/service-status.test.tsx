// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ServiceStatus } from "@/components/service-status";

const healthyResponse = {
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
};

describe("ServiceStatus", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows a loading state while checking service health", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)));

    render(<ServiceStatus />);

    expect(screen.getByRole("heading", { name: /service status/i })).toBeInTheDocument();
    expect(screen.getByText(/checking service health/i)).toBeInTheDocument();
  });

  it("shows an error state when health cannot be fetched", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network failed")));

    render(<ServiceStatus />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /service status unavailable/i,
    );
  });

  it("surfaces unreachable supabase and missing sofer readiness", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ...healthyResponse,
        ok: false,
        supabase: { configured: true, reachable: false, local: false },
        sofer: { configured: false },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<ServiceStatus />);

    expect(await screen.findByRole("heading", { name: "Supabase" })).toBeInTheDocument();
    expect(screen.getByText(/^Unreachable$/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sofer" })).toBeInTheDocument();
    expect(screen.getByText(/^Missing$/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/health", { cache: "no-store" });
  });

  it("renders readiness flags from a 503 health response", async () => {
    const payload = {
      ...healthyResponse,
      ok: false,
      supabase: { configured: true, reachable: false, local: false },
      sofer: { configured: false },
      stripe: {
        configured: false,
        prices: { pack5: false, pack20: true, sub10: true },
      },
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), {
        status: 503,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<ServiceStatus />);

    expect(await screen.findByText(/^Unreachable$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Missing$/i)).toBeInTheDocument();
    expect(screen.getByText(/pack5: no/i)).toBeInTheDocument();
    expect(screen.getByText(/pack20: yes/i)).toBeInTheDocument();
    expect(screen.getByText(/one or more hosted readiness checks need attention/i)).toBeInTheDocument();
  });
});
