import { afterEach, describe, expect, it, vi } from "vitest";

describe("razorpay payment verification", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("treats mock environments as verified without calling a backend", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "development");
    vi.resetModules();
    const { verifyPaymentSignature } = await import("../utils/razorpayIntegration");
    await expect(verifyPaymentSignature({ orderId: "order_mock" })).resolves.toEqual({
      verified: true,
      isMock: true,
    });
  });

  it("refuses production verification when no backend is configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_API_ENDPOINT", "");
    vi.resetModules();
    const { verifyPaymentSignature, processRazorpayPayment } = await import(
      "../utils/razorpayIntegration"
    );

    await expect(verifyPaymentSignature({ orderId: "order_1" })).rejects.toThrow(
      "no payment backend",
    );
    await expect(processRazorpayPayment({ amount: 12.99, planId: "premium" })).rejects.toThrow(
      "no payment backend",
    );
  });

  it("requires a verified backend response in production", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_API_ENDPOINT", "https://payments.example");
    vi.resetModules();

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { verifyPaymentSignature } = await import("../utils/razorpayIntegration");

    await expect(verifyPaymentSignature()).rejects.toThrow("Payment data is required");

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ verified: true }),
    });
    await expect(
      verifyPaymentSignature({
        transactionId: "pay_1",
        orderId: "order_1",
        signature: "sig_1",
      }),
    ).resolves.toEqual({ verified: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://payments.example/verify-payment",
      expect.objectContaining({ method: "POST" }),
    );

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ verified: false }),
    });
    await expect(verifyPaymentSignature({ orderId: "order_1" })).resolves.toEqual({
      verified: false,
    });

    fetchMock.mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({}) });
    await expect(verifyPaymentSignature({ orderId: "order_1" })).rejects.toThrow(
      "Payment verification failed (401)",
    );
  });
});
