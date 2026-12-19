"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';
import { isMockEnvironment } from '@/config/appEnvironment';
import { PAYMENT_CONFIG } from '@/config/paymentConfig';
import { verifySubscription } from '@/utils/stripeIntegration';
import {
  canActivatePaidPlan,
  FREE_SUBSCRIPTION,
  parseStoredSubscription,
  SUBSCRIPTION_STORAGE_KEY_DEMO,
  SUBSCRIPTION_STORAGE_KEY_PRODUCTION,
  subscriptionFromStorage,
  type SubscriptionStatus,
} from '@/utils/subscriptionState';

interface SubscriptionContextType {
  subscriptionStatus: SubscriptionStatus;
  isPremium: () => boolean;
  isPro: () => boolean;
  isFree: () => boolean;
  upgradeToPremium: (planId: string, customerId: string, expiresAt: string, options?: { verified?: boolean }) => void;
  cancelSubscription: () => void;
  getCurrentPlan: () => any;
  hasFeatureAccess: (feature: string) => boolean;
  plans: typeof SUBSCRIPTION_PLANS;
  enableBetaTesting: (planId?: string) => void;
  disableBetaTesting: () => void;
  toggleBetaPlan: (planId: string) => void;
  isBetaTesting: () => boolean;
}

const SUBSCRIPTION_STORAGE_KEY = isMockEnvironment
  ? SUBSCRIPTION_STORAGE_KEY_DEMO
  : SUBSCRIPTION_STORAGE_KEY_PRODUCTION;

export const SUBSCRIPTION_PLANS: any = {
  free: {
    id: 'free',
    name: 'Free',
    price: 0,
    interval: null,
    features: [
      '10 practice sessions',
      'Text & Audio modes',
      'Basic sentiment analysis',
      'Limited progress history (30 days)',
      'Basic feedback'
    ]
  },
  premium: {
    id: 'premium',
    name: 'Premium',
    price: 12.99,
    interval: 'month',
    priceId: 'price_premium_monthly',
    features: [
      'Unlimited practice sessions',
      'All modes (Text, Audio, Video, Q&A)',
      'Advanced NLP analysis',
      'Full progress tracking',
      'PDF export',
      'Priority support',
      'Advanced video analysis',
      'All question categories'
    ]
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    price: 24.99,
    interval: 'month',
    priceId: 'price_pro_monthly',
    features: [
      'Everything in Premium',
      'Custom scenario creation',
      'Video library storage',
      'Detailed analytics & insights',
      'Team features (coming soon)',
      'Industry-specific scenarios',
      'Advanced comparison reports',
      'API access (coming soon)'
    ]
  }
};

const SubscriptionContext = createContext<SubscriptionContextType | null>(null);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hydrated, setHydrated] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus>(FREE_SUBSCRIPTION);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(SUBSCRIPTION_STORAGE_KEY, JSON.stringify(subscriptionStatus));
  }, [hydrated, subscriptionStatus]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = parseStoredSubscription(localStorage.getItem(SUBSCRIPTION_STORAGE_KEY));

    if (isMockEnvironment) {
      const restored = subscriptionFromStorage({ stored, isMockEnvironment });
      setSubscriptionStatus(restored.isBetaTesting && !isMockEnvironment ? FREE_SUBSCRIPTION : restored);
      setHydrated(true);
      return;
    }

    if (!stored.customerId || !PAYMENT_CONFIG.apiEndpoint) {
      setSubscriptionStatus(FREE_SUBSCRIPTION);
      setHydrated(true);
      return;
    }

    let cancelled = false;
    verifySubscription(stored.customerId)
      .then((result: { verified?: boolean; active?: boolean; plan?: string; expiresAt?: string | null }) => {
        if (cancelled) return;
        if (result?.verified && result.active) {
          setSubscriptionStatus({
            plan: typeof result.plan === 'string' ? result.plan : stored.plan,
            active: true,
            expiresAt: result.expiresAt ?? stored.expiresAt,
            customerId: stored.customerId,
          });
        } else {
          setSubscriptionStatus(FREE_SUBSCRIPTION);
        }
        setHydrated(true);
      })
      .catch(() => {
        if (!cancelled) {
          setSubscriptionStatus(FREE_SUBSCRIPTION);
          setHydrated(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const isPremium = () => subscriptionStatus.active && (subscriptionStatus.plan === 'premium' || subscriptionStatus.plan === 'pro');
  const isPro = () => subscriptionStatus.active && subscriptionStatus.plan === 'pro';
  const isFree = () => !subscriptionStatus.active || subscriptionStatus.plan === 'free';

  const upgradeToPremium = (planId: string, customerId: string, expiresAt: string, options?: { verified?: boolean }) => {
    if (!canActivatePaidPlan({ isMockEnvironment, verified: options?.verified === true })) {
      throw new Error('Premium upgrades require a verified payment or server check.');
    }
    setSubscriptionStatus({ plan: planId, active: true, expiresAt, customerId, activatedAt: new Date().toISOString() });
  };

  const cancelSubscription = () => {
    setSubscriptionStatus({ plan: 'free', active: false, expiresAt: null, customerId: null, cancelledAt: new Date().toISOString() });
  };

  const getCurrentPlan = () => SUBSCRIPTION_PLANS[subscriptionStatus.plan] || SUBSCRIPTION_PLANS.free;

  const hasFeatureAccess = (feature: string) => {
    if (isPremium() || isPro()) return true;
    const freeFeatures = ['text', 'audio', 'basic-analysis'];
    return freeFeatures.includes(feature);
  };

  const enableBetaTesting = (planId = 'premium') => {
    if (!isMockEnvironment) {
      throw new Error('Beta subscriptions are disabled in production.');
    }
    setSubscriptionStatus({
      plan: planId, active: true,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      customerId: 'beta-tester', isBetaTesting: true, activatedAt: new Date().toISOString()
    });
  };

  const disableBetaTesting = () => {
    if (!isMockEnvironment) {
      throw new Error('Beta subscriptions are disabled in production.');
    }
    setSubscriptionStatus({ plan: 'free', active: false, expiresAt: null, customerId: null, isBetaTesting: false, cancelledAt: new Date().toISOString() });
  };

  const toggleBetaPlan = (planId: string) => {
    if (!isMockEnvironment) {
      throw new Error('Beta subscriptions are disabled in production.');
    }
    if (subscriptionStatus.isBetaTesting && subscriptionStatus.plan === planId) disableBetaTesting();
    else enableBetaTesting(planId);
  };

  const isBetaTesting = () => subscriptionStatus.isBetaTesting === true;

  return (
    <SubscriptionContext.Provider value={{
      subscriptionStatus, isPremium, isPro, isFree, upgradeToPremium, cancelSubscription,
      getCurrentPlan, hasFeatureAccess, plans: SUBSCRIPTION_PLANS, enableBetaTesting,
      disableBetaTesting, toggleBetaPlan, isBetaTesting
    }}>
      {children}
    </SubscriptionContext.Provider>
  );
};

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (!context) throw new Error('useSubscription must be used within SubscriptionProvider');
  return context;
};

export default SubscriptionContext;
