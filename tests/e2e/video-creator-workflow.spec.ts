import { test, expect } from '@playwright/test';

test.describe('Free Video & Animation Creator Workflow', () => {
  test('interactive timeline editor, transitions, per-step timing, progress, playback preview, and watermark-free video download', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/whatsapp-chat-generator', { waitUntil: 'networkidle' });

    // 1. Open interactive timeline bar
    await page.getByRole('button', { name: /Video/i }).click();
    const timelineBar = page.getByTestId('video-timeline-bar');
    await expect(timelineBar).toBeVisible();

    // Verify no Pro/Upgrade lock banners appear
    await expect(timelineBar.getByText(/upgrade|pro only|watermark/i)).toHaveCount(0);

    // 2. Interactive scrubber step click updates active step count & preview
    await timelineBar.getByTestId('timeline-step-0').click();
    await expect(timelineBar).toContainText('Step 1 /');

    await timelineBar.getByTestId('timeline-step-1').click();
    await expect(timelineBar).toContainText('Step 2 /');

    // 3. Per-message timing customization + Animation controls
    const stepDelayInput = timelineBar.getByTestId('step-delay-input');
    await stepDelayInput.fill('450');
    await timelineBar.getByLabel('Video aspect ratio').selectOption('16:9');
    await timelineBar.getByLabel('Video resolution').selectOption('720p');
    await timelineBar.getByLabel('Video transition effect').selectOption('slide');
    await timelineBar.getByLabel('Video frame rate').selectOption('24');
    await timelineBar.getByLabel('Video studio background').selectOption(
      'linear-gradient(135deg, #4f46e5 0%, #ec4899 100%)'
    );

    // Fast pace so Chromium MediaRecorder completes quickly
    await timelineBar.getByLabel('Timeline message pacing').selectOption('500');

    // 4. Trigger Export Video and verify download + progress/playback
    const downloadPromise = page.waitForEvent('download', { timeout: 30000 });
    await timelineBar.getByTestId('export-video-btn').click();

    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.(webm|mp4|html)$/);
    const dlPath = await download.path();
    expect(dlPath).toBeTruthy();

    const successCard = timelineBar.getByTestId('video-export-success');
    await expect(successCard).toBeVisible({ timeout: 25000 });
    await expect(successCard).toContainText('1280×720px @ 24fps');

    // When Chromium records WebM/MP4, verify <video controls> playback preview is mounted
    const statusText = await successCard.innerText();
    if (!statusText.includes('animated_html_fallback')) {
      const player = timelineBar.getByTestId('rendered-video-player');
      await expect(player).toBeVisible();
      const src = await player.getAttribute('src');
      expect(src).toMatch(/^blob:/);
    }
  });
});
