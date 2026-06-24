import { test, expect } from '@playwright/test';

test.describe('User Profile', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'Admin@123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/');
  });

  test('profile page shows user info', async ({ page }) => {
    await page.goto('/profile');
    await expect(page.locator('h1')).toContainText('My Profile');
  });
});
