export function resolveBillingOrigin(input: {
  requestOrigin?: string;
  fallbackAppUrl: string;
}): string {
  const origin = input.requestOrigin?.trim() || input.fallbackAppUrl;
  return stripTrailingSlashes(origin);
}

export function buildCheckoutUrls(origin: string): {
  successUrl: string;
  cancelUrl: string;
} {
  const billingUrl = `${stripTrailingSlashes(origin)}/billing`;

  return {
    successUrl: `${billingUrl}?checkout=success`,
    cancelUrl: `${billingUrl}?checkout=cancel`,
  };
}

export function buildPortalReturnUrl(origin: string): string {
  return `${stripTrailingSlashes(origin)}/billing`;
}

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}
