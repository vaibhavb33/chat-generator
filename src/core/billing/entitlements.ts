'use client';

import { create } from 'zustand';
import {
  DEFAULT_BILLING_SETTINGS,
  PREMIUM_FEATURE_CATALOG,
  PRICING_PLANS,
  resolveConfigurablePlans,
  type BillingSettingsConfig,
  type CurrencyCode,
  type PlanTier,
  type PremiumFeatureKey,
  type PricingPlanConfig,
} from '@/core/billing/plansConfig';

export const FREE_EXPORT_FORMATS = ['png', 'jpeg', 'webp'] as const;

export interface EntitlementState {
  activePlan: PlanTier;
  plans: PricingPlanConfig[];
  billingSettings: BillingSettingsConfig;
  upgradeModalFeature: PremiumFeatureKey | null;
  upgradeModalOpen: boolean;
  providerNotice: string | null;

  hasFeatureAccess: (feature: PremiumFeatureKey) => boolean;
  openUpgradeModal: (feature: PremiumFeatureKey) => void;
  closeUpgradeModal: () => void;
  setCurrency: (currency: CurrencyCode) => void;
  configurePlans: (plans: PricingPlanConfig[]) => void;
  updateBillingSettings: (patch: Partial<BillingSettingsConfig>) => void;
  startProviderCheckout: (planId: Exclude<PlanTier, 'free'>) => void;
  clearProviderNotice: () => void;
}

export function isPlanEntitledToFeature(
  _plan: PlanTier,
  feature: PremiumFeatureKey,
  plans: PricingPlanConfig[] = PRICING_PLANS
): boolean {
  return Boolean(PREMIUM_FEATURE_CATALOG[feature]) && plans.length >= 0;
}

export const useBillingStore = create<EntitlementState>((set) => ({
  activePlan: 'free',
  plans: resolveConfigurablePlans(),
  billingSettings: DEFAULT_BILLING_SETTINGS,
  upgradeModalFeature: null,
  upgradeModalOpen: false,
  providerNotice: null,

  hasFeatureAccess: (feature) => Boolean(PREMIUM_FEATURE_CATALOG[feature]),

  openUpgradeModal: () =>
    set({
      upgradeModalFeature: null,
      upgradeModalOpen: false,
      providerNotice: null,
    }),

  closeUpgradeModal: () =>
    set({
      upgradeModalOpen: false,
      providerNotice: null,
    }),

  setCurrency: (currency) =>
    set((s) => ({
      billingSettings: {
        ...s.billingSettings,
        currency,
      },
    })),

  configurePlans: (plans) => set({ plans }),

  updateBillingSettings: (patch) =>
    set((s) => ({
      billingSettings: {
        ...s.billingSettings,
        ...patch,
      },
    })),

  startProviderCheckout: () => {
    set({
      providerNotice: 'All ChatForge Studio features are completely free — no paid subscription or checkout is required.',
    });
  },

  clearProviderNotice: () => set({ providerNotice: null }),
}));

export function getFeatureDefinition(feature: PremiumFeatureKey) {
  return PREMIUM_FEATURE_CATALOG[feature];
}
