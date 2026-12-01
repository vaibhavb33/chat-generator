import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useBillingStore } from '@/core/billing/entitlements';
import { ALL_PREMIUM_FEATURES, PRICING_PLANS } from '@/core/billing/plansConfig';
import { ExportModal } from '@/components/studio/StudioModals';

describe('100% Free Studio Access (Zero Paywalls)', () => {
    beforeEach(() => {
        useBillingStore.setState({
            activePlan: 'free',
            plans: PRICING_PLANS,
            upgradeModalOpen: false,
            upgradeModalFeature: null,
            providerNotice: null,
        });
    });

    it('unlocks all 14 Studio capabilities for Free users without opening upgrade modals', () => {
        const store = useBillingStore.getState();
        for (const feature of ALL_PREMIUM_FEATURES) {
            expect(store.hasFeatureAccess(feature)).toBe(true);
        }

        store.openUpgradeModal('video_export');
        expect(useBillingStore.getState().upgradeModalOpen).toBe(false);
    });

    it('unlocks Video Export, Carousel ZIP, Batch PNG ZIP, and 3x Scale for Free accounts', () => {
        const ref = { current: document.createElement('div') };
        render(<ExportModal open onOpenChange={() => { }} exportRef={ref} />);

        // 1x, 2x, 3x are all enabled
        expect((screen.getByRole('button', { name: /^3x/ }) as HTMLButtonElement).disabled).toBe(false);

        // Carousel & Batch ZIP buttons switch cleanly into Carousel / Batch panels with no upgrade lock
        fireEvent.click(screen.getByTestId('free-carousel-export-btn'));
        expect(screen.getByTestId('carousel-export-panel')).toBeTruthy();

        fireEvent.click(screen.getByTestId('download-tab-batch'));
        expect(screen.getByTestId('batch-export-panel')).toBeTruthy();

        // Video Export tab renders unlocked Export Video button immediately
        fireEvent.click(screen.getByTestId('download-tab-video'));
        expect(screen.getByTestId('confirm-export-btn').textContent).toContain('Export Video');
        expect(screen.getByTestId('confirm-export-btn').textContent).not.toContain('Unlock');
    });

    it('keeps Free image formats (PNG, JPG, WebP) accessible without registration', () => {
        const ref = { current: document.createElement('div') };
        render(<ExportModal open onOpenChange={() => { }} exportRef={ref} />);

        expect((screen.getByRole('button', { name: /^PNG$/ }) as HTMLButtonElement).disabled).toBe(false);
        expect((screen.getByRole('button', { name: /^JPG$/ }) as HTMLButtonElement).disabled).toBe(false);
        expect((screen.getByRole('button', { name: /^WEBP$/ }) as HTMLButtonElement).disabled).toBe(false);
        expect(screen.getByTestId('confirm-export-btn').textContent).toContain('Download PNG');
    });
});
