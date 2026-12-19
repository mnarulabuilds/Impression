import { describe, expect, it } from "vitest";
import {
  canActivatePaidPlan,
  FREE_SUBSCRIPTION,
  liveCheckoutUnavailableReason,
  parseStoredSubscription,
  subscriptionFromStorage,
} from "../utils/subscriptionState";
import { appPublicPath, appRouterPath } from "../config/appPaths";

describe("subscription storage authority", () => {
  const premium = {
    plan: "premium",
    active: true,
    expiresAt: "2026-12-31T00:00:00.000Z",
    customerId: "cust_1",
  };

  it("restores demo subscriptions from localStorage", () => {
    expect(subscriptionFromStorage({ stored: premium, isMockEnvironment: true })).toEqual(premium);
  });

  it("does not treat production localStorage as authoritative", () => {
    expect(subscriptionFromStorage({ stored: premium, isMockEnvironment: false })).toEqual(
      FREE_SUBSCRIPTION,
    );
  });

  it("parses malformed storage as free", () => {
    expect(parseStoredSubscription("{not-json")).toEqual(FREE_SUBSCRIPTION);
    expect(parseStoredSubscription(JSON.stringify({ plan: "premium", active: true }))).toMatchObject({
      plan: "premium",
      active: true,
      customerId: null,
    });
  });

  it("requires verification before a production upgrade", () => {
    expect(canActivatePaidPlan({ isMockEnvironment: false, verified: false })).toBe(false);
    expect(canActivatePaidPlan({ isMockEnvironment: false, verified: true })).toBe(true);
    expect(canActivatePaidPlan({ isMockEnvironment: true, verified: false })).toBe(true);
  });

  it("refuses live checkout in production without a backend", () => {
    expect(
      liveCheckoutUnavailableReason({ isMockEnvironment: false, apiEndpoint: "" }),
    ).toMatch(/no payment backend/);
    expect(
      liveCheckoutUnavailableReason({ isMockEnvironment: true, apiEndpoint: "" }),
    ).toBeNull();
    expect(
      liveCheckoutUnavailableReason({
        isMockEnvironment: false,
        apiEndpoint: "https://payments.example",
      }),
    ).toBeNull();
  });
});

describe("app base path helpers", () => {
  it("prefixes window.location paths with /impression", () => {
    expect(appPublicPath("/")).toBe("/impression/");
    expect(appPublicPath("/checkout")).toBe("/impression/checkout");
    expect(appRouterPath("/")).toBe("/");
  });
});
