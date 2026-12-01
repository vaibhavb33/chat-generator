import { test, expect } from '@playwright/test';

const PNG_1X1_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

test.describe('Free Reusable Character Library & Private Account Cloud Sync', () => {
  test('supports character creation with avatar, editing, duplication, deletion, and isolated account cloud sync', async ({
    browser,
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/whatsapp-chat-generator', { waitUntil: 'networkidle' });

    // 1. Open Characters tab and create a reusable character with uploaded PNG avatar
    const leftAside = page.locator('aside').first();
    await leftAside.getByTestId('tab-characters').click();
    const charPanel = leftAside.getByTestId('character-library-panel');
    await expect(charPanel).toBeVisible();

    await charPanel.getByTestId('character-avatar-upload').setInputFiles({
      name: 'avatar.png',
      mimeType: 'image/png',
      buffer: PNG_1X1_BUFFER,
    });
    await charPanel.getByLabel('Character display name').fill('Elena Rostova');
    await charPanel.getByLabel('Character username').fill('@elena');
    await charPanel.getByLabel('Character description').fill('Founder & Host');
    await charPanel.getByTestId('create-character-btn').click();

    await expect(charPanel.getByText('Elena Rostova')).toBeVisible();
    await expect(charPanel.locator('img[alt="Elena Rostova"]')).toBeVisible();

    // 2. Edit the character in place and verify updated display name & avatar persist
    await charPanel.getByLabel('Edit character Elena Rostova').click();
    await charPanel.getByLabel('Character display name').fill('Elena V2');
    await charPanel.getByTestId('create-character-btn').click();
    await expect(charPanel.getByText('Elena V2')).toBeVisible();

    // 3. Duplicate character and add original to active cast as new member
    await charPanel.getByLabel('Duplicate character Elena V2').click();
    await expect(charPanel.getByText('Elena V2 (Copy)')).toBeVisible();

    const peopleTabBefore = await leftAside.getByTestId('tab-participants').innerText();
    await charPanel.getByRole('button', { name: '+ Member' }).first().click();
    await expect(leftAside.getByTestId('tab-participants')).not.toHaveText(peopleTabBefore);

    await charPanel.getByLabel('Delete character Elena V2 (Copy)').click();
    await expect(charPanel.getByText('Elena V2 (Copy)')).toHaveCount(0);

    // 4. Register User A free account & sync project + character to private vault
    const uniq = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const emailA = `creator.a.${uniq}@example.com`;
    const emailB = `creator.b.${uniq}@example.com`;

    await page.getByRole('button', { name: 'Projects' }).click();
    await page.getByTestId('free-cloud-sync-btn').click();

    const cloudPanel = page.getByTestId('cloud-sync-panel');
    await expect(cloudPanel).toBeVisible();
    await expect(cloudPanel).toContainText('UNLIMITED & FREE');
    await expect(cloudPanel.getByText(/upgrade|pro only|paid plan/i)).toHaveCount(0);

    await cloudPanel.getByLabel('Account display name').fill('Creator Alpha');
    await cloudPanel.getByLabel('Account email').fill(emailA);
    await cloudPanel.getByLabel('Account password').fill('AlphaPass123!');
    await cloudPanel.getByTestId('auth-submit-btn').click();

    await expect(cloudPanel.getByTestId('cloud-authenticated-card')).toBeVisible();
    await expect(cloudPanel.getByTestId('cloud-authenticated-card')).toContainText(emailA);

    await cloudPanel.getByTestId('cloud-push-btn').click();
    await expect(cloudPanel.getByTestId('cloud-sync-status')).toContainText(
      /Synced .* projects & .* characters to private cloud storage\./
    );

    // 5. Sign out -> unauthenticated sync must reject; sign back in -> restore succeeds
    await cloudPanel.getByTestId('auth-logout-btn').click();
    await expect(cloudPanel.getByTestId('cloud-authenticated-card')).toHaveCount(0);
    await cloudPanel.getByTestId('cloud-pull-btn').click();
    await expect(cloudPanel.getByTestId('cloud-sync-status')).toContainText(
      /Sign in to a free account/i
    );

    await cloudPanel.getByTestId('auth-tab-login').click();
    await cloudPanel.getByLabel('Account email').fill(emailA);
    await cloudPanel.getByLabel('Account password').fill('AlphaPass123!');
    await cloudPanel.getByTestId('auth-submit-btn').click();
    await expect(cloudPanel.getByTestId('cloud-authenticated-card')).toBeVisible();

    await cloudPanel.getByTestId('cloud-pull-btn').click();
    await expect(cloudPanel.getByTestId('cloud-sync-status')).toContainText(
      /Restored .* projects & .* characters/
    );

    // 6. Isolated separate browser context for User B must see 0 of User A's items
    const contextB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pageB = await contextB.newPage();
    try {
      await pageB.goto('/whatsapp-chat-generator', { waitUntil: 'networkidle' });
      await pageB.getByRole('button', { name: 'Projects' }).click();
      await pageB.getByTestId('free-cloud-sync-btn').click();
      const cloudB = pageB.getByTestId('cloud-sync-panel');
      await cloudB.getByLabel('Account display name').fill('Creator Bravo');
      await cloudB.getByLabel('Account email').fill(emailB);
      await cloudB.getByLabel('Account password').fill('BravoPass123!');
      await cloudB.getByTestId('auth-submit-btn').click();
      await expect(cloudB.getByTestId('cloud-authenticated-card')).toContainText(emailB);

      await cloudB.getByTestId('cloud-pull-btn').click();
      await expect(cloudB.getByTestId('cloud-sync-status')).toContainText(
        'Restored 0 projects & 0 characters'
      );
    } finally {
      await contextB.close();
    }
  });
});
