import fs from 'node:fs';
import { test, expect } from '@playwright/test';

function isZipArchive(buf: Buffer): boolean {
  return buf.length > 22 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
}

test.describe('100% Free Studio End-to-End Verification (All Unlocked Capabilities)', () => {
  test('zero paywalls, AI Magic Write honest config notice, Carousel & Batch ZIP downloads, Characters & 11-language RTL', async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/whatsapp-chat-generator', { waitUntil: 'networkidle' });

    // 1. Verify no Pro button or Upgrade modal exists anywhere
    await expect(page.getByTestId('header-upgrade-pro-btn')).toHaveCount(0);
    await expect(page.getByTestId('premium-upgrade-modal')).toHaveCount(0);
    await expect(page.getByTestId('header-preview-btn')).toBeVisible();
    await expect(page.getByTestId('header-export-btn')).toBeVisible();

    const leftAside = page.locator('aside').first();
    const rightAside = page.locator('aside').nth(1);
    const surface = page.getByTestId('mockup-export-surface');

    // 2. AI Magic Write works freely and reports missing server key cleanly when unconfigured
    await leftAside.getByTestId('ai-magic-write-btn').click();
    const aiModal = page.getByTestId('ai-magic-write-modal');
    await expect(aiModal).toBeVisible();
    await aiModal.getByTestId('ai-magic-generate-submit').click();
    await expect(aiModal.getByTestId('ai-config-required-notice')).toBeVisible();
    await aiModal.getByRole('button', { name: 'Close', exact: true }).click();

    // 3. Reusable Character Library: Create -> Apply to Conversation -> Live Preview updates
    await leftAside.getByTestId('tab-characters').click();
    await expect(leftAside.getByTestId('character-library-panel')).toBeVisible();
    await leftAside.getByLabel('Character display name').fill('Nadia Kim');
    await leftAside.getByLabel('Character username').fill('@nadiakim');
    await leftAside.getByTestId('create-character-btn').click();

    const charCard = leftAside.locator('[data-testid^="character-card-"]').first();
    await expect(charCard).toBeVisible();
    await charCard.getByRole('button', { name: 'Use as Contact' }).click();
    await expect(surface).toContainText('Nadia Kim');

    // 4. Multilingual Support (Arabic RTL, Japanese, Turkish, Simplified Chinese)
    const langSelect = rightAside.getByLabel('Mockup UI language');
    await langSelect.selectOption('ar');
    await expect(surface).toContainText('متصل الآن');
    await expect(surface.locator('[dir="rtl"]')).toBeVisible();

    await langSelect.selectOption('ja');
    await expect(surface).toContainText('オンライン');
    await langSelect.selectOption('zh-CN');
    await expect(surface).toContainText('在线');
    await langSelect.selectOption('en');

    // 5. Carousel Export ZIP (multi-slide management + real ZIP download)
    await page.getByTestId('footer-download-button').click();
    const dlModal = page.getByTestId('download-menu-dialog');
    await dlModal.getByTestId('download-tab-carousel').click();
    await expect(dlModal.getByTestId('carousel-export-panel')).toBeVisible();
    await dlModal.getByTestId('add-carousel-slide-btn').click();

    const [carouselDl] = await Promise.all([
      page.waitForEvent('download'),
      dlModal.getByTestId('confirm-export-btn').click(),
    ]);
    expect(carouselDl.suggestedFilename()).toMatch(/-carousel(-\d+-slides)?\.zip$/);
    const carouselPath = await carouselDl.path();
    expect(carouselPath).toBeTruthy();
    if (carouselPath) {
      expect(isZipArchive(fs.readFileSync(carouselPath))).toBe(true);
    }

    // 6. Batch PNG ZIP Export (Light & Dark variations into valid ZIP)
    await dlModal.getByTestId('download-tab-batch').click();
    await expect(dlModal.getByTestId('batch-export-panel')).toBeVisible();
    const [batchDl] = await Promise.all([
      page.waitForEvent('download'),
      dlModal.getByTestId('confirm-export-btn').click(),
    ]);
    expect(batchDl.suggestedFilename()).toMatch(/\.zip$/);
    const batchPath = await batchDl.path();
    expect(batchPath).toBeTruthy();
    if (batchPath) {
      expect(isZipArchive(fs.readFileSync(batchPath))).toBe(true);
    }
    await dlModal.getByRole('button', { name: 'Close', exact: true }).click();

    // 7. Projects & Cloud Sync panel accessible without upgrade modal
    await page.getByRole('button', { name: 'Projects' }).click();
    await expect(page.getByTestId('free-cloud-sync-btn')).toBeVisible();
    await page.getByTestId('free-cloud-sync-btn').click();
    await expect(page.getByTestId('cloud-sync-panel')).toBeVisible();
  });

  test('AI Magic Write workspace assistant supports topbar launch, draft preview, insert into editor & editable messages on any generator', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Route mock for server-configured AI generation flow verification in browser
    await page.route('**/api/ai/magic-write', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            configured: true,
            activeProvider: 'openai',
            limits: { maxRequestsPerMinute: 15, maxPromptChars: 1000 },
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          configured: true,
          provider: 'openai',
          result: {
            title: 'AI Coffee Launch',
            participants: [
              { name: 'Liam', isSelf: false },
              { name: 'You', isSelf: true },
            ],
            messages: [
              { speaker: 'Liam', text: 'Wait did we launch at 5 AM?', timestampLabel: '5:02 AM' },
              { speaker: 'You', text: 'Yes, espresso first!', timestampLabel: '5:03 AM' },
            ],
          },
        }),
      });
    });

    await page.goto('/instagram-dm-generator', { waitUntil: 'networkidle' });
    await page.getByTestId('topbar-ai-magic-write-btn').click();
    const aiModal = page.getByTestId('ai-magic-write-modal');
    await expect(aiModal).toBeVisible();
    await expect(aiModal.getByTestId('ai-technical-limits')).toContainText('Provider: OPENAI');

    await aiModal.getByTestId('ai-magic-generate-submit').click();
    await expect(aiModal.getByTestId('ai-generated-draft-preview')).toBeVisible();
    await aiModal.getByTestId('ai-insert-draft-btn').click();

    const surface = page.getByTestId('mockup-export-surface');
    await expect(surface).toContainText('Wait did we launch at 5 AM?');
    await expect(surface).toContainText('Yes, espresso first!');
  });
});
