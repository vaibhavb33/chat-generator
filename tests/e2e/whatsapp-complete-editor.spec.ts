import { test, expect } from '@playwright/test';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test.describe('WhatsApp Complete Creator Workflow (Zero Restrictions)', () => {
  test('every editing control across Messages, People, Media, Templates, Characters, Appearance, Status Bar, Network, Battery, Wallpaper, and Device Settings updates live preview', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/whatsapp-chat-generator', { waitUntil: 'networkidle' });

    const leftAside = page.locator('aside').first();
    const rightAside = page.locator('aside').nth(1);
    const surface = page.getByTestId('mockup-export-surface');

    // 1. Messages tab: add message with reply quote + forwarded + reactions + read status + timestamp
    await leftAside.getByLabel('Message sender').selectOption({ index: 1 });
    await leftAside.getByLabel('Message text').fill('Creator workflow check');
    await leftAside.getByLabel('Message timestamp', { exact: true }).fill('10:15 AM');
    await leftAside.getByLabel('Forwarded status').selectOption('forwarded');
    await leftAside.getByTestId('add-message-btn').click();
    await expect(surface).toContainText('Creator workflow check');
    await expect(surface).toContainText('10:15 AM');
    await expect(surface).toContainText('Forwarded');

    // Edit existing row controls: change type, reply quote, reaction, receipt status
    const lastRow = leftAside.locator('[data-testid^="message-row-"]').last();
    await lastRow.getByRole('button', { name: '🔥' }).click();
    await expect(surface).toContainText('🔥');
    await lastRow.getByLabel('Receipt status for message').selectOption('sent');
    await lastRow.getByLabel('Edit reply quote for message').selectOption({ index: 1 });

    // 2. People tab
    await leftAside.getByTestId('tab-participants').click();
    await leftAside.getByLabel('New participant name').fill('Dev Partner');
    await leftAside.getByLabel('New participant name').press('Enter');
    await expect(leftAside.locator('input[value="Dev Partner"]')).toBeVisible();

    // 3. Media tab (rich WhatsApp attachments + image upload)
    await leftAside.getByTestId('tab-media').click();
    await leftAside.getByTestId('insert-voice-note-btn').click();
    await leftAside.getByTestId('insert-location-btn').click();
    await leftAside.getByTestId('insert-document-btn').click();
    await leftAside.getByTestId('insert-contact-card-btn').click();
    await leftAside.getByTestId('insert-link-preview-btn').click();
    await expect(surface).toContainText('Q4-Launch-Brief.pdf');
    await expect(surface).toContainText('Blue Bottle Coffee');

    await leftAside.locator('[data-testid="media-panel"] input[type="file"]').setInputFiles({
      name: 'photo.png',
      mimeType: 'image/png',
      buffer: Buffer.from(TINY_PNG_BASE64, 'base64'),
    });
    await expect(leftAside.getByText('Uploaded Media in Chat')).toBeVisible();

    // 4. Templates tab
    await leftAside.getByTestId('tab-templates').click();
    await expect(leftAside.getByTestId('templates-panel')).toBeVisible();

    // 5. Characters tab
    await leftAside.getByTestId('tab-characters').click();
    await leftAside.getByLabel('Character display name').fill('Marcus Reed');
    await leftAside.getByTestId('create-character-btn').click();
    const charCard = leftAside.locator('[data-testid^="character-card-"]').first();
    await charCard.getByRole('button', { name: 'Use as Contact' }).click();
    await expect(surface).toContainText('Marcus Reed');

    // 6. Right Appearance, Device, Status Bar, Network, Battery & Wallpaper controls
    await rightAside.getByLabel('Toggle mockup dark mode').click();
    await expect(page.getByTestId('appearance-option-dark')).toHaveAttribute('aria-pressed', 'true');

    await rightAside.getByLabel('Device hardware selector').selectOption('android');
    await expect(surface.getByTestId('status-bar-android')).toBeVisible();
    await rightAside.getByLabel('Device hardware selector').selectOption('iphone');
    await expect(surface.getByTestId('status-bar-iphone')).toBeVisible();

    await rightAside.getByLabel('Carrier network label').selectOption('LTE');
    await rightAside.getByLabel('Cellular signal bars').selectOption('3');
    await rightAside.getByLabel('Wi-Fi signal').selectOption('0');
    await rightAside.getByLabel('Battery charging indicator').click();
    await rightAside.getByLabel('Use 24-hour clock').click();
    await expect(surface.getByTestId('status-bar-iphone')).toContainText('LTE');

    await rightAside.getByLabel('Battery %').fill('42');
    await expect(surface.getByTestId('status-bar-iphone')).toContainText('42');

    await rightAside.getByLabel('Chat wallpaper preset').selectOption('#E0F2FE');
    await expect(page.getByTestId('premium-upgrade-modal')).toHaveCount(0);
  });
});
