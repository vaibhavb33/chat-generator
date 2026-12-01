import fs from 'node:fs';
import { test, expect } from '@playwright/test';

test.describe('Free Multi-Slide Carousel & Batch PNG ZIP Exports', () => {
  test('supports adding, duplicating, reordering, editing, previewing, and exporting Carousel ZIP + Light/Dark Batch ZIP without limits', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/whatsapp-chat-generator', { waitUntil: 'networkidle' });

    // Open Export Modal -> Carousel ZIP
    await page.getByTestId('footer-download-button').click();
    await page.getByTestId('free-carousel-export-btn').click();

    const carouselPanel = page.getByTestId('carousel-export-panel');
    await expect(carouselPanel).toBeVisible();
    await expect(carouselPanel).toContainText('Multi-Slide Carousel (2 slides)');

    // Zero paywall or export cap notices
    await expect(carouselPanel.getByText(/upgrade|pro only|limit reached/i)).toHaveCount(0);

    // Add, Duplicate, Reorder & Edit Individual Slides
    await carouselPanel.getByTestId('add-carousel-slide-btn').click();
    await expect(carouselPanel).toContainText('Multi-Slide Carousel (3 slides)');

    await carouselPanel.getByLabel('Slide 1 title').fill('Hook Intro');
    await carouselPanel.getByLabel('Slide 1 start message').fill('1');
    await carouselPanel.getByLabel('Slide 1 end message').fill('2');
    await carouselPanel.getByLabel('Slide 1 backdrop').selectOption(
      'linear-gradient(135deg, #0f172a 0%, #312e81 55%, #1e1b4b 100%)'
    );

    await carouselPanel.getByLabel('Duplicate slide 1').click();
    await expect(carouselPanel).toContainText('Multi-Slide Carousel (4 slides)');
    await expect(carouselPanel.getByLabel('Slide 2 title')).toHaveValue('Hook Intro (Copy)');

    await carouselPanel.getByLabel('Move slide 2 up').click();
    await expect(carouselPanel.getByLabel('Slide 1 title')).toHaveValue('Hook Intro (Copy)');

    // Preview individual slide live on canvas
    await carouselPanel.getByTestId('preview-slide-0').click();

    // Set consistent output aspect ratio across all slides & export Carousel ZIP
    const dialog = page.getByTestId('download-menu-dialog');
    await dialog.getByRole('button', { name: 'Image', exact: true }).click();
    await dialog.getByLabel('Export aspect ratio').selectOption('4:5');
    await dialog.getByTestId('download-tab-carousel').click();

    const [carouselDl] = await Promise.all([
      page.waitForEvent('download', { timeout: 30000 }),
      page.getByTestId('confirm-export-btn').click(),
    ]);
    expect(carouselDl.suggestedFilename()).toMatch(/-carousel-4-slides\.zip$/);
    const carouselZipPath = await carouselDl.path();
    expect(carouselZipPath).toBeTruthy();
    const carouselZipBytes = fs.readFileSync(carouselZipPath!);
    // Verify valid PKZip header and 4 slide PNG entries
    expect(carouselZipBytes[0]).toBe(0x50);
    expect(carouselZipBytes[1]).toBe(0x4b);
    const carouselZipText = carouselZipBytes.toString('latin1');
    expect(carouselZipText).toContain('slide-01-hook-intro-copy.png');
    expect(carouselZipText).toContain('slide-04-slide-3.png');

    await expect(page.getByTestId('export-success-state')).toContainText('per slide');

    // Switch to Batch PNG ZIP tab (Light + Dark variations) & verify unrestricted batch ZIP download
    await dialog.getByTestId('download-tab-batch').click();

    const batchPanel = page.getByTestId('batch-export-panel');
    await expect(batchPanel).toBeVisible();
    await expect(batchPanel).toContainText('No export caps');

    const [batchDl] = await Promise.all([
      page.waitForEvent('download', { timeout: 30000 }),
      page.getByTestId('confirm-export-btn').click(),
    ]);
    expect(batchDl.suggestedFilename()).toBe('chatforge-batch-export-2-files.zip');
    const batchZipPath = await batchDl.path();
    expect(batchZipPath).toBeTruthy();
    const batchZipBytes = fs.readFileSync(batchZipPath!);
    expect(batchZipBytes[0]).toBe(0x50);
    expect(batchZipBytes[1]).toBe(0x4b);
    const batchZipText = batchZipBytes.toString('latin1');
    expect(batchZipText).toContain('-light.png');
    expect(batchZipText).toContain('-dark.png');
  });
});
