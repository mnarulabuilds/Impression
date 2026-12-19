/**
 * Razorpay Payment Integration
 * 
 * Setup Instructions:
 * 1. Sign up at https://razorpay.com
 * 2. Get your API Key from Razorpay Dashboard (Settings > API Keys)
 * 3. Add your key to environment variables
 * 4. For production, use live key (not test key)
 * 
 * Environment Variables Required:
 * - NEXT_PUBLIC_RAZORPAY_KEY_ID: Your public Razorpay key ID
 * - NEXT_PUBLIC_API_ENDPOINT: Backend endpoints for order creation and verification
 */

import { PAYMENT_CONFIG } from '../config/paymentConfig';
import mockPaymentService, { MOCK_PAYMENT_DETAILS } from './mockPaymentService';
import { liveCheckoutUnavailableReason } from './subscriptionState';

const assertLiveCheckoutAvailable = () => {
  const reason = liveCheckoutUnavailableReason({
    isMockEnvironment: PAYMENT_CONFIG.isMockEnvironment,
    apiEndpoint: PAYMENT_CONFIG.apiEndpoint,
  });
  if (reason) throw new Error(reason);
};

declare global {
  interface Window {
    Razorpay?: any;
  }
}

const RAZORPAY_CONFIG = {
  keyId: PAYMENT_CONFIG.razorpay.keyId,
  currency: 'INR',
  name: 'Impression',
  description: 'Premium Subscription',
  image: '/impression.webp',
  theme: {
    color: '#3399cc'
  }
};

/**
 * Load Razorpay script dynamically
 */
export const loadRazorpay = () => {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve(window.Razorpay);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    
    script.onload = () => {
      if (window.Razorpay) {
        resolve(window.Razorpay);
      } else {
        reject(new Error('Razorpay failed to load'));
      }
    };
    
    script.onerror = () => {
      reject(new Error('Failed to load Razorpay script'));
    };

    document.head.appendChild(script);
  });
};

/**
 * Create Razorpay order
 * In production, this should call your backend to create an order
 * For now, we'll use client-side integration
 */
const createOrder = async (amount: number, planId: string, currency: string = 'INR') => {
  if (!PAYMENT_CONFIG.apiEndpoint) {
    throw new Error('Production payment backend is not configured.');
  }

  const response = await fetch(`${PAYMENT_CONFIG.apiEndpoint}/create-razorpay-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount, currency, planId }),
  });
  if (!response.ok) {
    throw new Error(`Unable to create payment order (${response.status}).`);
  }

  const order = await response.json();
  if (!order.id || typeof order.amount !== 'number' || !order.currency) {
    throw new Error('Payment backend returned an invalid order.');
  }
  return order;
};

/**
 * Process payment using Razorpay
 */
export const processRazorpayPayment = async (options: Record<string, any>) => {
  const { 
    amount, 
    planId, 
    userEmail = '', 
    userName = 'User',
    onSuccess, 
    onFailure 
  } = options;

  try {
    // Check if beta testing is enabled
    if (PAYMENT_CONFIG.isBetaTesting) {
      return await mockPaymentService.processMockCardPayment(
        MOCK_PAYMENT_DETAILS.card,
        amount,
        planId,
      );
    }

    assertLiveCheckoutAvailable();

    if (!RAZORPAY_CONFIG.keyId) {
      throw new Error('Razorpay is not configured for this production environment.');
    }

    // Load Razorpay script
    await loadRazorpay();

    // Create order
    const order = await createOrder(amount, planId);

    // Configure Razorpay options
    const razorpayOptions = {
      key: RAZORPAY_CONFIG.keyId,
      amount: order.amount,
      currency: order.currency,
      name: RAZORPAY_CONFIG.name,
      description: `${planId.toUpperCase()} Plan Subscription`,
      image: RAZORPAY_CONFIG.image,
      order_id: order.id,
      prefill: {
        name: userName,
        email: userEmail,
      },
      theme: RAZORPAY_CONFIG.theme,
      handler: async function (response: Record<string, any>) {
        const paymentData = {
          success: true,
          transactionId: response.razorpay_payment_id,
          orderId: response.razorpay_order_id,
          signature: response.razorpay_signature,
          planId: planId,
          amount: amount,
          timestamp: new Date().toISOString()
        };

        const verification = await verifyPaymentSignature(paymentData);
        if (!verification.verified) {
          throw new Error('Payment could not be verified.');
        }

        if (onSuccess) {
          onSuccess({ ...paymentData, verified: true });
        }
      },
      modal: {
        ondismiss: function() {
          const error = {
            success: false,
            error: 'Payment cancelled by user',
            code: 'PAYMENT_CANCELLED'
          };
          
          if (onFailure) {
            onFailure(error);
          }
        }
      }
    };

    // Open Razorpay checkout
    const razorpayInstance = new window.Razorpay(razorpayOptions);
    
    razorpayInstance.on('payment.failed', function (response: Record<string, any>) {
      const error = {
        success: false,
        error: response.error.description,
        code: response.error.code,
        reason: response.error.reason,
        step: response.error.step,
        source: response.error.source
      };
      
      if (onFailure) {
        onFailure(error);
      }
    });

    razorpayInstance.open();

    // Return a promise that will be resolved by the handlers
    return new Promise((resolve, reject) => {
      razorpayOptions.handler = async function(response) {
        const paymentData = {
          success: true,
          transactionId: response.razorpay_payment_id,
          orderId: response.razorpay_order_id,
          signature: response.razorpay_signature,
          planId: planId,
          amount: amount,
          timestamp: new Date().toISOString()
        };

        try {
          const verification = await verifyPaymentSignature(paymentData);
          if (!verification.verified) {
            throw new Error('Payment could not be verified.');
          }
          const verifiedPayment = { ...paymentData, verified: true };
          if (onSuccess) onSuccess(verifiedPayment);
          resolve(verifiedPayment);
        } catch (verificationError) {
          if (onFailure) onFailure(verificationError);
          reject(verificationError);
        }
      };

      razorpayOptions.modal.ondismiss = function() {
        const error = new Error('Payment cancelled by user');
        if (onFailure) onFailure(error);
        reject(error);
      };

      razorpayInstance.on('payment.failed', function (response: Record<string, any>) {
        const error = new Error(response.error.description);
        if (onFailure) onFailure(error);
        reject(error);
      });
    });

  } catch (error) {
    console.error('Razorpay payment error:', error);
    throw error;
  }
};

/**
 * Verify payment signature (should be done on backend)
 * This ensures the payment response hasn't been tampered with
 */
export const verifyPaymentSignature = async (paymentData?: Record<string, unknown>) => {
  if (PAYMENT_CONFIG.isMockEnvironment) {
    return { verified: true, isMock: true };
  }
  assertLiveCheckoutAvailable();
  if (!PAYMENT_CONFIG.apiEndpoint) {
    throw new Error('Production payment backend is not configured.');
  }
  if (!paymentData) {
    throw new Error('Payment data is required for verification.');
  }

  const response = await fetch(`${PAYMENT_CONFIG.apiEndpoint}/verify-payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(paymentData),
  });
  if (!response.ok) {
    throw new Error(`Payment verification failed (${response.status}).`);
  }
  const result = await response.json();
  if (typeof result.verified !== 'boolean') {
    throw new Error('Payment backend returned an invalid verification response.');
  }
  return result;
};

/**
 * Process UPI payment through Razorpay
 */
export const processUPIPayment = async (options: Record<string, any>) => {
  const { amount, planId, upiId, userEmail, userName } = options;

  try {
    if (PAYMENT_CONFIG.isBetaTesting) {
      return await mockPaymentService.processMockUPIPayment(
        { ...MOCK_PAYMENT_DETAILS.upi, upiId: upiId || MOCK_PAYMENT_DETAILS.upi.upiId },
        amount,
        planId,
      );
    }

    // Razorpay handles UPI automatically in their checkout
    // Just call the main payment method
    return await processRazorpayPayment({
      amount,
      planId,
      userEmail,
      userName,
      paymentMethod: 'upi'
    });
  } catch (error) {
    console.error('UPI payment error:', error);
    throw error;
  }
};

/**
 * Process Net Banking payment through Razorpay
 */
export const processNetBankingPayment = async (options: Record<string, any>) => {
  const { amount, planId, bankId, userEmail, userName } = options;

  try {
    if (PAYMENT_CONFIG.isBetaTesting) {
      return await mockPaymentService.processMockNetBankingPayment(
        {
          ...MOCK_PAYMENT_DETAILS.netBanking,
          bankId: bankId || MOCK_PAYMENT_DETAILS.netBanking.bankId,
        },
        amount,
        planId,
      );
    }

    // Razorpay handles net banking automatically in their checkout
    return await processRazorpayPayment({
      amount,
      planId,
      userEmail,
      userName,
      paymentMethod: 'netbanking'
    });
  } catch (error) {
    console.error('Net banking payment error:', error);
    throw error;
  }
};

/**
 * Process Card payment through Razorpay
 */
export const processCardPayment = async (options: Record<string, any>) => {
  const { amount, planId, userEmail, userName } = options;

  try {
    if (PAYMENT_CONFIG.isBetaTesting) {
      return await mockPaymentService.processMockCardPayment(
        MOCK_PAYMENT_DETAILS.card,
        amount,
        planId,
      );
    }

    // Razorpay handles card payments automatically in their checkout
    return await processRazorpayPayment({
      amount,
      planId,
      userEmail,
      userName,
      paymentMethod: 'card'
    });
  } catch (error) {
    console.error('Card payment error:', error);
    throw error;
  }
};

const razorpayService = {
  processRazorpayPayment,
  processUPIPayment,
  processNetBankingPayment,
  processCardPayment,
  loadRazorpay,
  verifyPaymentSignature,
  config: RAZORPAY_CONFIG
};

export default razorpayService;

