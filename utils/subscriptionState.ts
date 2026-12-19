export interface SubscriptionStatus {
  plan: string;
  active: boolean;
  expiresAt: string | null;
  customerId: string | null;
  activatedAt?: string;
  cancelledAt?: string;
  isBetaTesting?: boolean;
}

export const FREE_SUBSCRIPTION: SubscriptionStatus = {
  plan: "free",
  active: false,
  expiresAt: null,
  customerId: null,
};

export const SUBSCRIPTION_STORAGE_KEY_DEMO = "impression-subscription-demo";
export const SUBSCRIPTION_STORAGE_KEY_PRODUCTION = "impression-subscription";

export function parseStoredSubscription(raw: string | null): SubscriptionStatus {
  if (!raw) return FREE_SUBSCRIPTION;
  try {
    const status = JSON.parse(raw) as SubscriptionStatus;
    if (!status || typeof status !== "object") return FREE_SUBSCRIPTION;
    return {
      plan: typeof status.plan === "string" ? status.plan : "free",
      active: status.active === true,
      expiresAt: typeof status.expiresAt === "string" ? status.expiresAt : null,
      customerId: typeof status.customerId === "string" ? status.customerId : null,
      activatedAt: typeof status.activatedAt === "string" ? status.activatedAt : undefined,
      cancelledAt: typeof status.cancelledAt === "string" ? status.cancelledAt : undefined,
      isBetaTesting: status.isBetaTesting === true,
    };
  } catch {
    return FREE_SUBSCRIPTION;
  }
}

/**
 * Production must not treat browser storage as proof of payment.
 * Demo/staging may restore local mock subscription state.
 */
export function subscriptionFromStorage(options: {
  stored: SubscriptionStatus;
  isMockEnvironment: boolean;
}): SubscriptionStatus {
  if (!options.isMockEnvironment) return FREE_SUBSCRIPTION;
  if (options.stored.isBetaTesting) return options.stored;
  return options.stored.plan ? options.stored : FREE_SUBSCRIPTION;
}

export function canActivatePaidPlan(options: {
  isMockEnvironment: boolean;
  verified: boolean;
}): boolean {
  return options.isMockEnvironment || options.verified;
}

export function liveCheckoutUnavailableReason(options: {
  isMockEnvironment: boolean;
  apiEndpoint: string;
}): string | null {
  if (options.isMockEnvironment) return null;
  if (!options.apiEndpoint.trim()) {
    return "Live checkout is unavailable in this production deployment because no payment backend is configured.";
  }
  return null;
}
