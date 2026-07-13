import { describe, expect, it } from "vitest";

import {
  buildCheckoutUrls,
  buildPortalReturnUrl,
  resolveBillingOrigin,
} from "@/lib/billing/urls";

describe("resolveBillingOrigin", () => {
  it("prefers the request origin and strips its trailing slash", () => {
    expect(
      resolveBillingOrigin({
        requestOrigin: "https://preview.example.com/",
        fallbackAppUrl: "https://app.example.com",
      }),
    ).toBe("https://preview.example.com");
  });

  it("uses the fallback app URL when the request origin is empty", () => {
    expect(
      resolveBillingOrigin({
        requestOrigin: "",
        fallbackAppUrl: "https://app.example.com/",
      }),
    ).toBe("https://app.example.com");
  });
});

describe("buildCheckoutUrls", () => {
  it("builds success and cancel URLs under the billing page", () => {
    expect(buildCheckoutUrls("https://preview.example.com")).toEqual({
      successUrl: "https://preview.example.com/billing?checkout=success",
      cancelUrl: "https://preview.example.com/billing?checkout=cancel",
    });
  });
});

describe("buildPortalReturnUrl", () => {
  it("builds the billing portal return URL", () => {
    expect(buildPortalReturnUrl("https://preview.example.com")).toBe(
      "https://preview.example.com/billing",
    );
  });
});
